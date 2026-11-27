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

export function makeRect(
  id: string,
  rng: () => number,
  layout: PrimitiveLayout,
  strokeWidth: number,
  opacity = 1,
): SvgPrimitive {
  const { size, margin } = layout
  const maxW = size - margin * 2
  const w = 24 + rng() * (maxW * 0.35)
  const h = 16 + rng() * (maxW * 0.28)
  const x = margin + rng() * (maxW - w)
  const y = margin + rng() * (maxW - h)
  return {
    id,
    type: 'rect',
    x,
    y,
    width: w,
    height: h,
    strokeWidth,
    fill: rng() > 0.72 ? '#000000' : 'none',
    opacity,
  }
}

export function makeLine(
  id: string,
  rng: () => number,
  layout: PrimitiveLayout,
  strokeWidth: number,
  opacity = 1,
): SvgPrimitive {
  const { size, margin } = layout
  const max = size - margin
  return {
    id,
    type: 'line',
    x1: margin + rng() * (max - margin),
    y1: margin + rng() * (max - margin),
    x2: margin + rng() * (max - margin),
    y2: margin + rng() * (max - margin),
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
): SvgPrimitive {
  const { size, margin } = layout
  const max = size - margin * 2
  const r = 3 + rng() * 18
  return {
    id,
    type: 'circle',
    cx: margin + r + rng() * (max - r * 2),
    cy: margin + r + rng() * (max - r * 2),
    r,
    strokeWidth,
    fill: rng() > 0.65 ? '#000000' : 'none',
    opacity,
  }
}

export function makeGrid(
  id: string,
  rng: () => number,
  layout: PrimitiveLayout,
  strokeWidth: number,
  opacity = 1,
): SvgPrimitive {
  const { size, margin } = layout
  const cols = 2 + Math.floor(rng() * 3)
  const rows = 2 + Math.floor(rng() * 3)
  const cell = 10 + rng() * 14
  const originX = margin + rng() * (size - margin * 2 - cols * cell)
  const originY = margin + rng() * (size - margin * 2 - rows * cell)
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

export function makeArrow(
  id: string,
  rng: () => number,
  layout: PrimitiveLayout,
  strokeWidth: number,
  opacity = 1,
): SvgPrimitive {
  const { size, margin } = layout
  const max = size - margin
  const x1 = margin + rng() * (max - margin)
  const y1 = margin + rng() * (max - margin)
  const x2 = margin + rng() * (max - margin)
  const y2 = margin + rng() * (max - margin)
  const angle = Math.atan2(y2 - y1, x2 - x1)
  const head = 8 + rng() * 6
  const leftX = x2 - head * Math.cos(angle - Math.PI / 6)
  const leftY = y2 - head * Math.sin(angle - Math.PI / 6)
  const rightX = x2 - head * Math.cos(angle + Math.PI / 6)
  const rightY = y2 - head * Math.sin(angle + Math.PI / 6)
  const dash = rng() > 0.5
  const body = dash
    ? `M${x1} ${y1} L${(x1 + x2) / 2} ${(y1 + y2) / 2} M${(x1 + x2) / 2 + 4} ${(y1 + y2) / 2 + 4} L${x2} ${y2}`
    : `M${x1} ${y1} L${x2} ${y2}`
  return {
    id,
    type: 'path',
    d: `${body} M${leftX} ${leftY} L${x2} ${y2} L${rightX} ${rightY}`,
    strokeWidth,
    fill: 'none',
    opacity,
  }
}
