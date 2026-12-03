import type { MotionGroupSpring, MotionGroupSpringConfig, MotionGroupSpringPreset } from './types'

export interface ResolvedSpringConfig {
  stiffness: number
  damping: number
  mass: number
}

export interface SpringAxisSample {
  value: number
  velocity: number
}

export interface Spring2DSample {
  x: number
  y: number
  vx: number
  vy: number
}

export interface SpringTrajectory2D {
  durationMs: number
  points: { x: number; y: number }[]
  evaluate: (elapsedSeconds: number) => Spring2DSample
}

export interface SpringLinearEasing {
  easing: string
  durationMs: number
}

export const MOTION_GROUP_SPRING_PRESETS: Record<MotionGroupSpringPreset, ResolvedSpringConfig> = {
  default: { stiffness: 360, damping: 30, mass: 1 },
  gentle: { stiffness: 220, damping: 26, mass: 1 },
  snappy: { stiffness: 520, damping: 34, mass: 1 },
  bouncy: { stiffness: 420, damping: 20, mass: 1 },
}

const STEP_MS = 12
const MAX_DURATION_MS = 2400
const REST_DISTANCE_PX = 0.35
const REST_VELOCITY_PX = 4

function clampMin(value: number | undefined, fallback: number, min: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback
  return Math.max(min, value)
}

/**
 * Resolves `spring` + optional `moveDuration` into concrete physical spring
 * parameters, or `null` when spring physics are explicitly disabled (`false`).
 */
export function resolveSpringConfig(
  spring: MotionGroupSpring | undefined,
  moveDuration?: number,
): ResolvedSpringConfig | null {
  if (spring === false) return null

  if (spring === undefined && typeof moveDuration === 'number' && Number.isFinite(moveDuration)) {
    if (moveDuration <= 0) return null
    const seconds = Math.max(0.08, moveDuration / 1000)
    const dampingRatio = 0.85
    const omega = 6.2 / seconds
    return {
      stiffness: omega * omega,
      damping: 2 * dampingRatio * omega,
      mass: 1,
    }
  }

  if (spring === undefined || spring === true) {
    return MOTION_GROUP_SPRING_PRESETS.default
  }

  if (typeof spring === 'string') {
    return MOTION_GROUP_SPRING_PRESETS[spring] ?? MOTION_GROUP_SPRING_PRESETS.default
  }

  const base = MOTION_GROUP_SPRING_PRESETS.default
  return {
    stiffness: clampMin(spring.stiffness, base.stiffness, 1),
    damping: clampMin(spring.damping, base.damping, 0.5),
    mass: clampMin(spring.mass, base.mass, 0.1),
  }
}

/**
 * Closed-form damped harmonic oscillator solving `m*u'' + c*u' + k*u = 0`
 * toward target `0` from initial displacement `u0` and velocity `v0` (units/s).
 */
export function createSpringAxis(
  u0: number,
  v0: number,
  config: ResolvedSpringConfig,
): (tSeconds: number) => SpringAxisSample {
  if (u0 === 0 && v0 === 0) {
    return () => ({ value: 0, velocity: 0 })
  }

  const { stiffness: k, damping: c, mass: m } = config
  const w0 = Math.sqrt(k / m)
  const zeta = c / (2 * Math.sqrt(k * m))

  if (zeta < 0.9999) {
    const wd = w0 * Math.sqrt(1 - zeta * zeta)
    const decay = zeta * w0
    const b = (v0 + decay * u0) / wd
    return (t: number) => {
      if (t <= 0) return { value: u0, velocity: v0 }
      const env = Math.exp(-decay * t)
      const cos = Math.cos(wd * t)
      const sin = Math.sin(wd * t)
      const value = env * (u0 * cos + b * sin)
      const velocity = env * ((b * wd - decay * u0) * cos - (u0 * wd + decay * b) * sin)
      return { value, velocity }
    }
  }

  if (zeta <= 1.0001) {
    const b = v0 + w0 * u0
    return (t: number) => {
      if (t <= 0) return { value: u0, velocity: v0 }
      const env = Math.exp(-w0 * t)
      const value = env * (u0 + b * t)
      const velocity = env * (v0 - w0 * b * t)
      return { value, velocity }
    }
  }

  const gamma = w0 * Math.sqrt(zeta * zeta - 1)
  const r1 = -zeta * w0 + gamma
  const r2 = -zeta * w0 - gamma
  const c1 = (v0 - r2 * u0) / (r1 - r2)
  const c2 = u0 - c1
  return (t: number) => {
    if (t <= 0) return { value: u0, velocity: v0 }
    const e1 = Math.exp(r1 * t)
    const e2 = Math.exp(r2 * t)
    return {
      value: c1 * e1 + c2 * e2,
      velocity: c1 * r1 * e1 + c2 * r2 * e2,
    }
  }
}

