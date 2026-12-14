import { usePointerDrag } from '@wuhu-vue-ui/core'
import { computed, onScopeDispose, ref, watch, type Ref } from 'vue'

const MIN_TIMELINE_WIDTH = 120
const KEYBOARD_STEP = 16
const KEYBOARD_LARGE_STEP = 40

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

  let defaultWidth = initialWidth
  let lastEmittedWidth: number | null = null
  let startClientX = 0
  let originWidth = initialWidth
  let activePointerId: number | null = null
  let captureTarget: HTMLElement | null = null
  let previousUserSelect = ''

  const minWidth = computed(() => Math.max(80, Math.round(options.minSidebarWidth())))
  const maxWidth = computed(() => Math.max(minWidth.value, Math.round(options.maxSidebarWidth())))

  function effectiveMaxWidth(): number {
    const clientWidth = options.scrollRef.value?.clientWidth ?? 0
    if (clientWidth <= 0) return maxWidth.value
    return Math.min(maxWidth.value, Math.max(minWidth.value, clientWidth - MIN_TIMELINE_WIDTH))
  }

  function clampWidth(value: number): number {
    return Math.min(effectiveMaxWidth(), Math.max(minWidth.value, Math.round(value)))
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

  watch(options.sidebarWidth, (next) => {
    const clamped = clampWidth(next)
    width.value = clamped
    if (clamped !== lastEmittedWidth) {
      defaultWidth = clamped
    }
    lastEmittedWidth = null
  })

  watch([minWidth, maxWidth], () => {
    const clamped = clampWidth(width.value)
    if (clamped !== width.value) {
      width.value = clamped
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
        applyWidth(effectiveMaxWidth())
        break
      case 'Enter':
        event.preventDefault()
        resetWidth()
        break
    }
  }

  onScopeDispose(() => {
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
    beginResize,
    resetWidth,
    handleKeydown,
  }
}
