import { portraitRules, type CategoryKind, type PortraitRules } from './portraitRules'
import {
  clamp,
  createRng,
  hashString,
  makeArrow,
  makeCircle,
  makeDots,
  makeGrid,
  makeHatch,
  makeLine,
  makeRect,
  mixSeed,
  type CompositionGuide,
  type SvgPrimitive,
} from './svgPrimitives'

export type { SvgPrimitive } from './svgPrimitives'
export { createRng, mixSeed, hashString } from './svgPrimitives'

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
  /** Stable structural fingerprint for tests / e2e waits (geometry, not CSS). */
  structureSignature: string
}

function actionCount(input: PortraitInput, type: string): number {
  return Math.max(0, input.countsByAction[type] ?? 0)
}

function guideOf(rules: PortraitRules): CompositionGuide {
  return rules.composition
}

function makePrimitive(
  kind: CategoryKind,
  id: string,
  rng: () => number,
  rules: PortraitRules,
  strokeWidth?: number,
  opacity = 1,
  opts?: { fillBias?: number; dominant?: boolean; dashed?: boolean; small?: boolean },
): SvgPrimitive {
  const layout = { size: rules.size, margin: rules.margin }
  const guide = guideOf(rules)
  const stroke = strokeWidth ?? rules.stroke.medium
  switch (kind) {
    case 'rect':
      return makeRect(id, rng, layout, stroke, opacity, {
        fillBias: opts?.fillBias,
        guide,
        dominant: opts?.dominant,
      })
    case 'line':
      return makeLine(id, rng, layout, stroke, opacity, { guide, diagonal: true })
    case 'circle':
      return makeCircle(id, rng, layout, stroke, opacity, {
        fillBias: opts?.fillBias,
        guide,
        small: opts?.small,
      })
    case 'grid':
      return makeGrid(id, rng, layout, stroke, opacity, { guide })
    case 'arrow':
      return makeArrow(id, rng, layout, stroke, opacity, {
        guide,
        dashed: opts?.dashed,
      })
    case 'hatch':
      return makeHatch(id, rng, layout, stroke, opacity, { guide })
    case 'dots':
      return makeDots(id, rng, layout, stroke, opacity, { guide })
  }
}

