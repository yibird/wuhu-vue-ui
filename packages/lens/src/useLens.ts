import { useControllableState } from '@wuhu-vue-ui/core'
import {
  computed,
  getCurrentScope,
  onMounted,
  onScopeDispose,
  ref,
  toValue,
  watch,
  type ComputedRef,
  type MaybeRefOrGetter,
  type Ref,
} from 'vue'
import type { LensPosition } from './types'

const DEFAULT_FALLBACK_POSITION: LensPosition = { x: 200, y: 150 }

export interface UseLensOptions {
  /** Container element used to measure pointer coordinates. */
  containerRef: Ref<HTMLElement | null>
  /** Controlled lens coordinates. */
  position?: MaybeRefOrGetter<LensPosition | undefined>
  /** Initial resting coordinates shown when not hovering. */
  defaultPosition?: MaybeRefOrGetter<LensPosition | undefined>
  /** Keep the lens fixed at its position instead of following the pointer. */
  isStatic?: MaybeRefOrGetter<boolean | undefined>
  /** Controlled hovering state. */
  hovering?: MaybeRefOrGetter<boolean | undefined>
  /** Disable all pointer and keyboard interaction. */
  disabled?: MaybeRefOrGetter<boolean | undefined>
  /** Arrow-key step in pixels. */
  keyboardStep?: MaybeRefOrGetter<number | undefined>
  /** Invoked whenever the lens coordinates change through interaction or API. */
  onPositionChange?: (position: LensPosition) => void
  /** Invoked whenever the hovering state changes. */
  onHoveringChange?: (hovering: boolean) => void
  /** Invoked when the pointer enters and activates the lens. */
  onEnter?: (position: LensPosition) => void
  /** Invoked when the pointer leaves or the lens is dismissed. */
  onLeave?: () => void
}

export interface UseLensReturn {
  isActive: ComputedRef<boolean>
  isHovering: ComputedRef<boolean>
  isKeyboardActive: ComputedRef<boolean>
  position: ComputedRef<LensPosition>
  setPosition: (position: LensPosition) => void
  show: (position?: LensPosition) => void
  hide: () => void
  handlePointerEnter: (event: PointerEvent) => void
  handlePointerMove: (event: PointerEvent) => void
  handlePointerLeave: () => void
  handlePointerCancel: () => void
  handleKeydown: (event: KeyboardEvent) => void
  handleBlur: () => void
}

function roundCoord(value: number): number {
  return Math.round(value * 100) / 100
}

function normalizePosition(position: LensPosition): LensPosition {
  return {
    x: Number.isFinite(position.x) ? roundCoord(position.x) : 0,
    y: Number.isFinite(position.y) ? roundCoord(position.y) : 0,
  }
}

function clampToBounds(position: LensPosition, bounds: DOMRect | null): LensPosition {
  const normalized = normalizePosition(position)
  if (!bounds || bounds.width <= 0 || bounds.height <= 0) {
    return normalized
  }
  return {
    x: roundCoord(Math.min(bounds.width, Math.max(0, normalized.x))),
    y: roundCoord(Math.min(bounds.height, Math.max(0, normalized.y))),
  }
}

function isSamePosition(a: LensPosition, b: LensPosition): boolean {
  return a.x === b.x && a.y === b.y
}

