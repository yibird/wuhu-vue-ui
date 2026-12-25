<script setup lang="ts">
import {
  computed,
  nextTick,
  onBeforeUnmount,
  onMounted,
  ref,
  shallowRef,
  useAttrs,
  useId,
  watch,
  type ComponentPublicInstance,
  type CSSProperties,
} from 'vue'
import { useVirtualizer, type Rect, type Virtualizer } from '@tanstack/vue-virtual'
import { toCssUnit, useControllableState, useDismissable } from '@wuhu-vue-ui/core'
import { Empty } from '@wuhu-vue-ui/empty'
import { SlidingHighlight, type SlidingHighlightInstance } from '@wuhu-vue-ui/sliding-highlight'
import CommandMenuItemRow from './CommandMenuItem.vue'
import CommandMenuSearch from './CommandMenuSearch.vue'
import type {
  CommandMenuCloseReason,
  CommandMenuExpose,
  CommandMenuItem,
  CommandMenuKey,
  CommandMenuProps,
  CommandMenuSlots,
} from './types'
import { useCommandFilter } from './useCommandFilter'
import { useCommandNavigation } from './useCommandNavigation'
import { trapTab } from './useFocusTrap'
import { lockScroll, unlockScroll } from './useScrollLock'

defineOptions({
  inheritAttrs: false,
})

const props = withDefaults(defineProps<CommandMenuProps>(), {
  value: undefined,
  open: undefined,
  description: undefined,
  placeholder: '搜索命令...',
  filterable: true,
  filter: undefined,
  disabled: false,
  closeOnSelect: true,
  width: 500,
  height: undefined,
  maxHeight: 320,
  virtual: false,
  zIndex: 1001,
  teleportTo: 'body',
  classes: undefined,
  styles: undefined,
})

const emit = defineEmits<{
  'update:open': [open: boolean]
  'update:value': [key: CommandMenuKey]
  select: [item: CommandMenuItem]
  search: [value: string]
  open: []
  close: [reason: CommandMenuCloseReason]
}>()

const slots = defineSlots<CommandMenuSlots>()
const attrs = useAttrs()

const uid = `w-command-menu-${useId()}`

const panelRef = shallowRef<HTMLElement | null>(null)
const searchRef = shallowRef<InstanceType<typeof CommandMenuSearch> | null>(null)
const slidingHighlightRef = shallowRef<(ComponentPublicInstance & SlidingHighlightInstance) | null>(
  null,
)

function setSearchRef(el: unknown) {
  searchRef.value = (el as InstanceType<typeof CommandMenuSearch> | null) ?? null
}

function setSlidingHighlightRef(el: unknown) {
  slidingHighlightRef.value =
    (el as (ComponentPublicInstance & SlidingHighlightInstance) | null) ?? null
}
const triggerEl = shallowRef<HTMLElement | null>(null)
const inheritedTheme = ref<string | undefined>(undefined)
const query = ref('')
const composing = ref(false)

let pendingReason: CommandMenuCloseReason | null = null
let runId = 0
let scrollLocked = false
let unmounted = false
let listeningKeydown = false

const openState = useControllableState<boolean>({
  value: () => props.open,
  defaultValue: false,
  onChange: (value) => emit('update:open', value),
})
const isOpen = openState.value

const overlayStyle = computed<CSSProperties>(() => ({
  zIndex: props.zIndex,
}))

const panelStyle = computed<CSSProperties>(() => ({
  width: toCssUnit(props.width),
  height: toCssUnit(props.height),
}))

const listStyle = computed<CSSProperties>(() => ({
  maxHeight: toCssUnit(props.maxHeight),
}))

const dialogLabel = computed(() => {
  const label = attrs['aria-label']
  return typeof label === 'string' ? label : '命令面板'
})

const restAttrs = computed(() => {
  const { class: _class, style: _style, ...rest } = attrs
  return rest
})

const { groups, flatItems, enabledItems, optionIds, optionIndexes } = useCommandFilter({
  items: () => (isOpen.value ? props.items : []),
  query,
  filterable: () => props.filterable,
  filter: () => props.filter,
  disabled: () => props.disabled,
  uid,
})

