import { describe, expect, it } from 'vite-plus/test'
import {
  buildArcIndicatorPath,
  buildPrimaryRingLayout,
  buildRoundedSectorPath,
  buildSubRingLayout,
  degToRad,
  hitTestRadialPoint,
} from '../geometry'

describe('radial-menu geometry', () => {
  it('generates a closed rounded SVG sector path with arc and quadratic corner commands', () => {
    const path = buildRoundedSectorPath(200, 200, 60, 140, degToRad(-120), degToRad(-60), 4, 10)
    expect(path.startsWith('M ')).toBe(true)
    expect(path.endsWith('Z')).toBe(true)
    expect(path).toContain('A 140 140')
    expect(path).toContain('A 60 60')
    expect((path.match(/Q /g) ?? []).length).toBe(4)
  })

  it('centers primary sector 0 at startAngleDeg (-90 = top)', () => {
    const sectors = buildPrimaryRingLayout(6, 200, 200, 60, 140, -90, 4, 10)
    expect(sectors).toHaveLength(6)
    // Sector 0 should be centered straight up (x ≈ 200, y ≈ 100)
    expect(sectors[0]!.contentCenter.x).toBeCloseTo(200, 1)
    expect(sectors[0]!.contentCenter.y).toBeCloseTo(100, 1)
    // Sector 3 should be centered straight down (x ≈ 200, y ≈ 300)
    expect(sectors[3]!.contentCenter.x).toBeCloseTo(200, 1)
    expect(sectors[3]!.contentCenter.y).toBeCloseTo(300, 1)
  })

  it('fans sub-ring sectors symmetrically around the parent sector midpoint', () => {
    const parentMid = degToRad(90)
    const sub = buildSubRingLayout(12, parentMid, 200, 200, 148, 202, 4, 10)
    expect(sub.sectors).toHaveLength(12)
    const centerAngle = (sub.startAngle + sub.endAngle) / 2
    expect(centerAngle).toBeCloseTo(parentMid, 5)
    expect(sub.endAngle - sub.startAngle).toBeLessThan(Math.PI * 2)
  })

  it('generates a valid hub rim indicator arc', () => {
    const arc = buildArcIndicatorPath(200, 200, 56, degToRad(60), degToRad(120))
    expect(arc.startsWith('M ')).toBe(true)
    expect(arc).toContain('A 56 56')
  })

  it('hit-tests hub, primary sectors, outer sub-ring sectors, and ray projection accurately', () => {
    const primary = buildPrimaryRingLayout(6, 0, 0, 60, 140, -90, 4, 10)
    const sub = buildSubRingLayout(4, primary[3]!.midAngle, 0, 0, 148, 202, 4, 10)

    // Inside hub
    expect(hitTestRadialPoint(0, 0, 52, primary, sub)).toEqual({ zone: 'hub', index: -1 })
    expect(hitTestRadialPoint(10, -10, 52, primary, sub)).toEqual({ zone: 'hub', index: -1 })

    // Straight up -> primary sector 0
    expect(hitTestRadialPoint(0, -100, 52, primary, sub)).toEqual({ zone: 'primary', index: 0 })

    // Straight down inside primary ring -> primary sector 3
    expect(hitTestRadialPoint(0, 100, 52, primary, sub)).toEqual({ zone: 'primary', index: 3 })

    // Straight down inside sub-ring -> sub sector
    const subHit = hitTestRadialPoint(0, 175, 52, primary, sub)
    expect(subHit.zone).toBe('sub')
    expect(subHit.index).toBeGreaterThanOrEqual(0)
    expect(subHit.index).toBeLessThan(4)

    // Beyond primary rim away from sub-ring -> ray projects to primary sector 0
    expect(hitTestRadialPoint(0, -260, 52, primary, sub)).toEqual({ zone: 'primary', index: 0 })
  })
})
