import { usePrefersReducedMotion } from '@wuhu-vue-ui/core'
import { getCurrentScope, onScopeDispose, ref, watch, type Ref } from 'vue'

/** Spring stiffness for the divider endpoints chasing the knob (Bencho tuning). */
const SPRING_STIFFNESS = 620
/** Spring damping for the divider endpoints chasing the knob. */
const SPRING_DAMPING = 44
/** Exponential decay factor per second used by click/keyboard/flick glides. */
const GLIDE_DECAY = 0.0004
/** Normalized velocity threshold (0..1 per ms) that triggers a flick-to-edge glide. */
const FLICK_VELOCITY_THRESHOLD = 0.0025
/** Maximum age (ms) of the last move sample that still counts as a flick on release. */
const FLICK_RECENCY_MS = 80
/** Upper bound on frame delta time (seconds) to keep spring integration stable. */
const MAX_DT = 0.033
const SETTLE_EPSILON = 0.0006
const VELOCITY_SETTLE_EPSILON = 0.002
const GLIDE_SNAP_EPSILON = 0.0005

export interface UseSliderPhysicsOptions {
  /** Initial slider value (0..100). */
  initialValue: number
  /** Returns the current pixel length of the active drag axis (width or height). */
  getAxisSize: () => number
  /** Invoked on each animation frame while a flick-to-edge glide is running. */
  onFlickStep?: (value: number) => void
}

export interface UseSliderPhysicsReturn {
  /** Rendered knob/midpoint position (0..100), updated smoothly during glides. */
  visualPosition: Ref<number>
  /** Signed quadratic-Bezier bend offset in px (0 when straight/settled). */
  bend: Ref<number>
  /** Begin a pointer gesture from the current value. */
  startDrag: (currentPercent: number) => void
  /** Track a direct pointer drag step (1:1 knob tracking + trailing jelly spring). */
  moveDrag: (nextPercent: number) => void
  /** End a pointer drag; returns true when a fast flick initiated a glide to 0% or 100%. */
  endDrag: () => boolean
  /** Smoothly glide the visual position toward a target percentage with elastic bend. */
  glideTo: (targetPercent: number, emitSteps?: boolean) => void
  /** Immediately snap both knob and divider endpoints with zero bend. */
  snapTo: (targetPercent: number) => void
  /** Cancel any active animation frame loop. */
  stop: () => void
}

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0.5
  return Math.min(1, Math.max(0, value))
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

function nowMs(): number {
  return typeof performance !== 'undefined' ? performance.now() : Date.now()
}

function computeBendPx(curP: number, endsP: number, axisSize: number): number {
  if (axisSize <= 0) return 0
  const maxBend = Math.min(12, Math.max(9, axisSize * 0.024))
  return clamp((curP - endsP) * axisSize * 0.5, -maxBend, maxBend)
}