const listRef = shallowRef<HTMLElement | null>(null)

type VirtualRowSource =
  | { type: 'label'; key: string; label: string; groupIndex: number; isGroupStart: boolean }
  | { type: 'item'; key: string; item: CommandMenuItem; groupIndex: number; isGroupStart: boolean }

/**
 * Group labels and items share one flat row list so virtualization keeps them
 * in visual order without measuring each group separately.
 */
const virtualRowSource = computed<VirtualRowSource[]>(() => {
  if (!isOpen.value || !props.virtual) return []
  const rows: VirtualRowSource[] = []

  groups.value.forEach((group, groupIndex) => {
    let firstInGroup = true
    if (group.label) {
      rows.push({
        type: 'label',
        key: `label:${group.key}`,
        label: group.label,
        groupIndex,
        isGroupStart: firstInGroup,
      })
      firstInGroup = false
    }

    for (const item of group.items) {
      rows.push({
        type: 'item',
        key: `item:${item.key}`,
        item,
        groupIndex,
        isGroupStart: firstInGroup,
      })
      firstInGroup = false
    }
  })

  return rows
})

const virtualRowIndexByKey = computed(() => {
  const map = new Map<CommandMenuKey, number>()
  const rows = virtualRowSource.value
  for (let index = 0; index < rows.length; index += 1) {
    const row = rows[index]!
    if (row.type === 'item') map.set(row.item.key, index)
  }
  return map
})

/**
 * Keep a usable viewport when the browser (or jsdom) has not measured the
 * scroll container, mirroring the fallback used by IconPicker.
 */
function observeElementRect(
  virtualizer: Virtualizer<HTMLElement, Element>,
  callback: (rect: Rect) => void,
): (() => void) | undefined {
  const element = virtualizer.scrollElement
  if (!element) return

  const measure = () => {
    const rect = element.getBoundingClientRect()
    callback({
      width: rect.width || 500,
      height: rect.height || (typeof props.maxHeight === 'number' ? props.maxHeight : 320),
    })
  }

  measure()

  if (typeof ResizeObserver !== 'undefined') {
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => observer.disconnect()
  }
}

const virtualizerOptions = computed(() => ({
  count: isOpen.value && props.virtual ? virtualRowSource.value.length : 0,
  getScrollElement: () => (isOpen.value && props.virtual ? listRef.value : null),
  estimateSize: (index: number) => {
    const row = virtualRowSource.value[index]
    if (!row) return 48
    const base = row.type === 'label' ? 30 : 48
    return row.isGroupStart && row.groupIndex > 0 ? base + 6 : base
  },
  overscan: 6,
  observeElementRect,
  initialRect: {
    width: 500,
    height: typeof props.maxHeight === 'number' ? props.maxHeight : 320,
  },
}))

const listVirtualizer = useVirtualizer(virtualizerOptions)

const virtualRows = computed(() => {
  const sources = virtualRowSource.value
  const result: Array<VirtualRowSource & { index: number; start: number }> = []
  for (const row of listVirtualizer.value.getVirtualItems()) {
    const source = sources[row.index]
    if (!source) continue
    result.push({ ...source, index: row.index, start: row.start })
  }
  return result
})

const virtualTotalSize = computed(() => listVirtualizer.value.getTotalSize())

function measureVirtualRow(element: Element | ComponentPublicInstance | null) {
  if (element instanceof HTMLElement) listVirtualizer.value.measureElement(element)
}

function updateQuery(value: string) {
  if (query.value === value) return
  query.value = value
  emit('search', value)
}

function selectItem(item: CommandMenuItem) {
  if (!isOpen.value || props.disabled || item.disabled) return
  emit('update:value', item.key)
  emit('select', item)
  if (props.closeOnSelect) close('select')
}

function getListElement(): HTMLElement | undefined {
  if (props.virtual) return listRef.value ?? undefined
  const el = slidingHighlightRef.value?.$el
  return el instanceof HTMLElement ? el : undefined
}

