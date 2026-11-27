import { portraitRules, type CategoryKind, type PortraitRules } from './portraitRules'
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
} from './svgPrimitives'

export type { SvgPrimitive } from './svgPrimitives'
export { createRng, mixSeed } from './svgPrimitives'

export type PortraitInput = {
  seed: number
  countsByCategory: Record<string, number>
  countsByAction: Record<string, number>
  visits: number
}

export type PortraitScene = {
  size: number
  background: string
  foreground: string
  elements: SvgPrimitive[]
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

function makePrimitive(
  kind: CategoryKind,
  id: string,
  rng: () => number,
  rules: PortraitRules,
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
      const id = `${category.toLowerCase()}-${i}`
      const rng = createRng(mixSeed(input.seed, `${category}:${i}`))
      elements.push(makePrimitive(rule.kind, id, rng, rules))
    }
  }

  // Soft base frame so an empty guest portrait is never blank.
  if (elements.length === 0) {
    const rng = createRng(mixSeed(input.seed, 'base-frame'))
    elements.push(
      makeRect('base-0', rng, layout, rules.stroke.thin),
      makeLine(
        'base-1',
        createRng(mixSeed(input.seed, 'base-line')),
        layout,
        rules.stroke.thin,
      ),
      makeCircle(
        'base-2',
        createRng(mixSeed(input.seed, 'base-dot')),
        layout,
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
