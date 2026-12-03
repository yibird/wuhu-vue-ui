<script setup lang="ts">
import {
  computed,
  getCurrentInstance,
  nextTick,
  onBeforeUnmount,
  onMounted,
  ref,
  shallowRef,
  useAttrs,
  watch,
  type ComponentPublicInstance,
  type CSSProperties,
} from 'vue'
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

const instance = getCurrentInstance()
const uid = `w-command-menu-${instance?.uid ?? 0}`

const panelRef = ref<HTMLElement | null>(null)
const searchRef = ref<InstanceType<typeof CommandMenuSearch> | null>(null)
const slidingHighlightRef = ref<(ComponentPublicInstance & SlidingHighlightInstance) | null>(null)
const triggerEl = shallowRef<HTMLElement | null>(null)
const pendingReason = ref<CommandMenuCloseReason | null>(null)
const query = ref('')
const composing = ref(false)

let runId = 0
let scrollLocked = false
let unmounted = false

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
  items: () => props.items,
  query,
  filterable: () => props.filterable,
  filter: () => props.filter,
  disabled: () => props.disabled,
  uid,
})

function updateQuery(value: string) {
  if (query.value === value) return
  query.value = value
  emit('search', value)
}

function selectItem(item: CommandMenuItem) {
  if (props.disabled || item.disabled) return
  emit('update:value', item.key)
  emit('select', item)
  if (props.closeOnSelect) close('select')
}

function getListElement(): HTMLElement | undefined {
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
  setOptionRef,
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
  slidingHighlight: () => slidingHighlightRef.value,
  onSelect: selectItem,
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

function enterOpen() {
  if (typeof window === 'undefined') return

  triggerEl.value = getActiveElement()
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
  resetNavigation()
  emit('close', reason)

  if (reason === 'backdrop') return

  void nextTick(() => {
    if (unmounted || isOpen.value) return
    restoreTrigger()
  })
}

watch(isOpen, (value) => {
  if (value) {
    enterOpen()
    return
  }
  const reason = pendingReason.value ?? 'api'
  pendingReason.value = null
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
  pendingReason.value = reason
  openState.setValue(false)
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
  window.addEventListener('keydown', handleWindowKeydown)
  if (isOpen.value) enterOpen()
})

onBeforeUnmount(() => {
  unmounted = true
  runId += 1
  window.removeEventListener('keydown', handleWindowKeydown)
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
            ref="searchRef"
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

          <SlidingHighlight
            :id="`${uid}-listbox`"
            ref="slidingHighlightRef"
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
                  :ref="(el) => setOptionRef(el, item.key)"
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
