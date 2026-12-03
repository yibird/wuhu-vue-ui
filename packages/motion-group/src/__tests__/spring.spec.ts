import { describe, expect, it } from 'vite-plus/test'
import {
  MOTION_GROUP_SPRING_PRESETS,
  buildSpringLinearEasing,
  createSpringAxis,
  resolveSpringConfig,
  sampleSpring2D,
} from '../spring'

describe('motion-group spring physics', () => {
  it('resolves presets, custom configs, moveDuration and false', () => {
    expect(resolveSpringConfig(false)).toBeNull()
    expect(resolveSpringConfig(undefined)).toEqual(MOTION_GROUP_SPRING_PRESETS.default)
    expect(resolveSpringConfig(true)).toEqual(MOTION_GROUP_SPRING_PRESETS.default)
    expect(resolveSpringConfig('bouncy')).toEqual(MOTION_GROUP_SPRING_PRESETS.bouncy)
    expect(resolveSpringConfig({ stiffness: 500, damping: 25 })).toEqual({
      stiffness: 500,
      damping: 25,
      mass: 1,
    })
    expect(resolveSpringConfig({ stiffness: 0, damping: -5, mass: 0 })).toEqual({
      stiffness: 1,
      damping: 0.5,
      mass: 0.1,
    })

    expect(resolveSpringConfig(undefined, 0)).toBeNull()
    const fast = resolveSpringConfig(undefined, 180)
    const slow = resolveSpringConfig(undefined, 720)
    expect(fast && slow && fast.stiffness > slow.stiffness).toBe(true)
  })

  it('handles underdamped, critically damped and overdamped oscillators', () => {
    const under = createSpringAxis(100, 0, { stiffness: 400, damping: 16, mass: 1 })
    expect(under(0)).toEqual({ value: 100, velocity: 0 })
    // Underdamped spring overshoots past zero before settling.
    const samples = Array.from({ length: 40 }, (_, i) => under((i + 1) * 0.02).value)
    expect(Math.min(...samples)).toBeLessThan(0)
    expect(Math.abs(under(2).value)).toBeLessThan(0.1)

    // Critically damped: c = 2 * sqrt(k * m) = 40 for k=400, m=1
    const critical = createSpringAxis(100, 0, { stiffness: 400, damping: 40, mass: 1 })
    const critSamples = Array.from({ length: 40 }, (_, i) => critical((i + 1) * 0.02).value)
    expect(Math.min(...critSamples)).toBeGreaterThanOrEqual(0)
    expect(Math.abs(critical(2).value)).toBeLessThan(0.1)

    // Overdamped: c > 2 * sqrt(k * m)
    const over = createSpringAxis(100, 0, { stiffness: 400, damping: 60, mass: 1 })
    const overSamples = Array.from({ length: 40 }, (_, i) => over((i + 1) * 0.02).value)
    expect(Math.min(...overSamples)).toBeGreaterThanOrEqual(0)
    expect(Math.abs(over(2).value)).toBeLessThan(0.1)
  })

  it('preserves momentum when reversing mid-flight with opposite velocity', () => {
    // Displaced +60px from target 0 while still moving away at +500px/s
    const axis = createSpringAxis(60, 500, MOTION_GROUP_SPRING_PRESETS.default)
    const early = axis(0.02)
    expect(early.value).toBeGreaterThan(60)
    expect(Math.abs(axis(1.5).value)).toBeLessThan(0.2)
  })

  it('samples a 2D trajectory ending exactly at (0, 0)', () => {
    const trajectory = sampleSpring2D(0, 120, 0, -240, MOTION_GROUP_SPRING_PRESETS.snappy)
    expect(trajectory.durationMs).toBeGreaterThan(100)
    expect(trajectory.points[0]).toEqual({ x: 0, y: 120 })
    expect(trajectory.points[trajectory.points.length - 1]).toEqual({ x: 0, y: 0 })
  })

  it('builds and caches a valid CSS linear() spring curve', () => {
    const first = buildSpringLinearEasing(MOTION_GROUP_SPRING_PRESETS.bouncy)
    const second = buildSpringLinearEasing(MOTION_GROUP_SPRING_PRESETS.bouncy)
    expect(second).toBe(first)
    expect(first.easing.startsWith('linear(0,')).toBe(true)
    expect(first.easing.endsWith(', 1)')).toBe(true)
    expect(first.durationMs).toBeGreaterThan(200)
  })
})
