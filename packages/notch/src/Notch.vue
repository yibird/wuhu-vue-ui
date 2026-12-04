<script setup lang="ts">
import {
  computed,
  nextTick,
  onBeforeUnmount,
  onMounted,
  reactive,
  ref,
  watch,
  type CSSProperties,
} from 'vue'
import type { NotchEmits, NotchExpose, NotchItem, NotchOption, NotchProps } from './types'

const props = withDefaults(defineProps<NotchProps>(), {
  position: 'bottom',
  align: 'center',
  offset: 16,
  showSelectedValue: true,
  showDividers: true,
  closeOnSelect: true,
  accentColor: 'var(--w-color-primary, #5a54f9)',
  reveal: true,
  fixed: true,
  ariaLabel: '快捷控制栏',
  classes: undefined,
  styles: undefined,
})

const emit = defineEmits<NotchEmits>()

const rootRef = ref<HTMLElement | null>(null)
const panelRef = ref<HTMLElement | null>(null)
const openId = ref<string | null>(null)
const selected = reactive<Record<string, string>>({})
const triggerRefs = new Map<string, HTMLButtonElement>()

const wrapperStyle = computed<CSSProperties>(() => ({
  '--w-notch-offset': `${Math.max(0, props.offset)}px`,
  '--w-notch-accent': props.accentColor,
}))

const openItem = computed(() => props.items.find((item) => item.id === openId.value) ?? null)

watch(
  () => props.items,
  (items) => {
    for (const item of items) {
      if (!(item.id in selected)) {
        selected[item.id] = item.defaultValue ?? item.options[0]?.id ?? ''
      }
    }
  },
  { immediate: true, deep: false },
)

function resolvedOption(item: NotchItem): NotchOption | undefined {
  const id = item.value ?? selected[item.id]
  return item.options.find((option) => option.id === id) ?? item.options[0]
}

function isSelected(item: NotchItem, option: NotchOption): boolean {
  return resolvedOption(item)?.id === option.id
}

function showValue(item: NotchItem): boolean {
  return item.showValue ?? props.showSelectedValue
}

function setTriggerRef(id: string, element: Element | null) {
  if (element instanceof HTMLButtonElement) triggerRefs.set(id, element)
  else triggerRefs.delete(id)
}

function focusTrigger(id: string) {
  triggerRefs.get(id)?.focus()
}

function focusOpenPanel() {
  const panel = panelRef.value
  if (!panel) return
  const current = panel.querySelector<HTMLButtonElement>('[aria-selected="true"]')
  const first = panel.querySelector<HTMLButtonElement>('[role="option"]')
  ;(current ?? first)?.focus()
}

function open(itemId: string) {
  const item = props.items.find((candidate) => candidate.id === itemId)
  if (!item) return

  openId.value = itemId
  void nextTick(focusOpenPanel)
}

function close(focusBack = true) {
  const previous = openId.value
  if (previous === null) return
  openId.value = null
  if (focusBack) void nextTick(() => focusTrigger(previous))
}

function toggleGroup(item: NotchItem) {
  if (openId.value === item.id) close()
  else open(item.id)
}

function selectOption(item: NotchItem, option: NotchOption) {
  if (item.value === undefined) selected[item.id] = option.id
  item.onChange?.(option.id, option)
  emit('change', item.id, option.id, option)
  if (props.closeOnSelect) close()
}

function handlePanelKeydown(event: KeyboardEvent) {
  const panel = panelRef.value
  if (!panel) return
  if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return

  const options = Array.from(panel.querySelectorAll<HTMLButtonElement>('[role="option"]'))
  if (!options.length) return

  event.preventDefault()
  const current = options.indexOf(document.activeElement as HTMLButtonElement)

  if (event.key === 'Home') {
    options[0]?.focus()
    return
  }
  if (event.key === 'End') {
    options.at(-1)?.focus()
    return
  }

  const step = event.key === 'ArrowDown' ? 1 : -1
  const next = current < 0 ? 0 : (current + step + options.length) % options.length
  options[next]?.focus()
}

function handleDocumentPointerDown(event: PointerEvent) {
  if (openId.value === null) return
  const target = event.target as Node | null
  if (target && rootRef.value?.contains(target)) return
  close(false)
}

function handleDocumentKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape' && openId.value !== null) {
    event.preventDefault()
    close()
  }
}

onMounted(() => {
  document.addEventListener('pointerdown', handleDocumentPointerDown)
  window.addEventListener('keydown', handleDocumentKeydown)
})

onBeforeUnmount(() => {
  document.removeEventListener('pointerdown', handleDocumentPointerDown)
  window.removeEventListener('keydown', handleDocumentKeydown)
})

defineExpose<NotchExpose>({
  close: () => close(false),
  open,
})
</script>

<template>
  <div
    ref="rootRef"
    class="w-notch"
    :class="[
      `w-notch--${props.position}`,
      `w-notch--${props.align}`,
      { 'w-notch--fixed': props.fixed },
      props.classes?.wrapper,
    ]"
    :style="[wrapperStyle, props.styles?.wrapper]"
    role="group"
    :aria-label="props.ariaLabel"
  >
    <div
      class="w-notch__shell"
      :class="[props.classes?.shell, { 'is-revealed': props.reveal }]"
      :style="props.styles?.shell"
    >
      <div
        v-if="openItem"
        ref="panelRef"
        class="w-notch__panel"
        :class="props.classes?.panel"
        :style="props.styles?.panel"
        role="listbox"
        :aria-label="openItem.label"
        @keydown="handlePanelKeydown"
      >
        <span class="w-notch__panel-label" aria-hidden="true">{{ openItem.label }}</span>

        <button
          v-for="option in openItem.options"
          :key="option.id"
          type="button"
          role="option"
          class="w-notch__option"
          :class="[props.classes?.option, { 'is-selected': isSelected(openItem, option) }]"
          :style="props.styles?.option"
          :aria-selected="isSelected(openItem, option)"
          @click="selectOption(openItem, option)"
        >
          <span v-if="option.icon" class="w-notch__icon" aria-hidden="true">
            <component :is="option.icon" v-if="typeof option.icon !== 'string'" />
            <template v-else>{{ option.icon }}</template>
          </span>
          <span class="w-notch__option-label">{{ option.label }}</span>
          <span v-if="isSelected(openItem, option)" class="w-notch__dot" aria-hidden="true" />
        </button>
      </div>

      <template v-else>
        <template v-for="(item, index) in props.items" :key="item.id">
          <span
            v-if="props.showDividers && index > 0"
            class="w-notch__divider"
            aria-hidden="true"
          />

          <button
            :ref="(element) => setTriggerRef(item.id, element as Element | null)"
            type="button"
            class="w-notch__trigger"
            :class="props.classes?.trigger"
            :style="props.styles?.trigger"
            aria-haspopup="listbox"
            :aria-expanded="openId === item.id"
            :aria-label="item.label"
            @click="toggleGroup(item)"
          >
            <span v-if="item.icon" class="w-notch__icon" aria-hidden="true">
              <component :is="item.icon" v-if="typeof item.icon !== 'string'" />
              <template v-else>{{ item.icon }}</template>
            </span>
            <span class="w-notch__label">{{ item.label }}</span>
            <span v-if="showValue(item)" class="w-notch__value">
              {{ resolvedOption(item)?.label }}
            </span>
          </button>
        </template>
      </template>
    </div>
  </div>
</template>
