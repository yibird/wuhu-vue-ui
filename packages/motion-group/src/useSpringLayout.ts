import { sampleSpring2D, type ResolvedSpringConfig, type Spring2DSample } from './spring'

interface LayoutSnapshot {
  left: number
  top: number
  vx: number
  vy: number
}

interface ActiveSpring {
  animation: Animation
  startTime: number
  evaluate: (elapsedSeconds: number) => Spring2DSample
}

export interface UseSpringLayoutOptions {
  getRoot: () => HTMLElement | null
  getConfig: () => ResolvedSpringConfig | null
  isDisabled: () => boolean
}

const MIN_DISTANCE_PX = 0.5
const MIN_VELOCITY_PX = 5

let cachedTranslateSupport: boolean | null = null

function supportsIndividualTranslate(): boolean {
  if (cachedTranslateSupport !== null) return cachedTranslateSupport
  cachedTranslateSupport =
    typeof CSS !== 'undefined' &&
    typeof CSS.supports === 'function' &&
    CSS.supports('translate', '0px 0px')
  return cachedTranslateSupport
}

function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
}

function readElapsedSeconds(active: ActiveSpring, now: number): number {
  const currentTime = active.animation.currentTime
  const elapsedMs =
    typeof currentTime === 'number' && Number.isFinite(currentTime)
      ? Math.max(0, currentTime)
      : Math.max(0, now - active.startTime)
  return elapsedMs / 1000
}

/**
 * Interruptible FLIP layout engine powered by analytical spring trajectories
 * and the Web Animations API. Preserves instantaneous visual position and
 * velocity across rapid consecutive updates.
 */
export function useSpringLayout(options: UseSpringLayoutOptions) {
  const activeSprings = new Map<HTMLElement, ActiveSpring>()
  const snapshots = new Map<HTMLElement, LayoutSnapshot>()
  const leavingElements = new WeakSet<HTMLElement>()
  const leaveOffsets = new WeakMap<HTMLElement, { x: number; y: number }>()

  function cancelAll() {
    for (const active of activeSprings.values()) {
      active.animation.cancel()
    }
    activeSprings.clear()
    snapshots.clear()
  }

  /**
   * Captures current visual positions and instantaneous velocities of all
   * direct children before a DOM update. Cancels active animations in a single
   * pass before reading rects to avoid read/write layout thrashing.
   */
  function capture(): Map<HTMLElement, DOMRect> | null {
    snapshots.clear()

    if (options.isDisabled() || !options.getConfig() || prefersReducedMotion()) {
      cancelAll()
      return null
    }

    const root = options.getRoot()
    if (!root) return null

    const now = performance.now()
    const activeSamples = new Map<HTMLElement, Spring2DSample>()

    for (const [el, active] of activeSprings) {
      const sample = active.evaluate(readElapsedSeconds(active, now))
      activeSamples.set(el, sample)
      active.animation.cancel()
    }
    activeSprings.clear()

    const rootRect = root.getBoundingClientRect()
    const originLeft = rootRect.left - root.scrollLeft
    const originTop = rootRect.top - root.scrollTop
    const rects = new Map<HTMLElement, DOMRect>()

    for (const child of Array.from(root.children)) {
      if (!(child instanceof HTMLElement) || leavingElements.has(child)) continue
      const rect = child.getBoundingClientRect()
      rects.set(child, rect)
      const sample = activeSamples.get(child)
      const offsetX = sample?.x ?? 0
      const offsetY = sample?.y ?? 0

      if (sample) {
        leaveOffsets.set(child, { x: offsetX, y: offsetY })
      } else {
        leaveOffsets.delete(child)
      }

      snapshots.set(child, {
        left: rect.left - originLeft + offsetX,
        top: rect.top - originTop + offsetY,
        vx: sample?.vx ?? 0,
        vy: sample?.vy ?? 0,
      })
    }

    return rects
  }

  /**
   * Measures post-update layout positions and launches compositor-thread WAAPI
   * spring animations from each child's previous visual state and velocity.
   */
  function animate() {
    if (snapshots.size === 0) return

    const config = options.getConfig()
    if (options.isDisabled() || !config || prefersReducedMotion()) {
      snapshots.clear()
      return
    }

    const root = options.getRoot()
    if (!root) {
      snapshots.clear()
      return
    }

    const rootRect = root.getBoundingClientRect()
    const originLeft = rootRect.left - root.scrollLeft
    const originTop = rootRect.top - root.scrollTop
    const pending: { el: HTMLElement; dx: number; dy: number; vx: number; vy: number }[] = []

    for (const child of Array.from(root.children)) {
      if (!(child instanceof HTMLElement) || leavingElements.has(child)) continue
      const prev = snapshots.get(child)
      if (!prev) continue

      const rect = child.getBoundingClientRect()
      const dx = prev.left - (rect.left - originLeft)
      const dy = prev.top - (rect.top - originTop)

      if (
        Math.abs(dx) < MIN_DISTANCE_PX &&
        Math.abs(dy) < MIN_DISTANCE_PX &&
        Math.abs(prev.vx) < MIN_VELOCITY_PX &&
        Math.abs(prev.vy) < MIN_VELOCITY_PX
      ) {
        continue
      }

      pending.push({ el: child, dx, dy, vx: prev.vx, vy: prev.vy })
    }

    snapshots.clear()
    if (pending.length === 0) return

    const useTranslate = supportsIndividualTranslate()
    const startTime = performance.now()

    for (const item of pending) {
      if (typeof item.el.animate !== 'function') continue

      const trajectory = sampleSpring2D(item.dx, item.dy, item.vx, item.vy, config)
      const keyframes: Keyframe[] = useTranslate
        ? trajectory.points.map((point) => ({ translate: `${point.x}px ${point.y}px` }))
        : trajectory.points.map((point) => ({
            transform: `translate3d(${point.x}px, ${point.y}px, 0)`,
          }))

      const animation = item.el.animate(keyframes, {
        duration: trajectory.durationMs,
        easing: 'linear',
      })

      const active: ActiveSpring = {
        animation,
        startTime,
        evaluate: trajectory.evaluate,
      }
      activeSprings.set(item.el, active)

      const cleanup = () => {
        if (activeSprings.get(item.el) === active) {
          activeSprings.delete(item.el)
        }
      }
      if (typeof animation.addEventListener === 'function') {
        animation.addEventListener('finish', cleanup, { once: true })
        animation.addEventListener('cancel', cleanup, { once: true })
      }
    }
  }

  /**
   * Marks an element as leaving and returns any visual offset inherited from
   * an active spring so absolute pinning preserves mid-flight position.
   */
  function markLeaving(element: HTMLElement): { x: number; y: number } {
    leavingElements.add(element)

    const active = activeSprings.get(element)
    if (active) {
      const sample = active.evaluate(readElapsedSeconds(active, performance.now()))
      active.animation.cancel()
      activeSprings.delete(element)
      leaveOffsets.delete(element)
      return { x: sample.x, y: sample.y }
    }

    const offset = leaveOffsets.get(element) ?? { x: 0, y: 0 }
    leaveOffsets.delete(element)
    return offset
  }

  function unmarkLeaving(element: HTMLElement) {
    leavingElements.delete(element)
    leaveOffsets.delete(element)
  }

  return {
    capture,
    animate,
    markLeaving,
    unmarkLeaving,
    cancelAll,
  }
}