const {
  hoveredKey,
  highlightKey,
  activeOptionId,
  isItemDisabled,
  handleItemHover,
  clearHover,
  handleListMouseOver,
  handleKeydown,
  reset: resetNavigation,
} = useCommandNavigation({
  flatItems,
  enabledItems,
  optionIds,
  selectedValue: () => props.value,
  disabled: () => props.disabled,
  composing,
  inputEl: () => searchRef.value?.inputRef,
  listEl: getListElement,
  slidingHighlight: () => (props.virtual ? null : slidingHighlightRef.value),
  onSelect: selectItem,
})

let lastScrolledVirtualIndex = -1

watch(highlightKey, (key) => {
  if (!props.virtual || key === null) {
    lastScrolledVirtualIndex = -1
    return
  }
  if (hoveredKey.value !== null) return

  const rowIndex = virtualRowIndexByKey.value.get(key)
  if (rowIndex === undefined) return

  const movingUp = lastScrolledVirtualIndex >= 0 && rowIndex < lastScrolledVirtualIndex
  lastScrolledVirtualIndex = rowIndex

  if (movingUp && rowIndex > 0 && virtualRowSource.value[rowIndex - 1]?.type === 'label') {
    listVirtualizer.value.scrollToIndex(rowIndex - 1, { align: 'auto' })
  }
  listVirtualizer.value.scrollToIndex(rowIndex, { align: 'auto' })
})

watch(query, () => {
  if (props.virtual && listRef.value) listRef.value.scrollTop = 0
})

function groupHeadingId(index: number): string {
  return `${uid}-group-${index}`
}

function getActiveElement(): HTMLElement | null {
  if (typeof document === 'undefined') return null
  return document.activeElement instanceof HTMLElement ? document.activeElement : null
}

function restoreTrigger() {
  const target = triggerEl.value
  triggerEl.value = null
  if (target?.isConnected) target.focus({ preventScroll: true })
}

function focusContent() {
  if (props.disabled) {
    panelRef.value?.focus({ preventScroll: true })
    return
  }
  searchRef.value?.focus()
}

function clearSearch() {
  updateQuery('')
}

function handleClear() {
  clearSearch()
  focusContent()
}

function handleCompositionEnd(value: string) {
  composing.value = false
  updateQuery(value)
}

function handleListMouseUp() {
  if (props.disabled) return
  const active = document.activeElement
  if (active === searchRef.value?.inputRef) return
  if (active instanceof HTMLElement && getListElement()?.contains(active)) return
  focusContent()
}

function syncInheritedTheme(target: HTMLElement | null) {
  if (typeof document === 'undefined') {
    inheritedTheme.value = undefined
    return
  }
  const themed = target?.closest('[data-theme], .dark')
  if (themed && themed !== document.documentElement) {
    if (themed.hasAttribute('data-theme')) {
      inheritedTheme.value = themed.getAttribute('data-theme') ?? undefined
    } else if (themed.classList.contains('dark')) {
      inheritedTheme.value = 'dark'
    }
    return
  }
  inheritedTheme.value = undefined
}

function enterOpen() {
  if (typeof window === 'undefined') return

  pendingReason = null
  triggerEl.value = getActiveElement()
  syncInheritedTheme(triggerEl.value)
  if (!scrollLocked) {
    lockScroll()
    scrollLocked = true
  }

  const id = ++runId
  void nextTick(() => {
    if (unmounted || id !== runId || !isOpen.value) return
    focusContent()
    emit('open')
  })
}

function leaveOpen(reason: CommandMenuCloseReason) {
  if (scrollLocked) {
    unlockScroll()
    scrollLocked = false
  }
  runId += 1
  query.value = ''
  composing.value = false
  resetNavigation()
  emit('close', reason)

  if (reason === 'backdrop') {
    triggerEl.value = null
    return
  }

  void nextTick(() => {
    if (unmounted || isOpen.value) return
    restoreTrigger()
  })
}

function syncKeydownListener(active: boolean) {
  if (typeof window === 'undefined') return
  if (active && !listeningKeydown) {
    listeningKeydown = true
    window.addEventListener('keydown', handleWindowKeydown)
  } else if (!active && listeningKeydown) {
    listeningKeydown = false
    window.removeEventListener('keydown', handleWindowKeydown)
  }
}

