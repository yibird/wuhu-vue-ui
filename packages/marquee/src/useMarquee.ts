import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import type { Ref } from 'vue'

const DEFAULT_REPEAT = 4
/** Guard against a tiny item in a very wide container flooding the DOM. */
const MAX_AUTO_COPIES = 20

export interface UseMarqueeOptions {
  repeat: () => number
  vertical: () => boolean
  gap: () => number | string
}

function normalizeRepeat(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_REPEAT
  return Math.max(1, Math.trunc(value))
}

interface GrowthSnapshot {
  containerSize: number
  trackSize: number
  copies: number
}

export function useMarquee(rootRef: Ref<HTMLElement | null>, options: UseMarqueeOptions) {
  const query =
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-reduced-motion: reduce)')
      : null
  const prefersReducedMotion = ref(query?.matches ?? false)
  const copies = ref(prefersReducedMotion.value ? 1 : normalizeRepeat(options.repeat()))
  let observer: ResizeObserver | null = null
  let frame = 0
  let axisUnconstrained = false
  let lastGrowth: GrowthSnapshot | null = null

  function handleReducedMotionChange(event: MediaQueryListEvent) {
    prefersReducedMotion.value = event.matches
  }

  function measure() {
    if (prefersReducedMotion.value) {
      axisUnconstrained = false
      lastGrowth = null
      if (copies.value !== 1) copies.value = 1
      return
    }

    const root = rootRef.value
    const copy = root?.querySelector<HTMLElement>('.w-marquee__copy')
    if (!root || !copy) return

    const vertical = options.vertical()
    const rootStyle = getComputedStyle(root)
    const padding = vertical
      ? (Number.parseFloat(rootStyle.paddingTop) || 0) +
        (Number.parseFloat(rootStyle.paddingBottom) || 0)
      : (Number.parseFloat(rootStyle.paddingLeft) || 0) +
        (Number.parseFloat(rootStyle.paddingRight) || 0)
    const containerSize = (vertical ? root.clientHeight : root.clientWidth) - padding
    const copySize = vertical ? copy.offsetHeight : copy.offsetWidth
    if (containerSize <= 0) return
    if (copySize <= 0) {
      lastGrowth = null
      if (copies.value !== 1) copies.value = 1
      return
    }

    const track = root.querySelector<HTMLElement>('.w-marquee__track')
    const trackSize = track ? (vertical ? track.offsetHeight : track.offsetWidth) : 0
    const minimum = normalizeRepeat(options.repeat())

    if (axisUnconstrained) {
      if (trackSize > 0 && Math.abs(containerSize - trackSize) <= 2) return
      axisUnconstrained = false
    }

    // Detect an unconstrained axis whose root grows with the track, stopping
    // the ResizeObserver feedback loop before it spirals to MAX_AUTO_COPIES.
    if (
      lastGrowth &&
      trackSize > lastGrowth.trackSize &&
      copies.value > lastGrowth.copies &&
      containerSize >= trackSize - 1 &&
      containerSize - lastGrowth.containerSize >= trackSize - lastGrowth.trackSize - 2
    ) {
      axisUnconstrained = true
      lastGrowth = null
      if (copies.value !== minimum) copies.value = minimum
      return
    }

    const trackStyle = track ? getComputedStyle(track) : null
    const rawGap = trackStyle ? (vertical ? trackStyle.rowGap : trackStyle.columnGap) : ''
    const gap = rawGap && !rawGap.includes('%') ? Math.max(0, Number.parseFloat(rawGap) || 0) : 0
    const needed = Math.ceil((containerSize + gap) / (copySize + gap)) + 1
    const next = Math.max(minimum, Math.min(needed, MAX_AUTO_COPIES))
    if (next !== copies.value) {
      lastGrowth =
        next > copies.value && trackSize > 0
          ? { containerSize, trackSize, copies: copies.value }
          : null
      copies.value = next
    } else {
      lastGrowth = null
    }
  }

  function scheduleMeasure() {
    if (typeof requestAnimationFrame !== 'function') {
      measure()
      return
    }
    if (frame) cancelAnimationFrame(frame)
    frame = requestAnimationFrame(() => {
      frame = 0
      measure()
    })
  }

  onMounted(async () => {
    if (query) {
      if (typeof query.addEventListener === 'function') {
        query.addEventListener('change', handleReducedMotionChange)
      } else if (typeof query.addListener === 'function') {
        query.addListener(handleReducedMotionChange)
      }
    }

    await nextTick()
    measure()

    const root = rootRef.value
    if (!root || typeof ResizeObserver === 'undefined') return
    observer = new ResizeObserver(scheduleMeasure)
    observer.observe(root)
    const copy = root.querySelector('.w-marquee__copy')
    if (copy) observer.observe(copy)
  })

  watch(prefersReducedMotion, (reduced) => {
    axisUnconstrained = false
    lastGrowth = null
    if (reduced) {
      if (copies.value !== 1) copies.value = 1
      return
    }
    const minimum = normalizeRepeat(options.repeat())
    if (copies.value < minimum) copies.value = minimum
    scheduleMeasure()
  })

  watch(options.repeat, (value) => {
    axisUnconstrained = false
    lastGrowth = null
    if (prefersReducedMotion.value) {
      if (copies.value !== 1) copies.value = 1
      return
    }
    const minimum = normalizeRepeat(value)
    if (minimum > copies.value) {
      copies.value = minimum
    }
    scheduleMeasure()
  })
  watch([options.vertical, options.gap], () => {
    axisUnconstrained = false
    lastGrowth = null
    scheduleMeasure()
  })

  onBeforeUnmount(() => {
    if (query) {
      if (typeof query.removeEventListener === 'function') {
        query.removeEventListener('change', handleReducedMotionChange)
      } else if (typeof query.removeListener === 'function') {
        query.removeListener(handleReducedMotionChange)
      }
    }
    observer?.disconnect()
    observer = null
    if (frame && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(frame)
    frame = 0
  })

  return { copies }
}
