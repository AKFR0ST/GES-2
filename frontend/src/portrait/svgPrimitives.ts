/**
 * Shared monochrome SVG primitive builders (personal portrait + collective canvas).
 */

export type SvgPrimitive =
  | {
      id: string
      type: 'rect'
      x: number
      y: number
      width: number
      height: number
      strokeWidth: number
      fill: 'none' | string
      opacity?: number
    }
  | {
      id: string
      type: 'line'
      x1: number
      y1: number
      x2: number
      y2: number
      strokeWidth: number
      opacity?: number
    }
  | {
      id: string
      type: 'circle'
      cx: number
      cy: number
      r: number
      strokeWidth: number
      fill: 'none' | string
      opacity?: number
    }
  | {
      id: string
      type: 'path'
      d: string
      strokeWidth: number
      fill: 'none' | string
      opacity?: number
    }

/** Mulberry32 — pure deterministic PRNG from a 32-bit seed. No Math.random(). */
export function createRng(seed: number): () => number {
  let t = seed >>> 0
  return () => {
    t += 0x6d2b79f5
    let r = Math.imul(t ^ (t >>> 15), 1 | t)
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r)
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296
  }
}

export function hashString(value: string): number {
  let h = 2166136261
  for (let i = 0; i < value.length; i++) {
    h ^= value.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

export function mixSeed(seed: number, salt: string): number {
  return (seed ^ hashString(salt)) >>> 0
}

export function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n))
}

export type PrimitiveLayout = {
  size: number
  margin: number
}

export type CompositionGuide = {
  dominantBiasX: number
  centerA: { x: number; y: number }
  centerB: { x: number; y: number }
  negativeSpace: { x: number; y: number; w: number; h: number }
}

function field(layout: PrimitiveLayout) {
  const { size, margin } = layout
  return { size, margin, max: size - margin, span: size - margin * 2 }
}

/** Pick a point biased toward a composition center, avoiding negative space when possible. */
export function composedPoint(
  rng: () => number,
  layout: PrimitiveLayout,
  guide: CompositionGuide | undefined,
  toward: 'a' | 'b' | 'dominant' | 'any' = 'any',
): { x: number; y: number } {
  const { margin, span } = field(layout)
  const pick = () => {
    if (!guide || toward === 'any') {
      return {
        x: margin + rng() * span,
        y: margin + rng() * span,
      }
    }
    const center =
      toward === 'b'
        ? guide.centerB
        : toward === 'dominant'
          ? { x: guide.dominantBiasX, y: 0.45 + (rng() - 0.5) * 0.25 }
          : guide.centerA
    const jitter = 0.18 + rng() * 0.22
    return {
      x: margin + clamp(center.x + (rng() - 0.5) * jitter, 0.05, 0.95) * span,
      y: margin + clamp(center.y + (rng() - 0.5) * jitter, 0.05, 0.95) * span,
    }
  }

  let point = pick()
  if (guide) {
    const ns = guide.negativeSpace
    const inNegative =
      point.x >= margin + ns.x * span &&
      point.x <= margin + (ns.x + ns.w) * span &&
      point.y >= margin + ns.y * span &&
      point.y <= margin + (ns.y + ns.h) * span
    if (inNegative && rng() > 0.2) {
      point = pick()
    }
  }
  return point
}

export function makeRect(
  id: string,
  rng: () => number,
  layout: PrimitiveLayout,
  strokeWidth: number,
  opacity = 1,
  opts?: { fillBias?: number; guide?: CompositionGuide; dominant?: boolean },
): SvgPrimitive {
  const { span } = field(layout)
  const fillBias = opts?.fillBias ?? 0.28
  const dominant = opts?.dominant ?? rng() > 0.55
  const w = dominant ? 48 + rng() * (span * 0.42) : 18 + rng() * (span * 0.22)
  const h = dominant ? 28 + rng() * (span * 0.32) : 12 + rng() * (span * 0.18)
  const origin = composedPoint(rng, layout, opts?.guide, dominant ? 'dominant' : 'b')
  return {
    id,
    type: 'rect',
    x: clamp(origin.x - w * 0.3, layout.margin, layout.size - layout.margin - w),
    y: clamp(origin.y - h * 0.3, layout.margin, layout.size - layout.margin - h),
    width: w,
    height: h,
    strokeWidth,
    fill: rng() < fillBias ? '#000000' : 'none',
    opacity,
  }
}

export function makeLine(
  id: string,
  rng: () => number,
  layout: PrimitiveLayout,
  strokeWidth: number,
  opacity = 1,
  opts?: { guide?: CompositionGuide; diagonal?: boolean },
): SvgPrimitive {
  const a = composedPoint(rng, layout, opts?.guide, rng() > 0.5 ? 'a' : 'dominant')
  let b = composedPoint(rng, layout, opts?.guide, 'b')
  if (opts?.diagonal !== false) {
    // Expressive diagonal bias for performances / purpose.
    const span = layout.size - layout.margin * 2
    const length = span * (0.35 + rng() * 0.45)
    const angle = (rng() > 0.5 ? 1 : -1) * (Math.PI / 5 + rng() * (Math.PI / 4))
    b = {
      x: clamp(a.x + Math.cos(angle) * length, layout.margin, layout.size - layout.margin),
      y: clamp(a.y + Math.sin(angle) * length, layout.margin, layout.size - layout.margin),
    }
  }
  return {
    id,
    type: 'line',
    x1: a.x,
    y1: a.y,
    x2: b.x,
    y2: b.y,
    strokeWidth,
    opacity,
  }
}

