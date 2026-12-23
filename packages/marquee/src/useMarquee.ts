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

export function useMarquee(rootRef: Ref<HTMLElement | null>, options: UseMarqueeOptions) {
  const copies = ref(normalizeRepeat(options.repeat()))
  let observer: ResizeObserver | null = null
  let frame = 0

  function measure() {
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
    if (containerSize <= 0 || copySize <= 0) return

    const track = root.querySelector<HTMLElement>('.w-marquee__track')
    const trackStyle = track ? getComputedStyle(track) : null
    const gap = trackStyle
      ? Number.parseFloat(vertical ? trackStyle.rowGap : trackStyle.columnGap) || 0
      : 0
    const needed = Math.ceil((containerSize + gap) / (copySize + gap)) + 1
    const minimum = normalizeRepeat(options.repeat())
    const next = Math.max(minimum, Math.min(needed, MAX_AUTO_COPIES))
    if (next !== copies.value) copies.value = next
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
    await nextTick()
    measure()

    const root = rootRef.value
    if (!root || typeof ResizeObserver === 'undefined') return
    observer = new ResizeObserver(scheduleMeasure)
    observer.observe(root)
    const copy = root.querySelector('.w-marquee__copy')
    if (copy) observer.observe(copy)
  })

  watch(options.repeat, (value) => {
    const minimum = normalizeRepeat(value)
    if (minimum > copies.value) {
      copies.value = minimum
    }
    scheduleMeasure()
  })
  watch([options.vertical, options.gap], scheduleMeasure)

  onBeforeUnmount(() => {
    observer?.disconnect()
    observer = null
    if (frame && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(frame)
    frame = 0
  })

  return { copies }
}
