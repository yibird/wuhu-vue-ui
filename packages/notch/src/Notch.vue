<script setup lang="ts">
import {
  computed,
  nextTick,
  onBeforeUnmount,
  onMounted,
  reactive,
  ref,
  shallowRef,
  toRaw,
  watch,
  type CSSProperties,
} from 'vue'
import { createSpringEvaluator, type SpringSample } from './spring'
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

const rootRef = shallowRef<HTMLElement | null>(null)
const shellRef = shallowRef<HTMLElement | null>(null)
const panelRef = shallowRef<HTMLElement | null>(null)
const openId = ref<string | null>(null)
const selected = reactive<Record<string, string>>({})
const revealPlaying = ref(props.reveal)
const isMorphing = ref(false)

/**
 * Exact 1:1 port of Aceternity UI's `motion.div layout` projection:
 * - Spring: `SHELL_SPRING = { stiffness: 380, damping: 34 }` (slightly underdamped,
 *   ~550ms full settle with subtle overshoot).
 * - Shell immediately adopts its destination layout box and projects from its
 *   previous visual rect using GPU `translate3d(dx, dy, 0) scale(sx, sy)` around
 *   `transform-origin: 50% 50%` (no child counter-scale), matching Motion's
 *   elastic liquid morph on both open and close.
 */
const SHELL_SPRING = { stiffness: 380, damping: 34 } as const
const REST_DELTA_PX = 0.12
const REST_VELOCITY_PX = 1
const MAX_SPRING_SECONDS = 1.5

interface SpringBoxState {
  cx: number
  cy: number
  w: number
  h: number
  vcx: number
  vcy: number
  vw: number
  vh: number
}

interface ActiveProjection {
  startTime: number
  targetCx: number
  targetCy: number
  targetW: number
  targetH: number
  evalCx: (t: number) => SpringSample
  evalCy: (t: number) => SpringSample
  evalW: (t: number) => SpringSample
  evalH: (t: number) => SpringSample
}

let springFrame = 0
let morphToken = 0
let unmounted = false
let listeningDismiss = false
let activeProjection: ActiveProjection | null = null

function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
}

function readActiveProjection(): SpringBoxState | null {
  if (!activeProjection) return null
  const elapsed = Math.max(0, (performance.now() - activeProjection.startTime) / 1000)
  const scx = activeProjection.evalCx(elapsed)
  const scy = activeProjection.evalCy(elapsed)
  const sw = activeProjection.evalW(elapsed)
  const sh = activeProjection.evalH(elapsed)
  return {
    cx: activeProjection.targetCx + scx.value,
    cy: activeProjection.targetCy + scy.value,
    w: Math.max(1, activeProjection.targetW + sw.value),
    h: Math.max(1, activeProjection.targetH + sh.value),
    vcx: scx.velocity,
    vcy: scy.velocity,
    vw: sw.velocity,
    vh: sh.velocity,
  }
}

function clearShellMorph() {
  if (springFrame) {
    cancelAnimationFrame(springFrame)
    springFrame = 0
  }
  activeProjection = null
  isMorphing.value = false

  const shell = shellRef.value
  if (shell) {
    shell.style.transform = ''
    shell.style.transformOrigin = ''
  }
}

function applyProjectionTransform(
  shell: HTMLElement,
  cx: number,
  cy: number,
  w: number,
  h: number,
  targetCx: number,
  targetCy: number,
  targetW: number,
  targetH: number,
) {
  const dx = cx - targetCx
  const dy = cy - targetCy
  const sx = targetW > 0 ? Math.max(0.01, w / targetW) : 1
  const sy = targetH > 0 ? Math.max(0.01, h / targetH) : 1
  shell.style.transform = `translate3d(${dx}px, ${dy}px, 0) scale(${sx}, ${sy})`
}