watch(isOpen, (value) => {
  syncKeydownListener(value)
  if (value) {
    enterOpen()
    return
  }
  const reason = pendingReason ?? 'api'
  pendingReason = null
  leaveOpen(reason)
})

function open() {
  if (props.disabled) return
  if (isOpen.value) {
    focusContent()
    return
  }
  openState.setValue(true)
}

function close(reason: CommandMenuCloseReason = 'api') {
  if (!isOpen.value) return
  pendingReason = reason
  openState.setValue(false)
  // Reset if a controlled parent kept the modal open so later closes default to `'api'`.
  void nextTick(() => {
    if (isOpen.value && pendingReason === reason) pendingReason = null
  })
}

useDismissable({
  enabled: isOpen,
  ignore: panelRef,
  escape: false,
  onDismiss: () => close('backdrop'),
})

function handleWindowKeydown(event: KeyboardEvent) {
  if (!isOpen.value || event.defaultPrevented || event.repeat) return
  if (event.isComposing || event.keyCode === 229) return

  if (event.key === 'Escape') {
    event.preventDefault()
    close('escape')
    return
  }

  if (event.key === 'Tab') {
    trapTab(event, panelRef.value)
  }
}

onMounted(() => {
  if (isOpen.value) {
    syncKeydownListener(true)
    enterOpen()
  }
})

onBeforeUnmount(() => {
  unmounted = true
  runId += 1
  composing.value = false
  triggerEl.value = null
  syncKeydownListener(false)
  if (scrollLocked) {
    unlockScroll()
    scrollLocked = false
  }
})

defineExpose<CommandMenuExpose>({
  open,
  close,
  focus: focusContent,
  clearSearch,
  get isOpen() {
    return isOpen.value
  },
})
</script>

