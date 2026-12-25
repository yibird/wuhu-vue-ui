import { computed, ref, watch, type Ref } from 'vue'
import { clamp } from '../core/format'
import type { FileViewerCapabilities, FileViewerProps } from '../types'

export function normalizeRotation(value: number): number {
  return ((value % 360) + 360) % 360
}

export interface UseViewerNavigationOptions {
  props: FileViewerProps
  capabilities: Ref<FileViewerCapabilities>
  showInfo: Ref<boolean>
  exitPseudoFullscreen: () => boolean
  toggleFullscreen: () => Promise<void>
  onUpdatePage: (page: number) => void
  onUpdateZoom: (zoom: number) => void
  onUpdateRotation: (rotation: number) => void
}

export function useViewerNavigation(options: UseViewerNavigationOptions) {
  const { props, capabilities } = options

  const page = ref(1)
  const pageInput = ref('1')
  const pageCount = ref(0)
  const zoom = ref(1)
  const rotation = ref(0)

  const hasPageControls = computed(() => capabilities.value.paged && pageCount.value > 1)

  function syncPageInput() {
    pageInput.value = String(page.value)
  }

  function applyPage(next: number, notify: boolean) {
    const maximum = pageCount.value > 0 ? pageCount.value : Math.max(1, next)
    const value = clamp(Math.round(next) || 1, 1, maximum)
    if (value === page.value) return
    page.value = value
    syncPageInput()
    if (notify) options.onUpdatePage(value)
  }

  function goToPage(next: number) {
    if (!capabilities.value.paged) return
    applyPage(next, true)
  }

  function previousPage() {
    goToPage(page.value - 1)
  }

  function nextPage() {
    goToPage(page.value + 1)
  }

  function commitPageInput() {
    const parsed = Number.parseInt(pageInput.value, 10)
    if (Number.isFinite(parsed)) goToPage(parsed)
    else syncPageInput()
  }

  function zoomBounds(): [number, number] {
    const rawMin = props.minZoom ?? 0.25
    const rawMax = props.maxZoom ?? 4
    const min = Number.isFinite(rawMin) && rawMin > 0 ? rawMin : 0.25
    const max = Number.isFinite(rawMax) && rawMax > 0 ? rawMax : 4
    return min <= max ? [min, max] : [max, min]
  }

  function setZoom(next: number, notify = true) {
    const [min, max] = zoomBounds()
    const value = clamp(Math.round(next * 100) / 100, min, max)
    if (value === zoom.value) return
    zoom.value = value
    if (notify) options.onUpdateZoom(value)
  }

  function zoomIn() {
    if (!capabilities.value.zoom) return
    setZoom(zoom.value + (props.zoomStep ?? 0.25))
  }

  function zoomOut() {
    if (!capabilities.value.zoom) return
    setZoom(zoom.value - (props.zoomStep ?? 0.25))
  }

  function resetZoom() {
    if (!capabilities.value.zoom) return
    setZoom(1)
  }

  function setRotation(next: number, notify = true) {
    const value = normalizeRotation(next)
    if (value === rotation.value) return
    rotation.value = value
    if (notify) options.onUpdateRotation(value)
  }

  function rotateLeft() {
    if (!capabilities.value.rotate) return
    setRotation(rotation.value - 90)
  }

  function rotateRight() {
    if (!capabilities.value.rotate) return
    setRotation(rotation.value + 90)
  }

  function resetForSource() {
    pageCount.value = 0
    const rawPage = props.page ?? props.initialPage ?? 1
    page.value = Number.isFinite(rawPage) ? Math.max(1, Math.round(rawPage)) : 1
    syncPageInput()
    const [min, max] = zoomBounds()
    const rawZoom = props.zoom ?? props.initialZoom ?? 1
    zoom.value = clamp(Number.isFinite(rawZoom) ? rawZoom : 1, min, max)
    const rawRotation = props.rotation ?? props.initialRotation ?? 0
    rotation.value = normalizeRotation(Number.isFinite(rawRotation) ? rawRotation : 0)
  }

  function handleWheel(event: WheelEvent) {
    if (!props.wheelZoom || !props.allowZoom || !capabilities.value.zoom) return
    if (!event.ctrlKey && !event.metaKey) return
    event.preventDefault()
    const factor = event.deltaY < 0 ? 1.12 : 0.89
    setZoom(zoom.value * factor)
  }

  function handleKeydown(event: KeyboardEvent) {
    const target = event.target
    if (
      target instanceof Element &&
      target.closest('input, textarea, select, [contenteditable]:not([contenteditable="false"])')
    ) {
      return
    }

    if (event.key === 'Escape') {
      if (options.exitPseudoFullscreen()) return
      if (options.showInfo.value) {
        options.showInfo.value = false
        return
      }
    }

    if (!props.keyboard || event.ctrlKey || event.metaKey || event.altKey) return

    switch (event.key) {
      case 'ArrowLeft':
        if (hasPageControls.value) {
          event.preventDefault()
          previousPage()
        }
        break
      case 'ArrowRight':
        if (hasPageControls.value) {
          event.preventDefault()
          nextPage()
        }
        break
      case '+':
      case '=':
        if (props.allowZoom && capabilities.value.zoom) {
          event.preventDefault()
          zoomIn()
        }
        break
      case '-':
      case '_':
        if (props.allowZoom && capabilities.value.zoom) {
          event.preventDefault()
          zoomOut()
        }
        break
      case '0':
        if (props.allowZoom && capabilities.value.zoom) {
          event.preventDefault()
          resetZoom()
        }
        break
      case 'r':
      case 'R':
        if (props.allowRotate && capabilities.value.rotate) {
          event.preventDefault()
          rotateRight()
        }
        break
      case 'f':
      case 'F':
        if (props.allowFullscreen) {
          event.preventDefault()
          void options.toggleFullscreen()
        }
        break
      default:
        break
    }
  }

  watch(
    () => props.page,
    (value) => {
      if (value === undefined || value === page.value) return
      applyPage(value, false)
    },
  )

  watch(
    () => props.zoom,
    (value) => {
      if (value === undefined || !Number.isFinite(value)) return
      const [min, max] = zoomBounds()
      const next = clamp(value, min, max)
      if (next !== zoom.value) zoom.value = next
    },
  )

  watch(
    () => [props.minZoom, props.maxZoom] as const,
    () => {
      const [min, max] = zoomBounds()
      const next = clamp(zoom.value, min, max)
      if (next !== zoom.value) {
        zoom.value = next
        options.onUpdateZoom(next)
      }
    },
  )

  watch(
    () => props.rotation,
    (value) => {
      if (value === undefined || !Number.isFinite(value)) return
      const next = normalizeRotation(value)
      if (next !== rotation.value) rotation.value = next
    },
  )

  watch(page, syncPageInput)

  return {
    page,
    pageInput,
    pageCount,
    zoom,
    rotation,
    hasPageControls,
    syncPageInput,
    applyPage,
    goToPage,
    previousPage,
    nextPage,
    commitPageInput,
    zoomIn,
    zoomOut,
    resetZoom,
    rotateLeft,
    rotateRight,
    resetForSource,
    handleWheel,
    handleKeydown,
  }
}
