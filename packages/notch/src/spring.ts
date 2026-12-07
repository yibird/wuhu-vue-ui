export interface SpringConfig {
  stiffness: number
  damping: number
  mass?: number
}

export interface SpringSample {
  value: number
  velocity: number
}

/**
 * Closed-form damped harmonic oscillator solving `m*u'' + c*u' + k*u = 0`
 * from initial displacement `u0` and velocity `v0` (units/s) toward `0`.
 */
export function createSpringEvaluator(
  u0: number,
  v0: number,
  config: SpringConfig,
): (tSeconds: number) => SpringSample {
  if (u0 === 0 && v0 === 0) {
    return () => ({ value: 0, velocity: 0 })
  }

  const k = config.stiffness
  const c = config.damping
  const m = config.mass ?? 1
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
      return {
        value: env * (u0 * cos + b * sin),
        velocity: env * ((b * wd - decay * u0) * cos - (u0 * wd + decay * b) * sin),
      }
    }
  }

  if (zeta <= 1.0001) {
    const b = v0 + w0 * u0
    return (t: number) => {
      if (t <= 0) return { value: u0, velocity: v0 }
      const env = Math.exp(-w0 * t)
      return {
        value: env * (u0 + b * t),
        velocity: env * (v0 - w0 * b * t),
      }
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