function animateLayoutProjection(shell: HTMLElement, from: SpringBoxState, last: DOMRect) {
  const targetCx = last.left + last.width / 2
  const targetCy = last.top + last.height / 2
  const targetW = last.width
  const targetH = last.height

  if (targetW <= 0 || targetH <= 0) return

  const unchanged =
    Math.abs(from.cx - targetCx) < 0.5 &&
    Math.abs(from.cy - targetCy) < 0.5 &&
    Math.abs(from.w - targetW) < 0.5 &&
    Math.abs(from.h - targetH) < 0.5 &&
    Math.abs(from.vcx) < REST_VELOCITY_PX &&
    Math.abs(from.vcy) < REST_VELOCITY_PX &&
    Math.abs(from.vw) < REST_VELOCITY_PX &&
    Math.abs(from.vh) < REST_VELOCITY_PX
  if (unchanged) return

  const evalCx = createSpringEvaluator(from.cx - targetCx, from.vcx, SHELL_SPRING)
  const evalCy = createSpringEvaluator(from.cy - targetCy, from.vcy, SHELL_SPRING)
  const evalW = createSpringEvaluator(from.w - targetW, from.vw, SHELL_SPRING)
  const evalH = createSpringEvaluator(from.h - targetH, from.vh, SHELL_SPRING)
  const startTime = performance.now()

  activeProjection = {
    startTime,
    targetCx,
    targetCy,
    targetW,
    targetH,
    evalCx,
    evalCy,
    evalW,
    evalH,
  }

  isMorphing.value = true
  shell.style.transformOrigin = '50% 50% 0px'
  applyProjectionTransform(
    shell,
    from.cx,
    from.cy,
    from.w,
    from.h,
    targetCx,
    targetCy,
    targetW,
    targetH,
  )

  const step = (now: number) => {
    const elapsed = Math.max(0, (now - startTime) / 1000)
    const scx = evalCx(elapsed)
    const scy = evalCy(elapsed)
    const sw = evalW(elapsed)
    const sh = evalH(elapsed)

    const atRest =
      elapsed >= MAX_SPRING_SECONDS ||
      (Math.abs(scx.value) < REST_DELTA_PX &&
        Math.abs(scy.value) < REST_DELTA_PX &&
        Math.abs(sw.value) < REST_DELTA_PX &&
        Math.abs(sh.value) < REST_DELTA_PX &&
        Math.abs(scx.velocity) < REST_VELOCITY_PX &&
        Math.abs(scy.velocity) < REST_VELOCITY_PX &&
        Math.abs(sw.velocity) < REST_VELOCITY_PX &&
        Math.abs(sh.velocity) < REST_VELOCITY_PX)

    if (atRest) {
      clearShellMorph()
      return
    }

    applyProjectionTransform(
      shell,
      targetCx + scx.value,
      targetCy + scy.value,
      Math.max(1, targetW + sw.value),
      Math.max(1, targetH + sh.value),
      targetCx,
      targetCy,
      targetW,
      targetH,
    )
    springFrame = requestAnimationFrame(step)
  }

  springFrame = requestAnimationFrame(step)
}

function setOpenState(next: string | null, after?: () => void) {
  const shell = shellRef.value
  const token = ++morphToken
  revealPlaying.value = false

  if (!shell || prefersReducedMotion()) {
    clearShellMorph()
    openId.value = next
    void nextTick(() => {
      if (unmounted || token !== morphToken) return
      after?.()
    })
    return
  }

  const inFlight = readActiveProjection()
  const firstRect = shell.getBoundingClientRect()
  const from: SpringBoxState = inFlight ?? {
    cx: firstRect.left + firstRect.width / 2,
    cy: firstRect.top + firstRect.height / 2,
    w: firstRect.width,
    h: firstRect.height,
    vcx: 0,
    vcy: 0,
    vw: 0,
    vh: 0,
  }

  // Clear any active projection before Vue flushes so `nextTick` measures the
  // natural destination box cleanly while the leaving view is popped out of flow.
  clearShellMorph()
  openId.value = next

  void nextTick(() => {
    if (unmounted || token !== morphToken || shellRef.value !== shell) return
    const lastRect = shell.getBoundingClientRect()
    after?.()
    if (from.w <= 0 && from.h <= 0 && lastRect.width <= 0 && lastRect.height <= 0) return
    animateLayoutProjection(shell, from, lastRect)
  })
}

