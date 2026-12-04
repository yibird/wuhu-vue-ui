export interface PolarPoint {
  x: number
  y: number
}

export interface SectorGeometry {
  index: number
  startAngle: number
  endAngle: number
  midAngle: number
  innerRadius: number
  outerRadius: number
  path: string
  contentCenter: PolarPoint
  badgePoint: PolarPoint
}

export interface SubRingLayout {
  sectors: SectorGeometry[]
  startAngle: number
  endAngle: number
  innerRadius: number
  outerRadius: number
}

export interface RadialHitResult {
  zone: 'hub' | 'primary' | 'sub' | 'outside'
  index: number
}

const TAU = Math.PI * 2
const DEG_TO_RAD = Math.PI / 180

export function degToRad(deg: number): number {
  return deg * DEG_TO_RAD
}

export function normalizeAngle(rad: number): number {
  let value = rad % TAU
  if (value < 0) value += TAU
  return value
}

function polar(cx: number, cy: number, radius: number, angle: number): PolarPoint {
  return {
    x: cx + radius * Math.cos(angle),
    y: cy + radius * Math.sin(angle),
  }
}

function fmt(value: number): string {
  return Number(value.toFixed(2)).toString()
}

export function computeSectorCenter(
  cx: number,
  cy: number,
  innerRadius: number,
  outerRadius: number,
  midAngle: number,
): PolarPoint {
  return polar(cx, cy, (innerRadius + outerRadius) / 2, midAngle)
}

/**
 * Generates an SVG path for a rounded annular sector (ring wedge) with
 * uniform linear gap between adjacent wedges and rounded corners on all four
 * vertices.
 */
export function buildRoundedSectorPath(
  cx: number,
  cy: number,
  innerRadius: number,
  outerRadius: number,
  startAngle: number,
  endAngle: number,
  gap = 4,
  cornerRadius = 10,
): string {
  const span = Math.max(0.02, endAngle - startAngle)
  const thickness = Math.max(2, outerRadius - innerRadius)

  // Parallel straight gap of width `gap` along both radial edges.
  const halfGap = Math.max(0, gap / 2)
  const innerGapAngle = Math.min(
    span * 0.35,
    Math.asin(Math.min(0.45, halfGap / Math.max(1, innerRadius))),
  )
  const outerGapAngle = Math.min(
    span * 0.35,
    Math.asin(Math.min(0.45, halfGap / Math.max(1, outerRadius))),
  )

  const a1Out = startAngle + outerGapAngle
  const a2Out = endAngle - outerGapAngle
  const a1In = startAngle + innerGapAngle
  const a2In = endAngle - innerGapAngle

  const outSpan = Math.max(0.01, a2Out - a1Out)
  const inSpan = Math.max(0.01, a2In - a1In)

  const maxCorner = Math.min(cornerRadius, thickness * 0.42)
  const rOutCorner = Math.min(maxCorner, outSpan * outerRadius * 0.42)
  const rInCorner = Math.min(maxCorner, inSpan * innerRadius * 0.42)

  const outCornerAngle = rOutCorner / Math.max(1, outerRadius)
  const inCornerAngle = rInCorner / Math.max(1, innerRadius)

  // Outer arc endpoints (inset by corner radius)
  const pOutStart = polar(cx, cy, outerRadius, a1Out + outCornerAngle)
  const pOutEnd = polar(cx, cy, outerRadius, a2Out - outCornerAngle)

  // Corner control points (un-rounded intersections)
  const cOutEnd = polar(cx, cy, outerRadius, a2Out)
  const cInEnd = polar(cx, cy, innerRadius, a2In)
  const cInStart = polar(cx, cy, innerRadius, a1In)
  const cOutStart = polar(cx, cy, outerRadius, a1Out)

  // Radial edge endpoints (inset radially by corner radius)
  const pRightTop = polar(cx, cy, outerRadius - rOutCorner, a2Out)
  const pRightBot = polar(cx, cy, innerRadius + rInCorner, a2In)
  const pInEnd = polar(cx, cy, innerRadius, a2In - inCornerAngle)
  const pInStart = polar(cx, cy, innerRadius, a1In + inCornerAngle)
  const pLeftBot = polar(cx, cy, innerRadius + rInCorner, a1In)
  const pLeftTop = polar(cx, cy, outerRadius - rOutCorner, a1Out)

  const largeArcOut = outSpan - 2 * outCornerAngle > Math.PI ? 1 : 0
  const largeArcIn = inSpan - 2 * inCornerAngle > Math.PI ? 1 : 0

  return [
    `M ${fmt(pOutStart.x)} ${fmt(pOutStart.y)}`,
    `A ${fmt(outerRadius)} ${fmt(outerRadius)} 0 ${largeArcOut} 1 ${fmt(pOutEnd.x)} ${fmt(pOutEnd.y)}`,
    `Q ${fmt(cOutEnd.x)} ${fmt(cOutEnd.y)} ${fmt(pRightTop.x)} ${fmt(pRightTop.y)}`,
    `L ${fmt(pRightBot.x)} ${fmt(pRightBot.y)}`,
    `Q ${fmt(cInEnd.x)} ${fmt(cInEnd.y)} ${fmt(pInEnd.x)} ${fmt(pInEnd.y)}`,
    `A ${fmt(innerRadius)} ${fmt(innerRadius)} 0 ${largeArcIn} 0 ${fmt(pInStart.x)} ${fmt(pInStart.y)}`,
    `Q ${fmt(cInStart.x)} ${fmt(cInStart.y)} ${fmt(pLeftBot.x)} ${fmt(pLeftBot.y)}`,
    `L ${fmt(pLeftTop.x)} ${fmt(pLeftTop.y)}`,
    `Q ${fmt(cOutStart.x)} ${fmt(cOutStart.y)} ${fmt(pOutStart.x)} ${fmt(pOutStart.y)}`,
    'Z',
  ].join(' ')
}

