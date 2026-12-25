import { clamp, useRaf } from '@wuhu-vue-ui/core'
import {
  computed,
  nextTick,
  onScopeDispose,
  reactive,
  ref,
  watch,
  type CSSProperties,
  type Ref,
} from 'vue'
import type { OrgTreeId, OrgTreeProps, OrgTreeZoomEvent } from '../types'
import { nodeKey, orgTreeIdKey } from '../utils'
import type { useOrgTreeIndex } from './useOrgTreeIndex'

const PAN_MARGIN = 40

interface CachedPanBounds {
  minX: number
  maxX: number
  minY: number
  maxY: number
}

export type OrgTreeIndexApi = ReturnType<typeof useOrgTreeIndex>

function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
}

export function useOrgTreeViewport(
  props: OrgTreeProps,
  viewportRef: Ref<HTMLElement | undefined>,
  canvasRef: Ref<HTMLElement | undefined>,
  index: OrgTreeIndexApi,
  emitZoom: (event: OrgTreeZoomEvent) => void,
) {
  function scaleBounds(): [number, number] {
    const rawMin = props.minScale ?? 0.3
    const rawMax = props.maxScale ?? 3
    const min = Number.isFinite(rawMin) && rawMin > 0 ? rawMin : 0.3
    const max = Number.isFinite(rawMax) && rawMax > 0 ? rawMax : 3
    return min <= max ? [min, max] : [max, min]
  }

  function initialScale(): number {
    const raw = props.defaultScale ?? 1
    const base = Number.isFinite(raw) && raw > 0 ? raw : 1
    const [min, max] = scaleBounds()
    return clamp(base, min, max)
  }

  const scale = ref(initialScale())
  const translate = reactive({
    x: props.defaultOffset?.x ?? 0,
    y: props.defaultOffset?.y ?? 0,
  })
  const isPanning = ref(false)
  const isZooming = ref(false)
  const isAnimating = ref(false)

  let panBounds: CachedPanBounds | null = null
  let zoomTimer: ReturnType<typeof setTimeout> | null = null
  let animateTimer: ReturnType<typeof setTimeout> | null = null
  let pendingWheel: { factor: number; clientX: number; clientY: number } | null = null
  let wheelCoalescing = false

  const wheelRaf = useRaf(() => {
    if (pendingWheel) {
      const { factor, clientX, clientY } = pendingWheel
      pendingWheel = null
      zoomAt(scale.value * factor, clientX, clientY)
      wheelRaf.schedule()
      return
    }
    wheelCoalescing = false
  })

  function clearAnimation() {
    isAnimating.value = false
    if (animateTimer !== null) {
      clearTimeout(animateTimer)
      animateTimer = null
    }
  }

  function triggerViewTransition() {
    if (prefersReducedMotion()) {
      clearAnimation()
      return
    }
    isAnimating.value = true
    if (animateTimer !== null) clearTimeout(animateTimer)
    animateTimer = setTimeout(clearAnimation, 280)
  }

  function handleCanvasTransitionEnd(event: TransitionEvent) {
    if (event.target === canvasRef.value && event.propertyName === 'transform') clearAnimation()
  }

  function markZooming() {
    isZooming.value = true
    if (zoomTimer !== null) clearTimeout(zoomTimer)
    zoomTimer = setTimeout(() => {
      isZooming.value = false
      zoomTimer = null
    }, 150)
  }

  onScopeDispose(() => {
    wheelRaf.cancel()
    pendingWheel = null
    wheelCoalescing = false
    clearAnimation()
    if (zoomTimer !== null) {
      clearTimeout(zoomTimer)
      zoomTimer = null
    }
  })

  function measurePanBounds(): CachedPanBounds | null {
    const viewport = viewportRef.value
    if (!viewport) return null
    const width = viewport.clientWidth
    const height = viewport.clientHeight
    if (width <= 0 || height <= 0) return null

    const canvas = canvasRef.value
    const contentWidth = (canvas?.offsetWidth ?? 0) * scale.value
    const contentHeight = (canvas?.offsetHeight ?? 0) * scale.value
    const minX = PAN_MARGIN - contentWidth
    const maxX = width - PAN_MARGIN
    const minY = PAN_MARGIN - contentHeight
    const maxY = height - PAN_MARGIN

    return {
      minX: Math.min(minX, maxX),
      maxX: Math.max(minX, maxX),
      minY: Math.min(minY, maxY),
      maxY: Math.max(minY, maxY),
    }
  }

  function beginPan() {
    clearAnimation()
    isPanning.value = true
    panBounds = measurePanBounds()
  }

  function endPan() {
    isPanning.value = false
    panBounds = null
  }

  function setTranslation(x: number, y: number, useCachedBounds = false) {
    const bounds = useCachedBounds ? panBounds : measurePanBounds()
    if (!bounds) {
      translate.x = x
      translate.y = y
      return
    }
    translate.x = clamp(x, bounds.minX, bounds.maxX)
    translate.y = clamp(y, bounds.minY, bounds.maxY)
  }

  function notifyZoom() {
    emitZoom({ scale: scale.value, translate: { x: translate.x, y: translate.y } })
  }

  function zoomAt(nextScale: number, clientX?: number, clientY?: number) {
    const [min, max] = scaleBounds()
    const clamped = clamp(nextScale, min, max)
    if (Math.abs(clamped - scale.value) < 0.0001) return

    clearAnimation()
    markZooming()

    const viewport = viewportRef.value
    if (!viewport || viewport.clientWidth <= 0 || viewport.clientHeight <= 0) {
      scale.value = clamped
    } else {
      const rect = viewport.getBoundingClientRect()
      const px = (clientX ?? rect.left + viewport.clientWidth / 2) - rect.left
      const py = (clientY ?? rect.top + viewport.clientHeight / 2) - rect.top
      const ratio = clamped / scale.value
      const nextX = px - (px - translate.x) * ratio
      const nextY = py - (py - translate.y) * ratio
      scale.value = clamped
      setTranslation(nextX, nextY)
    }

    notifyZoom()
  }

  function zoomIn() {
    zoomAt(scale.value * 1.2)
  }

  function zoomOut() {
    zoomAt(scale.value / 1.2)
  }

  function center(notify = true) {
    const viewport = viewportRef.value
    const canvas = canvasRef.value
    if (!viewport || !canvas) return
    const width = viewport.clientWidth
    const height = viewport.clientHeight
    if (width <= 0 || height <= 0) return
    if (notify) triggerViewTransition()
    translate.x = Math.round((width - canvas.offsetWidth * scale.value) / 2)
    translate.y = Math.round((height - canvas.offsetHeight * scale.value) / 2)
    if (notify) notifyZoom()
  }

  function fit() {
    const viewport = viewportRef.value
    const canvas = canvasRef.value
    if (!viewport || !canvas) return
    const width = viewport.clientWidth
    const height = viewport.clientHeight
    const contentWidth = canvas.offsetWidth
    const contentHeight = canvas.offsetHeight
    if (width <= 0 || height <= 0 || contentWidth <= 0 || contentHeight <= 0) return

    const padding = 24
    const next = Math.min(
      (width - padding * 2) / contentWidth,
      (height - padding * 2) / contentHeight,
    )
    const [min, max] = scaleBounds()
    triggerViewTransition()
    scale.value = clamp(next, min, max)
    center(false)
    notifyZoom()
  }

  function resetView() {
    triggerViewTransition()
    scale.value = initialScale()
    translate.x = props.defaultOffset?.x ?? 0
    translate.y = props.defaultOffset?.y ?? 0
    if (props.center) center(false)
    notifyZoom()
  }

  watch(
    () => [props.minScale, props.maxScale] as const,
    () => {
      const [min, max] = scaleBounds()
      const clamped = clamp(scale.value, min, max)
      if (Math.abs(clamped - scale.value) >= 0.0001) {
        scale.value = clamped
        notifyZoom()
      }
    },
  )

  function handleWheel(event: WheelEvent) {
    if (!props.scalable || props.disabled || props.wheelZoom === 'none') return
    if (props.wheelZoom === 'ctrl' && !(event.ctrlKey || event.metaKey)) return
    if (event.deltaY === 0) return
    event.preventDefault()

    const factor = event.deltaY < 0 ? 1.12 : 1 / 1.12
    if (typeof requestAnimationFrame !== 'function' || !wheelCoalescing) {
      zoomAt(scale.value * factor, event.clientX, event.clientY)
      if (typeof requestAnimationFrame === 'function') {
        wheelCoalescing = true
        wheelRaf.schedule()
      }
      return
    }

    pendingWheel = {
      factor: (pendingWheel?.factor ?? 1) * factor,
      clientX: event.clientX,
      clientY: event.clientY,
    }
  }

  async function scrollToNode(id: OrgTreeId) {
    const key = orgTreeIdKey(id)
    const byKey = index.indexState.value.byKey
    const entry = byKey.get(key)
    if (!entry) return

    if (props.collapsable) {
      const next = new Set(index.expandKeysSet.value)
      let changed = false
      let parent = entry.parent
      while (parent) {
        const parentKey = nodeKey(parent, index.keys.value)
        if (!next.has(parentKey)) {
          next.add(parentKey)
          changed = true
        }
        parent = byKey.get(parentKey)?.parent ?? null
      }
      if (changed) {
        index.commitExpansion(next)
        await nextTick()
      }
    }

    const viewport = viewportRef.value
    if (!viewport || viewport.clientWidth <= 0) return

    const card = index.getCardElement(key)
    if (!card) return

    clearAnimation()
    const viewportRect = viewport.getBoundingClientRect()
    const cardRect = card.getBoundingClientRect()
    triggerViewTransition()
    translate.x +=
      viewportRect.left + viewport.clientWidth / 2 - (cardRect.left + cardRect.width / 2)
    translate.y +=
      viewportRect.top + viewport.clientHeight / 2 - (cardRect.top + cardRect.height / 2)
    setTranslation(translate.x, translate.y)
  }

  const canvasStyle = computed<CSSProperties>(() => {
    const active = isPanning.value || isZooming.value
    const x = active ? translate.x : Math.round(translate.x)
    const y = active ? translate.y : Math.round(translate.y)
    if (Math.abs(scale.value - 1) < 0.0001) {
      return x === 0 && y === 0 ? {} : { transform: `translate3d(${x}px, ${y}px, 0)` }
    }
    return {
      transform: `translate3d(${x}px, ${y}px, 0) scale(${scale.value})`,
    }
  })

  return {
    scale,
    translate,
    isAnimating,
    canvasStyle,
    beginPan,
    endPan,
    clearAnimation,
    setTranslation,
    zoomIn,
    zoomOut,
    center,
    fit,
    resetView,
    handleWheel,
    handleCanvasTransitionEnd,
    scrollToNode,
  }
}
