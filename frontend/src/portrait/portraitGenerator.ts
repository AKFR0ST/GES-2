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

function actionCount(input: PortraitInput, type: string): number {
  return Math.max(0, input.countsByAction[type] ?? 0)
}

function makePrimitive(
  kind: CategoryKind,
  id: string,
  rng: () => number,
  rules: PortraitRules,
  strokeWidth?: number,
  opacity = 1,
): SvgPrimitive {
  const layout = { size: rules.size, margin: rules.margin }
  const stroke = strokeWidth ?? rules.stroke.medium
  switch (kind) {
    case 'rect':
      return makeRect(id, rng, layout, stroke, opacity)
    case 'line':
      return makeLine(id, rng, layout, stroke, opacity)
    case 'circle':
      return makeCircle(id, rng, layout, stroke, opacity)
    case 'grid':
      return makeGrid(id, rng, layout, stroke, opacity)
    case 'arrow':
      return makeArrow(id, rng, layout, stroke, opacity)
  }
}

function pushCapped(
  elements: SvgPrimitive[],
  rules: PortraitRules,
  next: SvgPrimitive,
  mutationSalt: string,
  input: PortraitInput,
): void {
  if (elements.length < rules.densityCap) {
    elements.push(next)
    return
  }
  // At cap: mutate an existing element (thickness / size / orientation / opacity).
  const rng = createRng(mixSeed(input.seed, `mutate:${mutationSalt}:${elements.length}`))
  const idx = Math.floor(rng() * elements.length)
  const target = elements[idx]
  elements[idx] = mutatePrimitive(target, rng)
}

function mutatePrimitive(el: SvgPrimitive, rng: () => number): SvgPrimitive {
  const strokeBump = 0.4 + rng() * 1.2
  const opacity = clamp((el.opacity ?? 1) * (0.75 + rng() * 0.4), 0.35, 1)
  switch (el.type) {
    case 'rect':
      return {
        ...el,
        width: el.width * (0.85 + rng() * 0.4),
        height: el.height * (0.85 + rng() * 0.4),
        strokeWidth: el.strokeWidth + strokeBump,
        opacity,
      }
    case 'line': {
      const dx = (rng() - 0.5) * 12
      const dy = (rng() - 0.5) * 12
      return {
        ...el,
        x1: el.x1 + dx,
        y1: el.y1 + dy,
        x2: el.x2 - dx,
        y2: el.y2 - dy,
        strokeWidth: el.strokeWidth + strokeBump,
        opacity,
      }
    }
    case 'circle':
      return {
        ...el,
        r: el.r * (0.8 + rng() * 0.5),
        strokeWidth: el.strokeWidth + strokeBump,
        opacity,
      }
    case 'path':
      return {
        ...el,
        strokeWidth: el.strokeWidth + strokeBump,
        opacity,
      }
  }
}

function elementCountForCategory(
  category: string,
  rawCount: number,
  input: PortraitInput,
  rules: PortraitRules,
): number {
  const rule = rules.categories[category]
  if (!rule || rawCount <= 0) return 0

  const favoriteCount = actionCount(input, 'EVENT_FAVORITED')
  const favoriteFactor = 1 + favoriteCount * rules.favoriteBoost * 0.15
  const visitFactor = 1 + Math.max(0, input.visits) * rules.visitBoost * 0.35
  const attendedFactor = 1 + actionCount(input, 'EVENT_ATTENDED') * 0.4

  const weighted = rawCount * rule.weight * favoriteFactor * visitFactor * attendedFactor
  return clamp(Math.floor(weighted), 0, rule.max)
}

/**
 * Pure deterministic portrait scene with layered contributions:
 * base → purpose/route → event categories → artworks → visits → accents.
 * Same input → same SVG primitives with stable ids.
 */