/**
 * Generates a slim glowing indicator arc along the center hub rim pointing
 * directly toward the currently active primary sector.
 */
export function buildArcIndicatorPath(
  cx: number,
  cy: number,
  radius: number,
  startAngle: number,
  endAngle: number,
): string {
  const span = Math.max(0.05, endAngle - startAngle)
  const pad = Math.min(span * 0.22, 0.24)
  const a1 = startAngle + pad
  const a2 = endAngle - pad
  const p1 = polar(cx, cy, radius, a1)
  const p2 = polar(cx, cy, radius, a2)
  const largeArc = a2 - a1 > Math.PI ? 1 : 0
  return `M ${fmt(p1.x)} ${fmt(p1.y)} A ${fmt(radius)} ${fmt(radius)} 0 ${largeArc} 1 ${fmt(p2.x)} ${fmt(p2.y)}`
}

/** Computes sector geometries for the primary ring. */
export function buildPrimaryRingLayout(
  count: number,
  cx: number,
  cy: number,
  innerRadius: number,
  outerRadius: number,
  startAngleDeg: number,
  gap: number,
  cornerRadius: number,
): SectorGeometry[] {
  if (count <= 0) return []

  const step = TAU / count
  // Center item 0 at `startAngleDeg` (default -90deg = 12 o'clock top).
  const firstStart = degToRad(startAngleDeg) - step / 2
  const sectors: SectorGeometry[] = []

  for (let index = 0; index < count; index += 1) {
    const startAngle = firstStart + index * step
    const endAngle = startAngle + step
    const midAngle = startAngle + step / 2
    const badgeRadius = outerRadius - 15
    const badgeAngle = endAngle - Math.min(step * 0.22, 0.22)

    sectors.push({
      index,
      startAngle,
      endAngle,
      midAngle,
      innerRadius,
      outerRadius,
      path: buildRoundedSectorPath(
        cx,
        cy,
        innerRadius,
        outerRadius,
        startAngle,
        endAngle,
        gap,
        cornerRadius,
      ),
      contentCenter: computeSectorCenter(cx, cy, innerRadius, outerRadius, midAngle),
      badgePoint: polar(cx, cy, badgeRadius, badgeAngle),
    })
  }

  return sectors
}