export function makeCircle(
  id: string,
  rng: () => number,
  layout: PrimitiveLayout,
  strokeWidth: number,
  opacity = 1,
  opts?: { fillBias?: number; guide?: CompositionGuide; small?: boolean },
): SvgPrimitive {
  const fillBias = opts?.fillBias ?? 0.35
  const r = opts?.small ? 3 + rng() * 8 : 6 + rng() * 22
  const c = composedPoint(rng, layout, opts?.guide, rng() > 0.6 ? 'b' : 'a')
  return {
    id,
    type: 'circle',
    cx: clamp(c.x, layout.margin + r, layout.size - layout.margin - r),
    cy: clamp(c.y, layout.margin + r, layout.size - layout.margin - r),
    r,
    strokeWidth,
    fill: rng() < fillBias ? '#000000' : 'none',
    opacity,
  }
}

export function makeGrid(
  id: string,
  rng: () => number,
  layout: PrimitiveLayout,
  strokeWidth: number,
  opacity = 1,
  opts?: { guide?: CompositionGuide },
): SvgPrimitive {
  const cols = 2 + Math.floor(rng() * 3)
  const rows = 2 + Math.floor(rng() * 3)
  const cell = 9 + rng() * 12
  const origin = composedPoint(rng, layout, opts?.guide, 'b')
  const originX = clamp(origin.x, layout.margin, layout.size - layout.margin - cols * cell)
  const originY = clamp(origin.y, layout.margin, layout.size - layout.margin - rows * cell)
  const parts: string[] = []
  for (let c = 0; c <= cols; c++) {
    const x = originX + c * cell
    parts.push(`M${x} ${originY} V${originY + rows * cell}`)
  }
  for (let r = 0; r <= rows; r++) {
    const y = originY + r * cell
    parts.push(`M${originX} ${y} H${originX + cols * cell}`)
  }
  return {
    id,
    type: 'path',
    d: parts.join(' '),
    strokeWidth,
    fill: 'none',
    opacity,
  }
}

/** Diagonal hatching / texture field (workshops, scans). */
export function makeHatch(
  id: string,
  rng: () => number,
  layout: PrimitiveLayout,
  strokeWidth: number,
  opacity = 1,
  opts?: { guide?: CompositionGuide },
): SvgPrimitive {
  const origin = composedPoint(rng, layout, opts?.guide, 'b')
  const w = 36 + rng() * 70
  const h = 28 + rng() * 55
  const x0 = clamp(origin.x - w * 0.2, layout.margin, layout.size - layout.margin - w)
  const y0 = clamp(origin.y - h * 0.2, layout.margin, layout.size - layout.margin - h)
  const step = 5 + rng() * 5
  const slant = rng() > 0.5 ? 1 : -1
  const parts: string[] = []
  for (let i = -h; i < w + h; i += step) {
    const x1 = x0 + i
    const y1 = y0
    const x2 = x0 + i + slant * h
    const y2 = y0 + h
    parts.push(`M${x1} ${y1} L${x2} ${y2}`)
  }
  // Clip visually by framing outline
  parts.push(`M${x0} ${y0} H${x0 + w} V${y0 + h} H${x0} Z`)
  return {
    id,
    type: 'path',
    d: parts.join(' '),
    strokeWidth: Math.max(0.6, strokeWidth * 0.75),
    fill: 'none',
    opacity,
  }
}

/** Repeated dots cluster (games). */
export function makeDots(
  id: string,
  rng: () => number,
  layout: PrimitiveLayout,
  strokeWidth: number,
  opacity = 1,
  opts?: { guide?: CompositionGuide },
): SvgPrimitive {
  const origin = composedPoint(rng, layout, opts?.guide, rng() > 0.5 ? 'a' : 'b')
  const count = 4 + Math.floor(rng() * 5)
  const spread = 18 + rng() * 36
  const parts: string[] = []
  for (let i = 0; i < count; i++) {
    const cx = clamp(origin.x + (rng() - 0.5) * spread, layout.margin + 2, layout.size - layout.margin - 2)
    const cy = clamp(origin.y + (rng() - 0.5) * spread, layout.margin + 2, layout.size - layout.margin - 2)
    const r = 1.6 + rng() * 3.2
    parts.push(`M${cx - r} ${cy} a${r} ${r} 0 1 0 ${r * 2} 0 a${r} ${r} 0 1 0 ${-r * 2} 0`)
  }
  return {
    id,
    type: 'path',
    d: parts.join(' '),
    strokeWidth,
    fill: rng() > 0.4 ? '#000000' : 'none',
    opacity,
  }
}

export function makeArrow(
  id: string,
  rng: () => number,
  layout: PrimitiveLayout,
  strokeWidth: number,
  opacity = 1,
  opts?: { guide?: CompositionGuide; dashed?: boolean },
): SvgPrimitive {
  const start = composedPoint(rng, layout, opts?.guide, 'dominant')
  const end = composedPoint(rng, layout, opts?.guide, 'b')
  const angle = Math.atan2(end.y - start.y, end.x - start.x)
  const head = 8 + rng() * 6
  const leftX = end.x - head * Math.cos(angle - Math.PI / 6)
  const leftY = end.y - head * Math.sin(angle - Math.PI / 6)
  const rightX = end.x - head * Math.cos(angle + Math.PI / 6)
  const rightY = end.y - head * Math.sin(angle + Math.PI / 6)
  const dashed = opts?.dashed ?? rng() > 0.45
  const mx = (start.x + end.x) / 2
  const my = (start.y + end.y) / 2
  const body = dashed
    ? `M${start.x} ${start.y} L${mx} ${my} M${mx + 4} ${my + 4} L${end.x} ${end.y}`
    : `M${start.x} ${start.y} L${end.x} ${end.y}`
  return {
    id,
    type: 'path',
    d: `${body} M${leftX} ${leftY} L${end.x} ${end.y} L${rightX} ${rightY}`,
    strokeWidth,
    fill: 'none',
    opacity,
  }
}
