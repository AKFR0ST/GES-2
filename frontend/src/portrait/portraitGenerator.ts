import { portraitRules, type CategoryKind, type PortraitRules } from './portraitRules'

export type PortraitInput = {
  seed: number
  countsByCategory: Record<string, number>
  countsByAction: Record<string, number>
  visits: number
}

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
    }
  | {
      id: string
      type: 'line'
      x1: number
      y1: number
      x2: number
      y2: number
      strokeWidth: number
    }
  | {
      id: string
      type: 'circle'
      cx: number
      cy: number
      r: number
      strokeWidth: number
      fill: 'none' | string
    }
  | {
      id: string
      type: 'path'
      d: string
      strokeWidth: number
      fill: 'none' | string
    }

export type PortraitScene = {
  size: number
  background: string
  foreground: string
  elements: SvgPrimitive[]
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

function hashString(value: string): number {
  let h = 2166136261
  for (let i = 0; i < value.length; i++) {
    h ^= value.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

function mixSeed(seed: number, salt: string): number {
  return (seed ^ hashString(salt)) >>> 0
}

function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n))
}

function elementCountForCategory(
  category: string,
  rawCount: number,
  input: PortraitInput,
  rules: PortraitRules,
): number {
  const rule = rules.categories[category]
  if (!rule || rawCount <= 0) return 0

  const favoriteCount = input.countsByAction.EVENT_FAVORITED ?? 0
  const favoriteFactor = 1 + favoriteCount * rules.favoriteBoost * 0.15
  const visitFactor = 1 + Math.max(0, input.visits) * rules.visitBoost * 0.35

  let extras = 0
  for (const [action, weight] of Object.entries(rules.actionExtras)) {
    extras += (input.countsByAction[action] ?? 0) * weight
  }

  const weighted = rawCount * rule.weight * favoriteFactor * visitFactor + extras * 0.08
  return clamp(Math.floor(weighted), 0, rule.max)
}

function makeRect(
  id: string,
  rng: () => number,
  size: number,
  margin: number,
  strokeWidth: number,
): SvgPrimitive {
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
  }
}

function makeLine(
  id: string,
  rng: () => number,
  size: number,
  margin: number,
  strokeWidth: number,
): SvgPrimitive {
  const max = size - margin
  return {
    id,
    type: 'line',
    x1: margin + rng() * (max - margin),
    y1: margin + rng() * (max - margin),
    x2: margin + rng() * (max - margin),
    y2: margin + rng() * (max - margin),
    strokeWidth,
  }
}

function makeCircle(
  id: string,
  rng: () => number,
  size: number,
  margin: number,
  strokeWidth: number,
): SvgPrimitive {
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
  }
}

function makeGrid(
  id: string,
  rng: () => number,
  size: number,
  margin: number,
  strokeWidth: number,
): SvgPrimitive {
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
  }
}

function makeArrow(
  id: string,
  rng: () => number,
  size: number,
  margin: number,
  strokeWidth: number,
): SvgPrimitive {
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
  }
}

function makePrimitive(
  kind: CategoryKind,
  id: string,
  rng: () => number,
  rules: PortraitRules,
): SvgPrimitive {
  const { size, margin, stroke } = rules
  switch (kind) {
    case 'rect':
      return makeRect(id, rng, size, margin, stroke.medium)
    case 'line':
      return makeLine(id, rng, size, margin, stroke.thin)
    case 'circle':
      return makeCircle(id, rng, size, margin, stroke.thin)
    case 'grid':
      return makeGrid(id, rng, size, margin, stroke.thin)
    case 'arrow':
      return makeArrow(id, rng, size, margin, stroke.medium)
  }
}

/**
 * Pure deterministic portrait scene.
 * Same input → same SVG primitives with stable ids.
 * Element ids are keyed by category + index so adding activity tends to append, not reshuffle.
 */
export function generatePortrait(
  input: PortraitInput,
  rules: PortraitRules = portraitRules,
): PortraitScene {
  const elements: SvgPrimitive[] = []
  const categoryOrder = Object.keys(rules.categories)

  for (const category of categoryOrder) {
    const rule = rules.categories[category]
    const count = elementCountForCategory(
      category,
      input.countsByCategory[category] ?? 0,
      input,
      rules,
    )
    for (let i = 0; i < count; i++) {
      if (elements.length >= rules.densityCap) break
      const id = `${category.toLowerCase()}-${i}`
      const rng = createRng(mixSeed(input.seed, `${category}:${i}`))
      elements.push(makePrimitive(rule.kind, id, rng, rules))
    }
  }

  // Soft base frame so an empty guest portrait is never blank.
  if (elements.length === 0) {
    const rng = createRng(mixSeed(input.seed, 'base-frame'))
    elements.push(
      makeRect('base-0', rng, rules.size, rules.margin, rules.stroke.thin),
      makeLine('base-1', createRng(mixSeed(input.seed, 'base-line')), rules.size, rules.margin, rules.stroke.thin),
      makeCircle(
        'base-2',
        createRng(mixSeed(input.seed, 'base-dot')),
        rules.size,
        rules.margin,
        rules.stroke.thin,
      ),
    )
  }

  return {
    size: rules.size,
    background: rules.palette.bg,
    foreground: rules.palette.fg,
    elements,
  }
}

/** Guest / pre-activation local base portrait. */
export function guestPortraitInput(seed: number = portraitRules.guestSeed): PortraitInput {
  return {
    seed,
    countsByCategory: {},
    countsByAction: {},
    visits: 0,
  }
}