export function generatePortrait(
  input: PortraitInput,
  rules: PortraitRules = portraitRules,
): PortraitScene {
  const elements: SvgPrimitive[] = []
  const layout = { size: rules.size, margin: rules.margin }
  const categoryOrder = Object.keys(rules.categories)

  // Layer: base (create / guest)
  const baseCount = rules.layers.baseElements
  for (let i = 0; i < baseCount; i++) {
    const id = `base-${i}`
    const rng = createRng(mixSeed(input.seed, `base:${i}`))
    const kind: CategoryKind = i % 3 === 0 ? 'rect' : i % 3 === 1 ? 'line' : 'circle'
    pushCapped(
      elements,
      rules,
      makePrimitive(kind, id, rng, rules, rules.stroke.thin),
      id,
      input,
    )
  }

  // Layer: purpose → line
  const purposeN = Math.min(
    rules.layers.purposeLines,
    actionCount(input, 'PURPOSE_SELECTED'),
  )
  for (let i = 0; i < purposeN; i++) {
    const id = `purpose-${i}`
    const rng = createRng(mixSeed(input.seed, `purpose:${i}`))
    pushCapped(
      elements,
      rules,
      makeLine(id, rng, layout, rules.stroke.medium),
      id,
      input,
    )
  }

  // Layer: route → dashed/arrow
  const routeN = Math.min(rules.layers.routeArrows, actionCount(input, 'ROUTE_SELECTED'))
  for (let i = 0; i < routeN; i++) {
    const id = `route-${i}`
    const rng = createRng(mixSeed(input.seed, `route:${i}`))
    pushCapped(
      elements,
      rules,
      makeArrow(id, rng, layout, rules.stroke.thin),
      id,
      input,
    )
  }

  // Layer: event view → small category element (even without countsByCategory mass)
  const viewN = Math.min(rules.layers.viewSmall, actionCount(input, 'EVENT_VIEWED'))
  for (let i = 0; i < viewN; i++) {
    const id = `view-${i}`
    const rng = createRng(mixSeed(input.seed, `view:${i}`))
    pushCapped(
      elements,
      rules,
      makeCircle(id, rng, layout, rules.stroke.thin, 0.7),
      id,
      input,
    )
  }

  // Layer: event categories from countsByCategory
  for (const category of categoryOrder) {
    const rule = rules.categories[category]
    const count = elementCountForCategory(
      category,
      input.countsByCategory[category] ?? 0,
      input,
      rules,
    )
    for (let i = 0; i < count; i++) {
      const id = `${category.toLowerCase()}-${i}`
      const rng = createRng(mixSeed(input.seed, `${category}:${i}`))
      pushCapped(
        elements,
        rules,
        makePrimitive(rule.kind, id, rng, rules),
        id,
        input,
      )
    }
  }

  // Layer: favorite → accent (thicker stroke / fill bias via thicker stroke)
  const favN = Math.min(rules.layers.favoriteAccents, actionCount(input, 'EVENT_FAVORITED'))
  for (let i = 0; i < favN; i++) {
    const id = `fav-${i}`
    const rng = createRng(mixSeed(input.seed, `fav:${i}`))
    pushCapped(
      elements,
      rules,
      makeRect(id, rng, layout, rules.stroke.thick),
      id,
      input,
    )
  }

  // Layer: register / purchase → expressive
  const regN = Math.min(
    rules.layers.registerExpressive,
    actionCount(input, 'EVENT_REGISTERED') + actionCount(input, 'EVENT_PURCHASE_INTENT'),
  )
  for (let i = 0; i < regN; i++) {
    const id = `intent-${i}`
    const rng = createRng(mixSeed(input.seed, `intent:${i}`))
    pushCapped(
      elements,
      rules,
      makePrimitive(i % 2 === 0 ? 'grid' : 'arrow', id, rng, rules, rules.stroke.thick),
      id,
      input,
    )
  }

  // Layer: artwork scan → detail
  const artN = Math.min(
    rules.layers.artworkDetails,
    actionCount(input, 'ARTWORK_SCANNED') + Math.min(1, actionCount(input, 'ARTWORK_VIEWED')),
  )
  for (let i = 0; i < artN; i++) {
    const id = `art-${i}`
    const rng = createRng(mixSeed(input.seed, `art:${i}`))
    pushCapped(
      elements,
      rules,
      makeGrid(id, rng, layout, rules.stroke.thin),
      id,
      input,
    )
  }

  // Layer: visits
  const visitN = Math.min(rules.layers.visitRects, Math.max(0, input.visits))
  for (let i = 0; i < visitN; i++) {
    const id = `visit-${i}`
    const rng = createRng(mixSeed(input.seed, `visit:${i}`))
    pushCapped(
      elements,
      rules,
      makeRect(id, rng, layout, rules.stroke.medium),
      id,
      input,
    )
  }

  // Layer: EVENT_ATTENDED → major transform (bold extras + mutate existing)
  const attended = actionCount(input, 'EVENT_ATTENDED')
  if (attended > 0) {
    const majorN = Math.min(rules.layers.attendedMajor, attended)
    for (let i = 0; i < majorN; i++) {
      const id = `attended-${i}`
      const rng = createRng(mixSeed(input.seed, `attended:${i}`))
      pushCapped(
        elements,
        rules,
        makePrimitive('arrow', id, rng, rules, rules.stroke.thick),
        id,
        input,
      )
    }
    // Mutate a few existing elements as a "major transform"
    const mutateCount = Math.min(elements.length, attended * 2)
    for (let i = 0; i < mutateCount; i++) {
      const rng = createRng(mixSeed(input.seed, `attended-mutate:${i}`))
      const idx = Math.floor(rng() * elements.length)
      elements[idx] = mutatePrimitive(elements[idx], rng)
    }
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