/**
 * Samples a 2D velocity-preserving spring trajectory from `(dx, dy)` with
 * initial velocity `(vx, vy)` to `(0, 0)`, returning both compositor-ready
 * keyframes and an analytical evaluator for mid-flight interruption.
 */
export function sampleSpring2D(
  dx: number,
  dy: number,
  vx: number,
  vy: number,
  config: ResolvedSpringConfig,
): SpringTrajectory2D {
  const xAxis = createSpringAxis(dx, vx, config)
  const yAxis = createSpringAxis(dy, vy, config)

  const evaluate = (elapsedSeconds: number): Spring2DSample => {
    const sx = xAxis(elapsedSeconds)
    const sy = yAxis(elapsedSeconds)
    return { x: sx.value, y: sy.value, vx: sx.velocity, vy: sy.velocity }
  }

  const points: { x: number; y: number }[] = [{ x: dx, y: dy }]
  let settledFrames = 0
  let durationMs = STEP_MS

  for (let ms = STEP_MS; ms <= MAX_DURATION_MS; ms += STEP_MS) {
    const sample = evaluate(ms / 1000)
    durationMs = ms

    const atRest =
      Math.abs(sample.x) < REST_DISTANCE_PX &&
      Math.abs(sample.y) < REST_DISTANCE_PX &&
      Math.abs(sample.vx) < REST_VELOCITY_PX &&
      Math.abs(sample.vy) < REST_VELOCITY_PX

    if (atRest) {
      settledFrames += 1
      if (settledFrames >= 2) break
    } else {
      settledFrames = 0
    }

    points.push({
      x: Math.round(sample.x * 100) / 100,
      y: Math.round(sample.y * 100) / 100,
    })
  }

  points.push({ x: 0, y: 0 })

  return { durationMs, points, evaluate }
}

const linearEasingCache = new Map<string, SpringLinearEasing>()

/**
 * Generates a compact CSS `linear(...)` timing function and natural settling
 * duration for a unit spring (`0 -> 1`). Results are memoized by config.
 */
export function buildSpringLinearEasing(config: ResolvedSpringConfig): SpringLinearEasing {
  const key = `${config.stiffness.toFixed(1)}:${config.damping.toFixed(2)}:${config.mass.toFixed(2)}`
  const cached = linearEasingCache.get(key)
  if (cached) return cached

  const axis = createSpringAxis(-1, 0, config)
  let durationMs = 200
  let settledFrames = 0

  for (let ms = STEP_MS; ms <= MAX_DURATION_MS; ms += STEP_MS) {
    const sample = axis(ms / 1000)
    durationMs = ms
    if (Math.abs(sample.value) < 0.002 && Math.abs(sample.velocity) < 0.02) {
      settledFrames += 1
      if (settledFrames >= 2) break
    } else {
      settledFrames = 0
    }
  }

  const stops = 32
  const values: string[] = ['0']
  for (let index = 1; index < stops; index += 1) {
    const t = (index / stops) * (durationMs / 1000)
    const progress = 1 + axis(t).value
    values.push(Number(progress.toFixed(3)).toString())
  }
  values.push('1')

  const result: SpringLinearEasing = {
    easing: `linear(${values.join(', ')})`,
    durationMs,
  }

  if (linearEasingCache.size > 32) linearEasingCache.clear()
  linearEasingCache.set(key, result)
  return result
}

export function isSpringConfig(
  spring: MotionGroupSpring | undefined,
): spring is MotionGroupSpringConfig {
  return typeof spring === 'object' && spring !== null
}
