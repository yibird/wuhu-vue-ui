import { onScopeDispose, ref, shallowRef } from 'vue'
import type { Ref, ShallowRef } from 'vue'

export interface DockSpringOptions {
  /** Spring mass (matches Aceternity Floating Dock's 0.1). */
  mass?: number
  /** Spring stiffness (matches Aceternity Floating Dock's 150). */
  stiffness?: number
  /** Spring damping (matches Aceternity Floating Dock's 12). */
  damping?: number
  /** Computes desired scale per item while the pointer is active. */
  computeTargets: () => number[]
  /** Returns whether the pointer is currently driving target scales. */
  isPointerActive: () => boolean
  /** Returns whether reduced motion is preferred (snaps immediately). */
  reducedMotion: () => boolean
}

export interface DockSpringReturn {
  scales: ShallowRef<number[]>
  isAnimating: Ref<boolean>
  resize: (count: number) => void
  wake: () => void
  reset: (immediate?: boolean) => void
  stop: () => void
}

const DEFAULT_MASS = 0.1
const DEFAULT_STIFFNESS = 150
const DEFAULT_DAMPING = 12
const MAX_FRAME_DT = 1 / 30
const MAX_SUBSTEP_DT = 0.004
const POSITION_EPSILON = 0.0008
const VELOCITY_EPSILON = 0.008

function roundScale(value: number): number {
  return Math.round(value * 10000) / 10000
}

/**
 * Per-item damped spring integrator for Dock magnification.
 *
 * Uses sub-stepped semi-implicit Euler integration so stiff low-mass springs
 * (`mass: 0.1, stiffness: 150, damping: 12`) remain unconditionally stable at
 * any refresh rate and stop automatically once every item settles.
 */
export function useDockSpring(options: DockSpringOptions): DockSpringReturn {
  const mass = options.mass ?? DEFAULT_MASS
  const stiffness = options.stiffness ?? DEFAULT_STIFFNESS
  const damping = options.damping ?? DEFAULT_DAMPING

  const scales = shallowRef<number[]>([])
  const isAnimating = ref(false)

  let positions: number[] = []
  let velocities: number[] = []
  let targets: number[] = []
  let rafId: number | null = null
  let lastTime: number | null = null

  function publish() {
    const next = positions.map(roundScale)
    if (
      next.length !== scales.value.length ||
      next.some((value, index) => value !== scales.value[index])
    ) {
      scales.value = next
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

  function resize(count: number) {
    stop()
    positions = Array.from({ length: count }, () => 1)
    velocities = Array.from({ length: count }, () => 0)
    targets = Array.from({ length: count }, () => 1)
    publish()
  }

  function snapTo(nextTargets: number[]) {
    stop()
    const count = nextTargets.length
    positions = nextTargets.slice()
    velocities = Array.from({ length: count }, () => 0)
    targets = nextTargets.slice()
    publish()
  }

  function step(now: number) {
    rafId = null

    const dt =
      lastTime === null ? 1 / 60 : Math.min(Math.max((now - lastTime) / 1000, 0.001), MAX_FRAME_DT)
    lastTime = now

    if (options.isPointerActive()) {
      const nextTargets = options.computeTargets()
      if (nextTargets.length === targets.length) {
        targets = nextTargets
      }
    }

    const subSteps = Math.max(1, Math.ceil(dt / MAX_SUBSTEP_DT))
    const subDt = dt / subSteps
    let moving = false

    for (let index = 0; index < positions.length; index += 1) {
      const target = targets[index] ?? 1
      let pos = positions[index] ?? 1
      let vel = velocities[index] ?? 0

      for (let sub = 0; sub < subSteps; sub += 1) {
        const force = (target - pos) * stiffness - vel * damping
        vel += (force / mass) * subDt
        pos += vel * subDt
      }

      if (Math.abs(target - pos) < POSITION_EPSILON && Math.abs(vel) < VELOCITY_EPSILON) {
        positions[index] = target
        velocities[index] = 0
      } else {
        positions[index] = Math.max(0.5, pos)
        velocities[index] = vel
        moving = true
      }
    }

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

  function wake() {
    if (options.reducedMotion() || typeof requestAnimationFrame === 'undefined') {
      snapTo(options.computeTargets())
      return
    }
    startLoop()
  }

  function reset(immediate = false) {
    const rest = Array.from({ length: positions.length }, () => 1)
    if (immediate || options.reducedMotion() || typeof requestAnimationFrame === 'undefined') {
      snapTo(rest)
      return
    }
    targets = rest
    const needsMotion = positions.some(
      (pos, index) =>
        Math.abs(1 - pos) >= POSITION_EPSILON ||
        Math.abs(velocities[index] ?? 0) >= VELOCITY_EPSILON,
    )
    if (needsMotion) {
      startLoop()
    } else {
      snapTo(rest)
    }
  }

  onScopeDispose(stop)

  return {
    scales,
    isAnimating,
    resize,
    wake,
    reset,
    stop,
  }
}
