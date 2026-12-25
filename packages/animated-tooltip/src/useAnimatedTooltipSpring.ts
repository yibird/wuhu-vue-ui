import { getCurrentScope, onScopeDispose, ref, shallowRef, watch } from 'vue'
import type { Ref, ShallowRef } from 'vue'

export interface AnimatedTooltipSpringState {
  translateX: number
  translateY: number
  rotate: number
  scale: number
}

export interface AnimatedTooltipSpringOptions {
  /** Maximum horizontal offset in pixels at avatar edges. */
  maxTranslateX: () => number
  /** Maximum rotation angle in degrees at avatar edges. */
  maxRotate: () => number
  /** Returns whether reduced motion is preferred. */
  reducedMotion: () => boolean
}

export interface AnimatedTooltipSpringReturn {
  state: ShallowRef<AnimatedTooltipSpringState>
  isAnimating: Ref<boolean>
  enter: (normalizedX?: number, enterOffsetY?: number) => void
  track: (normalizedX: number) => void
  recenter: () => void
  stop: () => void
}

interface SpringChannel {
  value: number
  velocity: number
  target: number
  stiffness: number
  damping: number
  epsilon: number
  velocityEpsilon: number
}

const MAX_FRAME_DT = 1 / 30
const MAX_SUBSTEP_DT = 0.004
const INITIAL_SCALE = 0.6

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

function round(value: number, factor: number): number {
  return Math.round(value * factor) / factor
}

/**
 * Spring physics driver matching Aceternity UI's Animated Tooltip:
 * - Bouncy pop-in (`scale` + `translateY`) with `stiffness: 260, damping: 14`
 * - Elastic cursor-tracking tilt (`rotate`, `stiffness: 200, damping: 11`)
 * - Smooth cursor-tracking sway (`translateX`, `stiffness: 140, damping: 14`)
 */
export function useAnimatedTooltipSpring(
  options: AnimatedTooltipSpringOptions,
): AnimatedTooltipSpringReturn {
  const translateX: SpringChannel = {
    value: 0,
    velocity: 0,
    target: 0,
    stiffness: 140,
    damping: 14,
    epsilon: 0.04,
    velocityEpsilon: 0.2,
  }
  const translateY: SpringChannel = {
    value: 0,
    velocity: 0,
    target: 0,
    stiffness: 260,
    damping: 12.5,
    epsilon: 0.04,
    velocityEpsilon: 0.2,
  }
  const rotate: SpringChannel = {
    value: 0,
    velocity: 0,
    target: 0,
    stiffness: 200,
    damping: 11,
    epsilon: 0.04,
    velocityEpsilon: 0.2,
  }
  const scale: SpringChannel = {
    value: 1,
    velocity: 0,
    target: 1,
    stiffness: 260,
    damping: 12.5,
    epsilon: 0.001,
    velocityEpsilon: 0.01,
  }

  const channels = [translateX, translateY, rotate, scale]

  const state = shallowRef<AnimatedTooltipSpringState>({
    translateX: 0,
    translateY: 0,
    rotate: 0,
    scale: 1,
  })
  const isAnimating = ref(false)

  let rafId: number | null = null
  let lastTime: number | null = null

  function publish() {
    const next: AnimatedTooltipSpringState = {
      translateX: round(translateX.value, 100),
      translateY: round(translateY.value, 100),
      rotate: round(rotate.value, 100),
      scale: round(scale.value, 10000),
    }

    if (
      next.translateX !== state.value.translateX ||
      next.translateY !== state.value.translateY ||
      next.rotate !== state.value.rotate ||
      next.scale !== state.value.scale
    ) {
      state.value = next
    }
  }

  function stop() {
    if (rafId !== null && typeof cancelAnimationFrame !== 'undefined') {
      cancelAnimationFrame(rafId)
    }
    rafId = null
    lastTime = null
    isAnimating.value = false
  }

  function snapToRest() {
    stop()
    translateX.value = 0
    translateX.velocity = 0
    translateX.target = 0
    translateY.value = 0
    translateY.velocity = 0
    translateY.target = 0
    rotate.value = 0
    rotate.velocity = 0
    rotate.target = 0
    scale.value = 1
    scale.velocity = 0
    scale.target = 1
    publish()
  }

  function step(now: number) {
    rafId = null
    if (options.reducedMotion()) {
      snapToRest()
      return
    }

    const dt =
      lastTime === null ? 1 / 60 : Math.min(Math.max((now - lastTime) / 1000, 0.001), MAX_FRAME_DT)
    lastTime = now

    const subSteps = Math.max(1, Math.ceil(dt / MAX_SUBSTEP_DT))
    const subDt = dt / subSteps
    let moving = false

    for (const channel of channels) {
      let value = channel.value
      let velocity = channel.velocity
      const { target, stiffness, damping, epsilon, velocityEpsilon } = channel

      for (let sub = 0; sub < subSteps; sub += 1) {
        const acceleration = (target - value) * stiffness - velocity * damping
        velocity += acceleration * subDt
        value += velocity * subDt
      }

      if (Math.abs(target - value) < epsilon && Math.abs(velocity) < velocityEpsilon) {
        channel.value = target
        channel.velocity = 0
      } else {
        channel.value = value
        channel.velocity = velocity
        moving = true
      }
    }

    if (scale.value < 0.2) scale.value = 0.2
    publish()

    if (moving) {
      isAnimating.value = true
      rafId = requestAnimationFrame(step)
    } else {
      lastTime = null
      isAnimating.value = false
    }
  }

  function startLoop() {
    if (rafId !== null) return
    isAnimating.value = true
    rafId = requestAnimationFrame(step)
  }

  function enter(normalizedX = 0, enterOffsetY = 16) {
    if (options.reducedMotion() || typeof requestAnimationFrame === 'undefined') {
      snapToRest()
      return
    }

    const clamped = clamp(normalizedX, -1, 1)
    translateX.value = 0
    translateX.velocity = 0
    translateX.target = clamped * options.maxTranslateX()

    rotate.value = 0
    rotate.velocity = 0
    rotate.target = clamped * options.maxRotate()

    translateY.value = enterOffsetY
    translateY.velocity = 0
    translateY.target = 0

    scale.value = INITIAL_SCALE
    scale.velocity = 0
    scale.target = 1

    lastTime = null
    publish()
    startLoop()
  }

  function track(normalizedX: number) {
    if (options.reducedMotion() || typeof requestAnimationFrame === 'undefined') {
      return
    }

    const clamped = clamp(normalizedX, -1, 1)
    translateX.target = clamped * options.maxTranslateX()
    rotate.target = clamped * options.maxRotate()
    startLoop()
  }

  function recenter() {
    if (options.reducedMotion() || typeof requestAnimationFrame === 'undefined') {
      snapToRest()
      return
    }

    translateX.target = 0
    rotate.target = 0
    startLoop()
  }

  watch(options.reducedMotion, (reduced) => {
    if (reduced && isAnimating.value) {
      snapToRest()
    }
  })

  if (getCurrentScope()) {
    onScopeDispose(stop)
  }

  return {
    state,
    isAnimating,
    enter,
    track,
    recenter,
    stop,
  }
}
