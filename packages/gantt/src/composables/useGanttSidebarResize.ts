import { usePointerDrag } from '@wuhu-vue-ui/core'
import { computed, onScopeDispose, ref, watch, type Ref } from 'vue'

const MIN_TIMELINE_WIDTH = 120
const KEYBOARD_STEP = 16
const KEYBOARD_LARGE_STEP = 40

function measureScrollbarHeight(el: HTMLElement | undefined): number {
  if (!el || typeof window === 'undefined') return 0
  const style = window.getComputedStyle(el)
  const borderY =
    (Number.parseFloat(style.borderTopWidth) || 0) +
    (Number.parseFloat(style.borderBottomWidth) || 0)
  return Math.max(0, Math.round(el.offsetHeight - el.clientHeight - borderY))
}

export interface UseGanttSidebarResizeOptions {
  scrollRef: Ref<HTMLElement | undefined>
  sidebarWidth: () => number
  minSidebarWidth: () => number
  maxSidebarWidth: () => number
  resizable: () => boolean
  onBeforeResize: () => void
  onUpdateWidth: (width: number) => void
}

export function useGanttSidebarResize(options: UseGanttSidebarResizeOptions) {
  const initialWidth = Math.round(options.sidebarWidth())
  const width = ref(initialWidth)
  const resizing = ref(false)
  const containerWidth = ref(0)
  const scrollbarHeight = ref(0)

  let defaultWidth = initialWidth
  let lastEmittedWidth: number | null = null
  let startClientX = 0
  let originWidth = initialWidth
  let activePointerId: number | null = null
  let captureTarget: HTMLElement | null = null
  let previousUserSelect = ''
  let resizeObserver: ResizeObserver | null = null

  const minWidth = computed(() => Math.max(80, Math.round(options.minSidebarWidth())))
  const maxWidth = computed(() => Math.max(minWidth.value, Math.round(options.maxSidebarWidth())))

  const effectiveMaxWidth = computed(() => {
    if (containerWidth.value <= 0) return maxWidth.value
    return Math.min(
      maxWidth.value,
      Math.max(minWidth.value, containerWidth.value - MIN_TIMELINE_WIDTH),
    )
  })

  function clampWidth(value: number): number {
    return Math.min(effectiveMaxWidth.value, Math.max(minWidth.value, Math.round(value)))
  }

  width.value = Math.min(maxWidth.value, Math.max(minWidth.value, initialWidth))
  defaultWidth = width.value
  originWidth = width.value

  function applyWidth(next: number) {
    if (next === width.value) return
    width.value = next
    lastEmittedWidth = next
    options.onUpdateWidth(next)
  }

  function stopResizeObserver() {
    resizeObserver?.disconnect()
    resizeObserver = null
  }

  function syncContainerWidth() {
    const el = options.scrollRef.value
    const nextWidth = el?.clientWidth ?? 0
    scrollbarHeight.value = measureScrollbarHeight(el)
    if (nextWidth === containerWidth.value) return
    containerWidth.value = nextWidth
    if (nextWidth > 0) {
      const clamped = clampWidth(width.value)
      if (clamped !== width.value) {
        applyWidth(clamped)
      }
    }
  }

  watch(
    options.scrollRef,
    (el) => {
      stopResizeObserver()
      containerWidth.value = el?.clientWidth ?? 0
      scrollbarHeight.value = measureScrollbarHeight(el)
      if (containerWidth.value > 0) {
        const clamped = clampWidth(width.value)
        if (clamped !== width.value) {
          applyWidth(clamped)
        }
      }
      if (el && typeof ResizeObserver !== 'undefined') {
        resizeObserver = new ResizeObserver(syncContainerWidth)
        resizeObserver.observe(el)
      }
    },
    { immediate: true },
  )

  watch(options.sidebarWidth, (next) => {
    const clamped = clampWidth(next)
    width.value = clamped
    if (!resizing.value && clamped !== lastEmittedWidth) {
      defaultWidth = clamped
    }
    lastEmittedWidth = null
  })

  watch([minWidth, maxWidth], () => {
    const clamped = clampWidth(width.value)
    if (clamped !== width.value) {
      applyWidth(clamped)
    }
  })

  watch(options.resizable, (resizable) => {
    if (!resizable && resizing.value) {
      finishResize(true)
    }
  })

  function cleanupListeners() {
    drag.stop()
    if (typeof window !== 'undefined') {
      window.removeEventListener('keydown', handleWindowKeydown)
      window.removeEventListener('blur', handleWindowBlur)
    }
    if (captureTarget && activePointerId !== null) {
      try {
        captureTarget.releasePointerCapture(activePointerId)
      } catch {
        // Pointer capture may already be released.
      }
    }
    captureTarget = null
    activePointerId = null
  }

  function finishResize(canceled: boolean) {
    if (!resizing.value) return
    cleanupListeners()
    if (typeof document !== 'undefined') {
      document.body.style.userSelect = previousUserSelect
    }
    resizing.value = false
    if (canceled) {
      applyWidth(originWidth)
    }
  }

  function handleWindowKeydown(event: KeyboardEvent) {
    if (event.key === 'Escape' && resizing.value) {
      event.preventDefault()
      finishResize(true)
    }
  }

  function handleWindowBlur() {
    finishResize(false)
  }

  const drag = usePointerDrag({
    onMove: (event) => {
      if (!resizing.value) return
      const next = clampWidth(originWidth + (event.clientX - startClientX))
      applyWidth(next)
    },
    onEnd: (event) => {
      if (!resizing.value) return
      const next = clampWidth(originWidth + (event.clientX - startClientX))
      applyWidth(next)
      finishResize(false)
    },
    onCancel: () => {
      finishResize(true)
    },
  })

  function beginResize(event: PointerEvent) {
    if (
      resizing.value ||
      !options.resizable() ||
      event.button !== 0 ||
      event.pointerId === undefined
    )
      return

    event.preventDefault()
    event.stopPropagation()
    options.onBeforeResize()

    startClientX = event.clientX
    originWidth = width.value
    activePointerId = event.pointerId
    resizing.value = true

    if (typeof document !== 'undefined') {
      previousUserSelect = document.body.style.userSelect
      document.body.style.userSelect = 'none'
    }

    captureTarget = event.currentTarget instanceof HTMLElement ? event.currentTarget : null
    try {
      captureTarget?.setPointerCapture(event.pointerId)
    } catch {
      // Pointer capture is best-effort.
    }

    drag.start(event)
    if (typeof window !== 'undefined') {
      window.addEventListener('keydown', handleWindowKeydown)
      window.addEventListener('blur', handleWindowBlur)
    }
  }

  function resetWidth() {
    if (!options.resizable()) return
    options.onBeforeResize()
    applyWidth(clampWidth(defaultWidth))
  }

  function handleKeydown(event: KeyboardEvent) {
    if (!options.resizable()) return
    const step = event.shiftKey ? KEYBOARD_LARGE_STEP : KEYBOARD_STEP

    switch (event.key) {
      case 'ArrowLeft':
        event.preventDefault()
        applyWidth(clampWidth(width.value - step))
        break
      case 'ArrowRight':
        event.preventDefault()
        applyWidth(clampWidth(width.value + step))
        break
      case 'Home':
        event.preventDefault()
        applyWidth(minWidth.value)
        break
      case 'End':
        event.preventDefault()
        applyWidth(effectiveMaxWidth.value)
        break
      case 'Enter':
        event.preventDefault()
        resetWidth()
        break
    }
  }

  onScopeDispose(() => {
    stopResizeObserver()
    if (resizing.value) {
      cleanupListeners()
      if (typeof document !== 'undefined') {
        document.body.style.userSelect = previousUserSelect
      }
      resizing.value = false
    }
  })

  return {
    width,
    resizing,
    minWidth,
    maxWidth,
    effectiveMaxWidth,
    scrollbarHeight,
    beginResize,
    resetWidth,
    handleKeydown,
  }
}
