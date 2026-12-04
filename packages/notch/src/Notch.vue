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
  classes: undefined,
  styles: undefined,
})

const emit = defineEmits<NotchEmits>()

const rootRef = ref<HTMLElement | null>(null)
const shellRef = ref<HTMLElement | null>(null)
const contentRef = ref<HTMLElement | null>(null)
const panelRef = ref<HTMLElement | null>(null)
const openId = ref<string | null>(null)
const selected = reactive<Record<string, string>>({})
const revealPlaying = ref(props.reveal)
const triggerRefs = new Map<string, HTMLButtonElement>()

/**
 * Layout projection similar to Framer Motion: the shell is fixed to the new
 * box and a spring drives translate/scale from the old box while the content
 * is counter-scaled to keep labels at their natural size. This is compositor
 * friendly and avoids the reflow/clipping flicker of animating width/height.
 */
const SHELL_STIFFNESS = 800
const SHELL_DAMPING = 58

let springFrame = 0

function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
}

function clearShellMorph() {
  if (springFrame) {
    cancelAnimationFrame(springFrame)
    springFrame = 0
  }

  const shell = shellRef.value
  const content = contentRef.value
  if (shell) {
    shell.style.width = ''
    shell.style.height = ''
    shell.style.transform = ''
    shell.style.transformOrigin = ''
    shell.style.willChange = ''
  }
  if (content) {
    content.style.transform = ''
    content.style.transformOrigin = ''
    content.style.willChange = ''
  }
}

function animateProjection(
  shell: HTMLElement,
  content: HTMLElement,
  first: DOMRect,
  last: DOMRect,
) {
  const translateX = first.left - last.left
  const translateY = first.top - last.top
  const scaleX = last.width > 0 ? first.width / last.width : 1
  const scaleY = last.height > 0 ? first.height / last.height : 1

  const unchanged =
    Math.abs(translateX) < 0.5 &&
    Math.abs(translateY) < 0.5 &&
    Math.abs(scaleX - 1) < 0.005 &&
    Math.abs(scaleY - 1) < 0.005
  if (unchanged) return

  // Freeze the shell at the destination box; the projection starts at the old
  // box and springs back to identity.
  shell.style.width = `${last.width}px`
  shell.style.height = `${last.height}px`
  shell.style.transformOrigin = '0 0'
  content.style.transformOrigin = '0 0'
  shell.style.willChange = 'transform'
  content.style.willChange = 'transform'

  let position = 0
  let velocity = 0
  let previousTime = performance.now()

  const apply = () => {
    const remaining = 1 - position
    const sx = 1 + (scaleX - 1) * remaining
    const sy = 1 + (scaleY - 1) * remaining

    shell.style.transform = `translate(${translateX * remaining}px, ${translateY * remaining}px) scale(${sx}, ${sy})`
    // Counter-scale so the labels keep their natural size while the window moves.
    content.style.transform = `scale(${1 / sx}, ${1 / sy})`
  }

  apply()

  const frame = (time: number) => {
    const delta = Math.min((time - previousTime) / 1000, 1 / 30)
    previousTime = time

    const acceleration = -SHELL_STIFFNESS * (position - 1) - SHELL_DAMPING * velocity
    velocity += acceleration * delta
    position += velocity * delta
    apply()

    if (Math.abs(position - 1) < 0.002 && Math.abs(velocity) < 0.02) {
      clearShellMorph()
      return
    }

    springFrame = requestAnimationFrame(frame)
  }

  springFrame = requestAnimationFrame(frame)
}

function setOpenState(next: string | null, after?: () => void) {
  const shell = shellRef.value
  const content = contentRef.value
  const first = shell?.getBoundingClientRect() ?? null

  clearShellMorph()

  if (!shell || !content || !first || prefersReducedMotion()) {
    openId.value = next
    void (after ? nextTick(after) : nextTick())
    return
  }

  openId.value = next
  void nextTick(() => {
    const last = shell.getBoundingClientRect()
    after?.()
    animateProjection(shell, content, first, last)
  })
}

const wrapperStyle = computed<CSSProperties>(() => ({
  '--w-notch-offset': `${Math.max(0, props.offset)}px`,
  '--w-notch-accent': props.accentColor,
}))

/** Panels open away from the pinned edge: bottom bar opens up, top bar opens down. */
const openDirection = computed(() => (props.position === 'top' ? 'bottom' : 'top'))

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
  triggerRefs.get(id)?.focus({ preventScroll: true })
}

/**
 * The reveal keyframes set a transform with `fill-mode: both`; drop the class
 * once it ends so later layout springs are not overridden by the final frame.
 */
function handleShellAnimationEnd(event: AnimationEvent) {
  if (event.animationName.startsWith('w-notch-reveal')) revealPlaying.value = false
}

function focusOpenPanel() {
  const panel = panelRef.value
  if (!panel) return
  const current = panel.querySelector<HTMLButtonElement>('[aria-selected="true"]')
  const first = panel.querySelector<HTMLButtonElement>('[role="option"]')
  ;(current ?? first)?.focus({ preventScroll: true })
}

function open(itemId: string, focusPanel = true) {
  const item = props.items.find((candidate) => candidate.id === itemId)
  if (!item) return

  setOpenState(itemId, focusPanel ? focusOpenPanel : undefined)
}

function close(focusBack = true) {
  const previous = openId.value
  if (previous === null) return
  setOpenState(null, focusBack ? () => focusTrigger(previous) : undefined)
}

function toggleGroup(item: NotchItem, event?: MouseEvent) {
  if (openId.value === item.id) {
    close()
    return
  }

  // Keyboard activation (detail === 0) moves focus into the panel; pointer
  // activation keeps focus put so a focus ring does not flash while opening.
  const focusPanel = !(event instanceof MouseEvent) || event.detail === 0
  open(item.id, focusPanel)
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
    options[0]?.focus({ preventScroll: true })
    return
  }
  if (event.key === 'End') {
    options.at(-1)?.focus({ preventScroll: true })
    return
  }

  const step = event.key === 'ArrowDown' ? 1 : -1
  const next = current < 0 ? 0 : (current + step + options.length) % options.length
  options[next]?.focus({ preventScroll: true })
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
  clearShellMorph()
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
      `w-notch--open-${openDirection}`,
      { 'w-notch--fixed': props.fixed },
      props.classes?.wrapper,
    ]"
    :style="[wrapperStyle, props.styles?.wrapper]"
    role="group"
    aria-label="快捷控制栏"
  >
    <div
      ref="shellRef"
      class="w-notch__shell"
      :class="[props.classes?.shell, { 'is-revealed': revealPlaying }]"
      :style="props.styles?.shell"
      @animationend="handleShellAnimationEnd"
    >
      <div ref="contentRef" class="w-notch__content">
        <div
          v-if="openItem"
          :key="`panel-${openItem.id}`"
          ref="panelRef"
          class="w-notch__panel"
          :class="props.classes?.panel"
          :style="props.styles?.panel"
          role="listbox"
          :aria-label="openItem.label"
          @keydown="handlePanelKeydown"
        >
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

        <div v-else class="w-notch__triggers">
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
              @click="toggleGroup(item, $event)"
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
        </div>
      </div>
    </div>
  </div>
</template>