/**
 * Computes sector geometries for an outer secondary sub-ring fanned
 * symmetrically around the active parent sector's midpoint angle.
 */
export function buildSubRingLayout(
  count: number,
  parentMidAngle: number,
  cx: number,
  cy: number,
  innerRadius: number,
  outerRadius: number,
  gap: number,
  cornerRadius: number,
): SubRingLayout {
  if (count <= 0) {
    return {
      sectors: [],
      startAngle: parentMidAngle,
      endAngle: parentMidAngle,
      innerRadius,
      outerRadius,
    }
  }

  // Target ~21deg per item for compact swatch-like wedges, bounded to a full circle.
  const preferredStep = count <= 4 ? degToRad(32) : count <= 8 ? degToRad(24) : degToRad(19)
  const maxStep = (TAU - degToRad(8)) / count
  const step = Math.min(preferredStep, maxStep)
  const totalSpan = step * count
  const startAngle = parentMidAngle - totalSpan / 2
  const endAngle = startAngle + totalSpan
  const subCorner = Math.min(cornerRadius, 8)

  const sectors: SectorGeometry[] = []
  for (let index = 0; index < count; index += 1) {
    const a1 = startAngle + index * step
    const a2 = a1 + step
    const mid = a1 + step / 2
    sectors.push({
      index,
      startAngle: a1,
      endAngle: a2,
      midAngle: mid,
      innerRadius,
      outerRadius,
      path: buildRoundedSectorPath(cx, cy, innerRadius, outerRadius, a1, a2, gap, subCorner),
      contentCenter: computeSectorCenter(cx, cy, innerRadius, outerRadius, mid),
      badgePoint: computeSectorCenter(cx, cy, innerRadius, outerRadius, mid),
    })
  }

  return {
    sectors,
    startAngle,
    endAngle,
    innerRadius,
    outerRadius,
  }
}

function angleInRange(angle: number, start: number, end: number): number {
  const span = end - start
  const delta = normalizeAngle(angle - start)
  return delta <= span ? delta : -1
}

/**
 * Polar hit-test from wheel center `(dx, dy)`. Supports classic pie-menu
 * ray projection so pointer gestures remain accurate even beyond the outer rim.
 */
export function hitTestRadialPoint(
  dx: number,
  dy: number,
  hubRadius: number,
  primarySectors: SectorGeometry[],
  subRing: SubRingLayout | null,
): RadialHitResult {
  const distance = Math.hypot(dx, dy)
  if (distance < hubRadius) {
    return { zone: 'hub', index: -1 }
  }

  const angle = Math.atan2(dy, dx)

  if (subRing && subRing.sectors.length > 0 && distance >= subRing.innerRadius - 2) {
    const subOffset = angleInRange(angle, subRing.startAngle, subRing.endAngle)
    if (subOffset >= 0) {
      const step = (subRing.endAngle - subRing.startAngle) / subRing.sectors.length
      const subIndex = Math.min(subRing.sectors.length - 1, Math.floor(subOffset / step))
      return { zone: 'sub', index: subIndex }
    }
  }

  if (primarySectors.length === 0) {
    return { zone: 'outside', index: -1 }
  }

  const first = primarySectors[0]!
  const offset = normalizeAngle(angle - first.startAngle)
  const step = TAU / primarySectors.length
  const primaryIndex = Math.min(primarySectors.length - 1, Math.floor(offset / step))
  return { zone: 'primary', index: primaryIndex }
}