/**
 * Mirrors Framer Motion's `AnimatePresence mode="popLayout"`: pops the leaving
 * view out of flow at its measured size so the shell immediately adopts the
 * entering view's box while the leaving view fades out over 150ms.
 */
function handleViewBeforeLeave(element: Element) {
  if (!(element instanceof HTMLElement)) return
  const width = element.offsetWidth
  const height = element.offsetHeight

  element.style.position = 'absolute'
  element.style.top = '50%'
  element.style.pointerEvents = 'none'
  if (width > 0) element.style.width = `${width}px`
  if (height > 0) element.style.height = `${height}px`

  if (props.align === 'start') {
    element.style.left = '0'
    element.style.right = 'auto'
    element.style.transform = 'translateY(-50%)'
  } else if (props.align === 'end') {
    element.style.right = '0'
    element.style.left = 'auto'
    element.style.transform = 'translateY(-50%)'
  } else {
    element.style.left = '50%'
    element.style.right = 'auto'
    element.style.transform = 'translate(-50%, -50%)'
  }
}

function handleViewCleanup(element: Element) {
  if (!(element instanceof HTMLElement)) return
  element.style.position = ''
  element.style.top = ''
  element.style.left = ''
  element.style.right = ''
  element.style.transform = ''
  element.style.pointerEvents = ''
  element.style.width = ''
  element.style.height = ''
}

const wrapperStyle = computed<CSSProperties>(() => ({
  '--w-notch-offset': `${Math.max(0, props.offset)}px`,
  '--w-notch-accent': props.accentColor,
}))

/** Panels open away from the pinned edge: bottom bar opens up, top bar opens down. */
const openDirection = computed(() => (props.position === 'top' ? 'bottom' : 'top'))

const openItem = computed(() => props.items.find((item) => item.id === openId.value) ?? null)
const openSelectedOptionId = computed(() =>
  openItem.value ? resolvedOption(openItem.value)?.id : undefined,
)

watch(
  () => props.items.map((item) => `${item.id}\0${item.defaultValue ?? ''}\0${item.options.length}`),
  () => {
    const items = props.items
    const validIds = new Set<string>()
    for (const item of items) {
      validIds.add(item.id)
      if (!(item.id in selected)) {
        selected[item.id] = item.defaultValue ?? item.options[0]?.id ?? ''
      }
    }
    for (const key of Object.keys(selected)) {
      if (!validIds.has(key)) delete selected[key]
    }
    if (openId.value !== null) {
      const activeItem = items.find((item) => item.id === openId.value)
      if (!activeItem || activeItem.options.length === 0) {
        clearShellMorph()
        openId.value = null
      }
    }
  },
  { immediate: true },
)

function resolvedOption(item: NotchItem): NotchOption | undefined {
  const id = item.value ?? selected[item.id]
  return item.options.find((option) => option.id === id) ?? item.options[0]
}

function showValue(item: NotchItem): boolean {
  return item.showValue ?? props.showSelectedValue
}

function focusTrigger(id: string) {
  const root = rootRef.value
  if (!root) return
  const triggers = root.querySelectorAll<HTMLButtonElement>('[data-notch-trigger-id]')
  for (const trigger of triggers) {
    if (trigger.dataset.notchTriggerId === id) {
      trigger.focus({ preventScroll: true })
      return
    }
  }
}

/**
 * Drop the reveal class once the shell entrance finishes (and skip it under
 * reduced motion, where `animationend` never fires).
 */
function handleShellAnimationEnd(event: AnimationEvent) {
  if (event.target === shellRef.value && event.animationName.startsWith('w-notch-reveal')) {
    revealPlaying.value = false
  }
}

function focusOpenPanel() {
  const panel = panelRef.value
  if (!panel) return
  const current = panel.querySelector<HTMLButtonElement>('[aria-selected="true"]')
  const first = panel.querySelector<HTMLButtonElement>('[role="option"]')
  ;(current ?? first)?.focus({ preventScroll: true })
}

function focusPanelContainer() {
  panelRef.value?.focus({ preventScroll: true })
}