export function useLens(options: UseLensOptions): UseLensReturn {
  const initial =
    toValue(options.position) ?? toValue(options.defaultPosition) ?? DEFAULT_FALLBACK_POSITION
  const internalPosition = ref<LensPosition>(normalizePosition(initial))
  const isKeyboardActive = ref(false)
  const isDismissed = ref(false)

  let cachedRect: DOMRect | null = null
  let resizeObserver: ResizeObserver | undefined
  let trackingGeometry = false

  const isDisabled = computed(() => Boolean(toValue(options.disabled)))
  const isStatic = computed(() => Boolean(toValue(options.isStatic)))
  const stepSize = computed(() => {
    const raw = toValue(options.keyboardStep)
    return typeof raw === 'number' && Number.isFinite(raw) && raw > 0 ? raw : 16
  })

  const { value: isHovering, setValue: setHovering } = useControllableState<boolean>({
    value: () => toValue(options.hovering),
    defaultValue: false,
    onChange: (next) => {
      options.onHoveringChange?.(next)
    },
  })

  const position = computed<LensPosition>(() => {
    const controlled = toValue(options.position)
    const fallback = toValue(options.defaultPosition)

    if (isStatic.value) {
      return normalizePosition(controlled ?? fallback ?? internalPosition.value)
    }
    if (controlled !== undefined) {
      return normalizePosition(controlled)
    }
    if (!isHovering.value && !isKeyboardActive.value && fallback !== undefined) {
      return normalizePosition(fallback)
    }
    return internalPosition.value
  })

  const isActive = computed(() => {
    if (isDisabled.value) return false
    if (isStatic.value) return true
    if (isHovering.value || isKeyboardActive.value) return true
    return toValue(options.defaultPosition) !== undefined && !isDismissed.value
  })

  function invalidateRect() {
    cachedRect = null
  }

  function startGeometryTracking() {
    if (trackingGeometry || typeof window === 'undefined') return
    trackingGeometry = true
    window.addEventListener('scroll', invalidateRect, { capture: true, passive: true })
    window.addEventListener('resize', invalidateRect, { passive: true })
  }

  function stopGeometryTracking() {
    if (!trackingGeometry || typeof window === 'undefined') return
    trackingGeometry = false
    window.removeEventListener('scroll', invalidateRect, true)
    window.removeEventListener('resize', invalidateRect)
  }

  function measureBounds(force = false): DOMRect | null {
    const el = options.containerRef.value
    if (!el) return null
    if (force || !cachedRect) {
      cachedRect = el.getBoundingClientRect()
    }
    return cachedRect
  }

  function commitPosition(next: LensPosition) {
    const normalized = normalizePosition(next)
    const previous = position.value
    internalPosition.value = normalized
    if (!isSamePosition(previous, normalized)) {
      options.onPositionChange?.(normalized)
    }
  }

  function updateFromPointer(event: PointerEvent, forceMeasure = false) {
    const bounds = measureBounds(forceMeasure)
    if (!bounds || bounds.width <= 0 || bounds.height <= 0) return

    const next = clampToBounds(
      {
        x: event.clientX - bounds.left,
        y: event.clientY - bounds.top,
      },
      bounds,
    )
    commitPosition(next)
  }

  function setPosition(next: LensPosition) {
    commitPosition(next)
  }

  function show(next?: LensPosition) {
    if (isDisabled.value) return
    isDismissed.value = false
    if (next) {
      commitPosition(next)
    } else {
      const bounds = measureBounds(true)
      const fallback = toValue(options.position) ?? toValue(options.defaultPosition)
      if (!fallback && bounds && bounds.width > 0 && bounds.height > 0) {
        commitPosition({ x: bounds.width / 2, y: bounds.height / 2 })
      }
    }
    if (!isStatic.value) {
      isKeyboardActive.value = true
    }
  }

  function hide() {
    const wasHovering = isHovering.value
    isKeyboardActive.value = false
    isDismissed.value = true
    stopGeometryTracking()
    invalidateRect()
    if (wasHovering) {
      setHovering(false)
      options.onLeave?.()
    }
  }

  function handlePointerEnter(event: PointerEvent) {
    if (isDisabled.value || isStatic.value) return
    isDismissed.value = false
    isKeyboardActive.value = false
    startGeometryTracking()
    updateFromPointer(event, true)
    const wasHovering = isHovering.value
    setHovering(true)
    if (!wasHovering) {
      options.onEnter?.(position.value)
    }
  }

  function handlePointerMove(event: PointerEvent) {
    if (isDisabled.value || isStatic.value) return
    updateFromPointer(event, false)
    if (!isHovering.value) {
      isDismissed.value = false
      startGeometryTracking()
      setHovering(true)
      options.onEnter?.(position.value)
    }
  }

  function handlePointerLeave() {
    if (isDisabled.value || isStatic.value) return
    stopGeometryTracking()
    invalidateRect()
    if (isHovering.value) {
      setHovering(false)
      options.onLeave?.()
    }
  }

  function handlePointerCancel() {
    handlePointerLeave()
  }

  function handleKeydown(event: KeyboardEvent) {
    if (isDisabled.value) return
    if (event.target !== options.containerRef.value) return

    if (event.key === 'Escape') {
      if (isActive.value && !isStatic.value) {
        event.preventDefault()
        hide()
      }
      return
    }

    if (isStatic.value) return

    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      if (isKeyboardActive.value) {
        isKeyboardActive.value = false
        if (toValue(options.defaultPosition) !== undefined) {
          isDismissed.value = true
        }
      } else {
        show()
      }
      return
    }

    const step = stepSize.value * (event.shiftKey ? 4 : 1)
    let dx = 0
    let dy = 0

    switch (event.key) {
      case 'ArrowLeft':
        dx = -step
        break
      case 'ArrowRight':
        dx = step
        break
      case 'ArrowUp':
        dy = -step
        break
      case 'ArrowDown':
        dy = step
        break
      default:
        return
    }

    event.preventDefault()
    const bounds = measureBounds(true)
    const wasActive = isActive.value

    isDismissed.value = false
    isKeyboardActive.value = true

    const base =
      !wasActive &&
      toValue(options.position) === undefined &&
      toValue(options.defaultPosition) === undefined &&
      bounds &&
      bounds.width > 0 &&
      bounds.height > 0
        ? { x: bounds.width / 2, y: bounds.height / 2 }
        : position.value

    commitPosition(clampToBounds({ x: base.x + dx, y: base.y + dy }, bounds))
  }

  function handleBlur() {
    if (isKeyboardActive.value) {
      isKeyboardActive.value = false
    }
  }

  function setupResizeObserver() {
    resizeObserver?.disconnect()
    resizeObserver = undefined
    if (typeof ResizeObserver === 'undefined' || !options.containerRef.value) return
    resizeObserver = new ResizeObserver(() => {
      invalidateRect()
    })
    resizeObserver.observe(options.containerRef.value)
  }

  watch(
    () => toValue(options.defaultPosition),
    (next) => {
      if (next !== undefined) {
        isDismissed.value = false
        if (!isHovering.value && !isKeyboardActive.value) {
          internalPosition.value = normalizePosition(next)
        }
      }
    },
  )

  watch(isDisabled, (disabled) => {
    if (!disabled) return
    stopGeometryTracking()
    invalidateRect()
    isKeyboardActive.value = false
    if (isHovering.value) {
      setHovering(false)
      options.onLeave?.()
    }
  })

  watch(isStatic, (staticMode) => {
    if (!staticMode) return
    stopGeometryTracking()
    isDismissed.value = false
    isKeyboardActive.value = false
    if (isHovering.value) {
      setHovering(false)
    }
  })

  onMounted(() => {
    setupResizeObserver()
  })

  function cleanup() {
    resizeObserver?.disconnect()
    resizeObserver = undefined
    stopGeometryTracking()
    invalidateRect()
  }

  if (getCurrentScope()) {
    onScopeDispose(cleanup)
  }

  return {
    isActive,
    isHovering,
    isKeyboardActive: computed(() => isKeyboardActive.value),
    position,
    setPosition,
    show,
    hide,
    handlePointerEnter,
    handlePointerMove,
    handlePointerLeave,
    handlePointerCancel,
    handleKeydown,
    handleBlur,
  }
}