export function useSliderPhysics(options: UseSliderPhysicsOptions): UseSliderPhysicsReturn {
  const reducedMotion = usePrefersReducedMotion()

  const initialP = clamp01(options.initialValue / 100)
  const visualPosition = ref(initialP * 100)
  const bend = ref(0)

  let curP = initialP
  let endsP = initialP
  let endsV = 0
  let glideTargetP: number | null = null
  let glideEmits = false
  let rafId: number | null = null
  let prevFrameTime = 0

  let lastMoveP = initialP
  let lastMoveTime = 0
  let moveVelocity = 0
  let hasDragged = false

  function stop() {
    if (rafId !== null && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(rafId)
    }
    rafId = null
    prevFrameTime = 0
  }

  function tick(timestamp: number) {
    rafId = null
    if (reducedMotion.value) {
      const finalPercent = (glideTargetP ?? curP) * 100
      const shouldEmit = glideTargetP !== null && glideEmits
      snapTo(finalPercent)
      if (shouldEmit) options.onFlickStep?.(finalPercent)
      return
    }
    const dt =
      prevFrameTime === 0
        ? 1 / 60
        : Math.min(MAX_DT, Math.max(0.001, (timestamp - prevFrameTime) / 1000))
    prevFrameTime = timestamp

    if (glideTargetP !== null) {
      curP += (glideTargetP - curP) * (1 - Math.pow(GLIDE_DECAY, dt))
      if (Math.abs(glideTargetP - curP) < GLIDE_SNAP_EPSILON) {
        curP = glideTargetP
        const finalPercent = curP * 100
        const shouldEmit = glideEmits
        glideTargetP = null
        glideEmits = false
        visualPosition.value = finalPercent
        if (shouldEmit) options.onFlickStep?.(finalPercent)
      } else {
        const stepPercent = curP * 100
        visualPosition.value = stepPercent
        if (glideEmits) options.onFlickStep?.(stepPercent)
      }
    }

    endsV += ((curP - endsP) * SPRING_STIFFNESS - endsV * SPRING_DAMPING) * dt
    endsP += endsV * dt

    const axisSize = Math.max(0, options.getAxisSize())
    const nextBend = computeBendPx(curP, endsP, axisSize)

    if (
      glideTargetP === null &&
      Math.abs(curP - endsP) < SETTLE_EPSILON &&
      Math.abs(endsV) < VELOCITY_SETTLE_EPSILON
    ) {
      endsP = curP
      endsV = 0
      bend.value = 0
      prevFrameTime = 0
      return
    }

    bend.value = Math.abs(nextBend) < 0.05 ? 0 : nextBend
    scheduleFrame()
  }

  function scheduleFrame() {
    if (rafId !== null || typeof requestAnimationFrame !== 'function') return
    rafId = requestAnimationFrame(tick)
  }

  function snapTo(targetPercent: number) {
    stop()
    const p = clamp01(targetPercent / 100)
    curP = p
    endsP = p
    endsV = 0
    glideTargetP = null
    glideEmits = false
    hasDragged = false
    moveVelocity = 0
    visualPosition.value = p * 100
    bend.value = 0
  }

  function glideTo(targetPercent: number, emitSteps = false) {
    const axisSize = Math.max(0, options.getAxisSize())
    if (reducedMotion.value || axisSize <= 0 || typeof requestAnimationFrame !== 'function') {
      snapTo(targetPercent)
      if (emitSteps) options.onFlickStep?.(clamp01(targetPercent / 100) * 100)
      return
    }

    glideTargetP = clamp01(targetPercent / 100)
    glideEmits = emitSteps
    scheduleFrame()
  }

  function startDrag(currentPercent: number) {
    glideTargetP = null
    glideEmits = false
    lastMoveP = clamp01(currentPercent / 100)
    lastMoveTime = nowMs()
    moveVelocity = 0
    hasDragged = false
  }

  function moveDrag(nextPercent: number) {
    const nextP = clamp01(nextPercent / 100)
    const t = nowMs()
    const dtMs = Math.max(1, t - lastMoveTime)
    moveVelocity = (nextP - lastMoveP) / dtMs
    lastMoveP = nextP
    lastMoveTime = t
    hasDragged = true

    glideTargetP = null
    glideEmits = false
    curP = nextP
    visualPosition.value = nextP * 100

    const axisSize = Math.max(0, options.getAxisSize())
    if (reducedMotion.value || axisSize <= 0 || typeof requestAnimationFrame !== 'function') {
      endsP = curP
      endsV = 0
      bend.value = 0
      return
    }

    const nextBend = computeBendPx(curP, endsP, axisSize)
    bend.value = Math.abs(nextBend) < 0.05 ? 0 : nextBend
    scheduleFrame()
  }

  function endDrag(): boolean {
    const t = nowMs()
    const isFlick =
      !reducedMotion.value &&
      hasDragged &&
      t - lastMoveTime <= FLICK_RECENCY_MS &&
      Math.abs(moveVelocity) > FLICK_VELOCITY_THRESHOLD

    const flickDirection = moveVelocity > 0 ? 1 : -1
    hasDragged = false
    moveVelocity = 0

    if (isFlick) {
      glideTo(flickDirection > 0 ? 100 : 0, true)
      return true
    }

    if (
      !reducedMotion.value &&
      (Math.abs(curP - endsP) >= SETTLE_EPSILON || Math.abs(endsV) >= VELOCITY_SETTLE_EPSILON)
    ) {
      scheduleFrame()
    }

    return false
  }

  if (getCurrentScope()) {
    watch(reducedMotion, (reduced) => {
      if (!reduced) return
      const finalPercent = (glideTargetP ?? curP) * 100
      const shouldEmit = glideTargetP !== null && glideEmits
      snapTo(finalPercent)
      if (shouldEmit) options.onFlickStep?.(finalPercent)
    })
    onScopeDispose(stop)
  }

  return {
    visualPosition,
    bend,
    startDrag,
    moveDrag,
    endDrag,
    glideTo,
    snapTo,
    stop,
  }
}