<template>
  <Teleport
    :to="props.teleportTo === false ? 'body' : props.teleportTo || 'body'"
    :disabled="props.teleportTo === false"
  >
    <Transition name="w-command-menu" appear>
      <div
        v-if="isOpen"
        class="w-command-menu"
        :class="[{ 'is-disabled': disabled }, props.classes?.overlay]"
        :style="[overlayStyle, props.styles?.overlay]"
        :data-theme="inheritedTheme"
      >
        <div
          class="w-command-menu__backdrop"
          :class="props.classes?.backdrop"
          :style="props.styles?.backdrop"
          aria-hidden="true"
        />

        <div
          ref="panelRef"
          v-bind="restAttrs"
          class="w-command-menu__panel"
          :class="[attrs.class, props.classes?.panel]"
          :style="[panelStyle, attrs.style, props.styles?.panel]"
          role="dialog"
          aria-modal="true"
          :aria-label="dialogLabel"
          tabindex="-1"
          @keydown="handleKeydown"
        >
          <header
            v-if="slots.header"
            class="w-command-menu__header"
            :class="props.classes?.header"
            :style="props.styles?.header"
          >
            <slot name="header" :description="props.description" :close="() => close('api')" />
          </header>

          <CommandMenuSearch
            :ref="setSearchRef"
            :query="query"
            :placeholder="placeholder"
            :disabled="disabled"
            :expanded="flatItems.length > 0"
            :listbox-id="`${uid}-listbox`"
            :active-option-id="activeOptionId"
            :classes="props.classes"
            :styles="props.styles"
            @update:query="updateQuery"
            @clear="handleClear"
            @compositionstart="composing = true"
            @compositionend="handleCompositionEnd"
          />

          <div
            v-if="props.virtual"
            v-show="flatItems.length > 0"
            :id="`${uid}-listbox`"
            ref="listRef"
            class="w-command-menu__list w-command-menu__list--virtual"
            :class="props.classes?.list"
            :style="[listStyle, props.styles?.list]"
            role="listbox"
            aria-label="搜索命令"
            @mouseleave="clearHover"
            @mouseover="handleListMouseOver"
            @mouseup="handleListMouseUp"
          >
            <div
              v-if="flatItems.length > 0"
              class="w-command-menu__virtual"
              :style="{ height: `${virtualTotalSize}px` }"
            >
              <div
                v-for="row in virtualRows"
                :key="row.key"
                :ref="measureVirtualRow"
                class="w-command-menu__virtual-row"
                :class="[
                  `w-command-menu__virtual-row--${row.type}`,
                  {
                    'w-command-menu__virtual-row--group-start':
                      row.isGroupStart && row.groupIndex > 0,
                  },
                ]"
                :data-index="row.index"
                :style="{ transform: `translateY(${row.start}px)` }"
              >
                <div
                  v-if="row.type === 'label'"
                  class="w-command-menu__group-label"
                  :class="props.classes?.groupLabel"
                  :style="props.styles?.groupLabel"
                >
                  {{ row.label }}
                </div>

                <CommandMenuItemRow
                  v-else
                  :id="optionIds.get(row.item.key)"
                  :item="row.item"
                  :index="optionIndexes.get(row.item.key) ?? 0"
                  :active="row.item.key === highlightKey"
                  :hovered="row.item.key === hoveredKey"
                  :selected="row.item.key === props.value"
                  :disabled="isItemDisabled(row.item)"
                  :item-class="props.classes?.item"
                  :item-style="props.styles?.item"
                  @hover="handleItemHover"
                  @select="selectItem"
                >
                  <template v-if="slots.item" #default="slotProps">
                    <slot name="item" v-bind="slotProps" />
                  </template>
                </CommandMenuItemRow>
              </div>
            </div>
          </div>

          <SlidingHighlight
            v-else
            v-show="flatItems.length > 0"
            :id="`${uid}-listbox`"
            :ref="setSlidingHighlightRef"
            :inset="0"
            class="w-command-menu__list"
            :class="props.classes?.list"
            :classes="{ pill: 'w-command-menu__highlight-pill' }"
            :style="[listStyle, props.styles?.list]"
            role="listbox"
            aria-label="搜索命令"
            @mouseleave="clearHover"
            @mouseover="handleListMouseOver"
            @mouseup="handleListMouseUp"
          >
            <template v-if="flatItems.length > 0">
              <div
                v-for="(group, groupIndex) in groups"
                :key="group.key"
                class="w-command-menu__group"
                :class="props.classes?.group"
                :style="props.styles?.group"
                :role="group.label ? 'group' : undefined"
                :aria-labelledby="group.label ? groupHeadingId(groupIndex) : undefined"
                @pointerover.stop
              >
                <div
                  v-if="group.label"
                  :id="groupHeadingId(groupIndex)"
                  class="w-command-menu__group-label"
                  :class="props.classes?.groupLabel"
                  :style="props.styles?.groupLabel"
                  @mouseenter="clearHover"
                >
                  {{ group.label }}
                </div>

                <CommandMenuItemRow
                  v-for="item in group.items"
                  :id="optionIds.get(item.key)"
                  :key="item.key"
                  :item="item"
                  :index="optionIndexes.get(item.key) ?? 0"
                  :active="item.key === highlightKey"
                  :hovered="item.key === hoveredKey"
                  :selected="item.key === props.value"
                  :disabled="isItemDisabled(item)"
                  :item-class="props.classes?.item"
                  :item-style="props.styles?.item"
                  @hover="handleItemHover"
                  @select="selectItem"
                >
                  <template v-if="slots.item" #default="slotProps">
                    <slot name="item" v-bind="slotProps" />
                  </template>
                </CommandMenuItemRow>
              </div>
            </template>
          </SlidingHighlight>

          <div
            v-if="flatItems.length === 0"
            class="w-command-menu__empty"
            :class="props.classes?.empty"
            :style="props.styles?.empty"
            role="status"
          >
            <slot name="empty" :query="query">
              <Empty
                size="sm"
                title="未找到匹配的命令"
                :description="query ? '换个关键词试试' : '暂无可用的命令'"
              />
            </slot>
          </div>

          <footer
            class="w-command-menu__footer"
            :class="props.classes?.footer"
            :style="props.styles?.footer"
          >
            <slot name="footer" :close="() => close('api')">
              <span>↑ ↓ 导航 · Enter 选择 · Esc 关闭</span>
            </slot>
          </footer>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>
