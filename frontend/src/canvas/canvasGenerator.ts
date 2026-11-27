import type { CategoryKind } from '../portrait/portraitRules'
import {
  clamp,
  createRng,
  makeArrow,
  makeCircle,
  makeGrid,
  makeLine,
  makeRect,
  mixSeed,
  type SvgPrimitive,
} from '../portrait/svgPrimitives'
import { canvasRules, type CanvasRules } from './canvasRules'

export type CanvasInput = {
  seed: number
  interactions: number
  observedProfiles: number
  countsByCategory: Record<string, number>
  countsByAction: Record<string, number>
  /** Null/undefined until Stage 5 — never treat interactions as visits. */
  estimatedTotalVisits: number | null
}

export type CanvasScene = {
  size: number
  background: string
  foreground: string
  /** Scene-level saturation from interactions (and later visits). Not baked into geometry. */
  opacity: number
  elements: SvgPrimitive[]
}

function saturationOpacity(input: CanvasInput, rules: CanvasRules): number {
  const interactionBoost = Math.min(0.55, input.interactions * 0.02 * rules.interactionDensity)
  const visitBoost =
    input.estimatedTotalVisits != null && input.estimatedTotalVisits > 0
      ? Math.min(0.25, input.estimatedTotalVisits * 0.01 * rules.visitDensity)
      : 0
  return clamp(rules.opacityFloor + interactionBoost + visitBoost, rules.opacityFloor, 1)
}

function elementCountForCategory(
  category: string,
  rawCount: number,
  input: CanvasInput,
  rules: CanvasRules,
): number {
  const rule = rules.categories[category]
  if (!rule || rawCount <= 0) return 0

  const density =
    1 +
    Math.min(2.5, input.interactions * 0.04 * rules.interactionDensity) +
    (input.estimatedTotalVisits != null && input.estimatedTotalVisits > 0
      ? Math.min(1.5, input.estimatedTotalVisits * 0.02 * rules.visitDensity)
      : 0)

  let extras = 0
  for (const [action, weight] of Object.entries(rules.actionExtras)) {
    extras += (input.countsByAction[action] ?? 0) * weight
  }

  const profileSoft = 1 + Math.min(1, input.observedProfiles * 0.03)
  const weighted = rawCount * rule.weight * density * profileSoft + extras * 0.06
  return clamp(Math.floor(weighted), 0, rule.max)
}

function makePrimitive(
  kind: CategoryKind,
  id: string,
  rng: () => number,
  rules: CanvasRules,
): SvgPrimitive {
  const layout = { size: rules.size, margin: rules.margin }
  switch (kind) {
    case 'rect':
      return makeRect(id, rng, layout, rules.stroke.medium)
    case 'line':
      return makeLine(id, rng, layout, rules.stroke.thin)
    case 'circle':
      return makeCircle(id, rng, layout, rules.stroke.thin)
    case 'grid':
      return makeGrid(id, rng, layout, rules.stroke.thin)
    case 'arrow':
      return makeArrow(id, rng, layout, rules.stroke.medium)
  }
}

/**
 * Collective composition: categories → shapes, interactions → density/opacity,
 * stable ids/positions from day seed + category index. Cap element count.
 */
export function generateCanvas(
  input: CanvasInput,
  rules: CanvasRules = canvasRules,
): CanvasScene {
  const elements: SvgPrimitive[] = []
  const opacity = saturationOpacity(input, rules)
  const categoryOrder = Object.keys(rules.categories)
  const layout = { size: rules.size, margin: rules.margin }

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
      const id = `c-${category.toLowerCase()}-${i}`
      const rng = createRng(mixSeed(input.seed, `canvas:${category}:${i}`))
      elements.push(makePrimitive(rule.kind, id, rng, rules))
    }
  }

  // Ambient field from non-category actions when categories are empty/suppressed.
  if (elements.length === 0 && input.interactions > 0) {
    const ambient = clamp(
      Math.floor(input.interactions * 0.35 * rules.interactionDensity),
      1,
      Math.min(12, rules.densityCap),
    )
    for (let i = 0; i < ambient; i++) {
      const id = `c-ambient-${i}`
      const rng = createRng(mixSeed(input.seed, `ambient:${i}`))
      const kind: CategoryKind = i % 2 === 0 ? 'line' : 'circle'
      elements.push(makePrimitive(kind, id, rng, rules))
    }
  }

  // Quiet empty day frame — not a personal portrait, not a visit claim.
  if (elements.length === 0) {
    elements.push(
      makeRect(
        'c-empty-0',
        createRng(mixSeed(input.seed, 'empty-frame')),
        layout,
        rules.stroke.thin,
      ),
      makeLine(
        'c-empty-1',
        createRng(mixSeed(input.seed, 'empty-line')),
        layout,
        rules.stroke.thin,
      ),
    )
  }

  return {
    size: rules.size,
    background: rules.palette.bg,
    foreground: rules.palette.fg,
    opacity,
    elements,
  }
}