/** Deterministic in-place mutation: thickness / size / orientation / texture accent. */
export function mutatePrimitive(el: SvgPrimitive, rng: () => number): SvgPrimitive {
  const strokeBump = 0.35 + rng() * 1.4
  const opacity = clamp((el.opacity ?? 1) * (0.72 + rng() * 0.45), 0.32, 1)
  switch (el.type) {
    case 'rect': {
      const scale = 0.82 + rng() * 0.45
      return {
        ...el,
        x: el.x + (rng() - 0.5) * 8,
        y: el.y + (rng() - 0.5) * 8,
        width: el.width * scale,
        height: el.height * scale,
        strokeWidth: el.strokeWidth + strokeBump,
        fill: rng() > 0.7 ? (el.fill === 'none' ? '#000000' : 'none') : el.fill,
        opacity,
      }
    }
    case 'line': {
      const dx = (rng() - 0.5) * 14
      const dy = (rng() - 0.5) * 14
      return {
        ...el,
        x1: el.x1 + dx,
        y1: el.y1 + dy,
        x2: el.x2 - dx * 0.6,
        y2: el.y2 - dy * 0.6,
        strokeWidth: el.strokeWidth + strokeBump,
        opacity,
      }
    }
    case 'circle':
      return {
        ...el,
        cx: el.cx + (rng() - 0.5) * 10,
        cy: el.cy + (rng() - 0.5) * 10,
        r: el.r * (0.75 + rng() * 0.55),
        strokeWidth: el.strokeWidth + strokeBump,
        fill: rng() > 0.65 ? (el.fill === 'none' ? '#000000' : 'none') : el.fill,
        opacity,
      }
    case 'path': {
      // Orientation / texture accent via stroke + opacity; path `d` stays stable for id identity.
      return {
        ...el,
        strokeWidth: el.strokeWidth + strokeBump,
        opacity,
        fill: rng() > 0.8 ? (el.fill === 'none' ? '#000000' : 'none') : el.fill,
      }
    }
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
  const rng = createRng(mixSeed(input.seed, `mutate:${mutationSalt}:${elements.length}`))
  const idx = Math.floor(rng() * elements.length)
  elements[idx] = mutatePrimitive(elements[idx], rng)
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

  let extras = 0
  for (const [action, weight] of Object.entries(rules.actionExtras)) {
    extras += actionCount(input, action) * weight
  }

  const weighted =
    rawCount * rule.weight * favoriteFactor * visitFactor * attendedFactor + extras * 0.04
  return clamp(Math.floor(weighted), 0, rule.max)
}

function structureSignatureOf(elements: SvgPrimitive[]): string {
  return elements
    .map((el) => {
      switch (el.type) {
        case 'rect':
          return `rect#${el.id}:{x=${el.x},y=${el.y},width=${el.width},height=${el.height},opacity=${el.opacity ?? 1},stroke-width=${el.strokeWidth},fill=${el.fill}}`
        case 'line':
          return `line#${el.id}:{x1=${el.x1},y1=${el.y1},x2=${el.x2},y2=${el.y2},opacity=${el.opacity ?? 1},stroke-width=${el.strokeWidth}}`
        case 'circle':
          return `circle#${el.id}:{cx=${el.cx},cy=${el.cy},r=${el.r},opacity=${el.opacity ?? 1},stroke-width=${el.strokeWidth},fill=${el.fill}}`
        case 'path':
          return `path#${el.id}:{d=${el.d},opacity=${el.opacity ?? 1},stroke-width=${el.strokeWidth},fill=${el.fill}}`
      }
    })
    .slice()
    .sort()
    .join('|')
}

/**
 * Pure deterministic portrait scene with composition rules:
 * base (optional) → purpose/route → views → categories → favorites → intents → artworks → visits → attended.
 * Same input → same SVG primitives with stable ids.
 * Stage 12: baseElements=0 → empty white canvas until the first meaningful action.
 */
export function generatePortrait(
  input: PortraitInput,
  rules: PortraitRules = portraitRules,
): PortraitScene {
  const elements: SvgPrimitive[] = []
  const layout = { size: rules.size, margin: rules.margin }
  const guide = guideOf(rules)
  const categoryOrder = Object.keys(rules.categories)

  // Layer: base — optional frame; Stage 12 uses 0 so guests / new profiles see a blank canvas.
  const baseCount = rules.layers.baseElements
  for (let i = 0; i < baseCount; i++) {
    const id = `base-${i}`
    const rng = createRng(mixSeed(input.seed, `base:${i}`))
    const kind: CategoryKind =
      i === 0 ? 'rect' : i === 1 ? 'line' : i === 2 ? 'circle' : 'hatch'
    pushCapped(
      elements,
      rules,
      makePrimitive(kind, id, rng, rules, rules.stroke.thin, 1, {
        dominant: i === 0,
        fillBias: i === 0 ? 0.35 : 0.15,
        small: i === 2,
      }),
      id,
      input,
    )
  }

  // Layer: purpose → expressive lines
  const purposeN = Math.min(rules.layers.purposeLines, actionCount(input, 'PURPOSE_SELECTED'))
  for (let i = 0; i < purposeN; i++) {
    const id = `purpose-${i}`
    const rng = createRng(mixSeed(input.seed, `purpose:${i}`))
    pushCapped(
      elements,
      rules,
      makeLine(id, rng, layout, rules.stroke.medium, 1, { guide, diagonal: true }),
      id,
      input,
    )
  }

  // Layer: route → directed compositional links (arrows)
  const routeN = Math.min(rules.layers.routeArrows, actionCount(input, 'ROUTE_SELECTED'))
  for (let i = 0; i < routeN; i++) {
    const id = `route-${i}`
    const rng = createRng(mixSeed(input.seed, `route:${i}`))
    pushCapped(
      elements,
      rules,
      makeArrow(id, rng, layout, rules.stroke.thin, 1, { guide, dashed: true }),
      id,
      input,
    )
  }

  // Layer: event view → small accents
  const viewN = Math.min(rules.layers.viewSmall, actionCount(input, 'EVENT_VIEWED'))
  for (let i = 0; i < viewN; i++) {
    const id = `view-${i}`
    const rng = createRng(mixSeed(input.seed, `view:${i}`))
    pushCapped(
      elements,
      rules,
      makeCircle(id, rng, layout, rules.stroke.thin, 0.75, {
        guide,
        small: true,
        fillBias: 0.5,
      }),
      id,
      input,
    )
  }

  // Layer: event categories (data→form mapping)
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
      // At per-category max, further pressure mutates rather than ignoring.
      if (i >= rule.max) break
      const el = makePrimitive(rule.kind, id, rng, rules, rules.stroke.medium, 1, {
        fillBias: rule.fillBias,
        dominant: i === 0,
      })
      if (elements.length >= rules.densityCap) {
        pushCapped(elements, rules, el, id, input)
      } else {
        elements.push(el)
      }
    }
  }

  // Layer: favorite → strong accent + mutate existing (DEF-02: always visible geometry change)
  const favCount = actionCount(input, 'EVENT_FAVORITED')
  const favN = Math.min(rules.layers.favoriteAccents, favCount)
  for (let i = 0; i < favN; i++) {
    const id = `fav-${i}`
    const rng = createRng(mixSeed(input.seed, `fav:${i}`))
    pushCapped(
      elements,
      rules,
      makeRect(id, rng, layout, rules.stroke.heavy, 1, {
        guide,
        fillBias: 0.7,
        dominant: i === 0,
      }),
      id,
      input,
    )
  }
  if (favCount > 0) {
    const mutateN = Math.min(elements.length, Math.max(1, favCount))
    for (let i = 0; i < mutateN; i++) {
      const rng = createRng(mixSeed(input.seed, `fav-mutate:${favCount}:${i}`))
      // Prefer pre-favorite marks so prior composition visibly morphs (DEF-02 / empty-start).
      const prior = elements
        .map((el, idx) => ({ el, idx }))
        .filter(({ el }) => !el.id.startsWith('fav-'))
      const pool = prior.length > 0 ? prior : elements.map((el, idx) => ({ el, idx }))
      const pick = pool[Math.floor(rng() * pool.length)]
      elements[pick.idx] = mutatePrimitive(elements[pick.idx], rng)
    }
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
      makePrimitive(i % 2 === 0 ? 'hatch' : 'arrow', id, rng, rules, rules.stroke.thick),
      id,
      input,
    )
  }

  // Layer: artwork scan → detail / texture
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
      makeHatch(id, rng, layout, rules.stroke.thin, 0.85, { guide }),
      id,
      input,
    )
  }

  // Extra texture marks from workshop pressure + scans
  const texturePressure =
    (input.countsByCategory.WORKSHOP ?? 0) + actionCount(input, 'ARTWORK_SCANNED')
  const texN = Math.min(rules.layers.textureMarks, texturePressure)
  for (let i = 0; i < texN; i++) {
    const id = `tex-${i}`
    const rng = createRng(mixSeed(input.seed, `tex:${i}`))
    pushCapped(
      elements,
      rules,
      makeGrid(id, rng, layout, rules.stroke.thin, 0.7, { guide }),
      id,
      input,
    )
  }

  // Layer: visits (includes DEMO_SIMULATED digital visits — same visit counter)
  const visitN = Math.min(rules.layers.visitRects, Math.max(0, input.visits))
  for (let i = 0; i < visitN; i++) {
    const id = `visit-${i}`
    const rng = createRng(mixSeed(input.seed, `visit:${i}`))
    pushCapped(
      elements,
      rules,
      makeRect(id, rng, layout, rules.stroke.medium, 1, {
        guide,
        fillBias: 0.25,
        dominant: i === 0,
      }),
      id,
      input,
    )
  }

  // Layer: EVENT_ATTENDED → strongest transform
  const attended = actionCount(input, 'EVENT_ATTENDED')
  if (attended > 0) {
    const majorN = Math.min(rules.layers.attendedMajor, attended)
    for (let i = 0; i < majorN; i++) {
      const id = `attended-${i}`
      const rng = createRng(mixSeed(input.seed, `attended:${i}`))
      pushCapped(
        elements,
        rules,
        makePrimitive('arrow', id, rng, rules, rules.stroke.heavy, 1, { dashed: false }),
        id,
        input,
      )
    }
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
    structureSignature: structureSignatureOf(elements),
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

/** Personal base while stats are still loading (activated, not guest seed). */
export function pendingPersonalPortraitInput(visitorId: string): PortraitInput {
  return {
    seed: hashString(visitorId) >>> 0,
    countsByCategory: {},
    countsByAction: {},
    visits: 0,
  }
}