function open(itemId: string, focusPanel = true) {
  const item = props.items.find((candidate) => candidate.id === itemId)
  if (!item || item.options.length === 0) return

  if (openId.value === itemId) {
    if (focusPanel) focusOpenPanel()
    else focusPanelContainer()
    return
  }

  setOpenState(itemId, focusPanel ? focusOpenPanel : focusPanelContainer)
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
  if (event.defaultPrevented || event.isComposing) return
  if (event.key === 'Escape' && openId.value !== null) {
    event.preventDefault()
    close()
  }
}

function syncDismissListeners(active: boolean) {
  if (typeof document === 'undefined' || typeof window === 'undefined') return
  if (active && !listeningDismiss) {
    listeningDismiss = true
    document.addEventListener('pointerdown', handleDocumentPointerDown)
    window.addEventListener('keydown', handleDocumentKeydown)
  } else if (!active && listeningDismiss) {
    listeningDismiss = false
    document.removeEventListener('pointerdown', handleDocumentPointerDown)
    window.removeEventListener('keydown', handleDocumentKeydown)
  }
}

watch(
  () => openId.value !== null,
  (active) => syncDismissListeners(active),
)

onMounted(() => {
  if (prefersReducedMotion()) revealPlaying.value = false
  if (openId.value !== null) syncDismissListeners(true)
})

onBeforeUnmount(() => {
  unmounted = true
  morphToken += 1
  clearShellMorph()
  syncDismissListeners(false)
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
      :class="[props.classes?.shell, { 'is-revealed': revealPlaying, 'is-morphing': isMorphing }]"
      :style="props.styles?.shell"
      @animationend="handleShellAnimationEnd"
    >
      <Transition
        name="w-notch-view"
        @before-leave="handleViewBeforeLeave"
        @after-leave="handleViewCleanup"
        @leave-cancelled="handleViewCleanup"
      >
        <div
          v-if="openItem"
          :key="`panel-${openItem.id}`"
          ref="panelRef"
          class="w-notch__panel"
          :class="props.classes?.panel"
          :style="props.styles?.panel"
          role="listbox"
          :aria-label="openItem.label"
          tabindex="-1"
          @keydown="handlePanelKeydown"
        >
          <button
            v-for="(option, optionIndex) in openItem.options"
            :key="option.id"
            type="button"
            role="option"
            class="w-notch__option"
            :class="[props.classes?.option, { 'is-selected': option.id === openSelectedOptionId }]"
            :style="[{ '--w-notch-option-index': optionIndex }, props.styles?.option]"
            :aria-selected="option.id === openSelectedOptionId"
            @click="selectOption(openItem, option)"
          >
            <span class="w-notch__option-main">
              <span v-if="option.icon" class="w-notch__icon" aria-hidden="true">
                <component :is="toRaw(option.icon)" v-if="typeof option.icon !== 'string'" />
                <template v-else>{{ option.icon }}</template>
              </span>
              <span class="w-notch__option-label">{{ option.label }}</span>
            </span>
            <span
              v-if="option.id === openSelectedOptionId"
              class="w-notch__dot"
              aria-hidden="true"
            />
          </button>
        </div>

        <div v-else key="triggers" class="w-notch__triggers">
          <template v-for="(item, index) in props.items" :key="item.id">
            <span
              v-if="props.showDividers && index > 0"
              class="w-notch__divider"
              aria-hidden="true"
            />

            <button
              :data-notch-trigger-id="item.id"
              type="button"
              class="w-notch__trigger"
              :class="props.classes?.trigger"
              :style="props.styles?.trigger"
              aria-haspopup="listbox"
              :aria-expanded="openId === item.id"
              :aria-label="showValue(item) ? undefined : item.label"
              @click="toggleGroup(item, $event)"
            >
              <span v-if="item.icon" class="w-notch__icon" aria-hidden="true">
                <component :is="toRaw(item.icon)" v-if="typeof item.icon !== 'string'" />
                <template v-else>{{ item.icon }}</template>
              </span>
              <span class="w-notch__label">{{ item.label }}</span>
              <span v-if="showValue(item)" class="w-notch__value">
                {{ resolvedOption(item)?.label }}
              </span>
            </button>
          </template>
        </div>
      </Transition>
    </div>
  </div>
</template>
