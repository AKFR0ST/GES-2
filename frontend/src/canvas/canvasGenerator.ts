import type { CategoryKind } from '../portrait/portraitRules'
import {
  clamp,
  createRng,
  makeArrow,
  makeCircle,
  makeDots,
  makeGrid,
  makeHatch,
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
  /**
   * Optional revision string from the API. Used only for at-cap mutations so new published
   * revisions still change the scene without reshuffling every poll.
   */
  revision?: string | null
}

export type CanvasScene = {
  size: number
  background: string
  foreground: string
  /** Scene-level saturation from interactions (and later visits). Not baked into geometry. */
  opacity: number
  elements: SvgPrimitive[]
  saturated: boolean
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
    case 'hatch':
      return makeHatch(id, rng, layout, rules.stroke.thin)
    case 'dots':
      return makeDots(id, rng, layout, rules.stroke.thin)
  }
}

function mutateAtCap(
  elements: SvgPrimitive[],
  input: CanvasInput,
  rules: CanvasRules,
): SvgPrimitive[] {
  const salt = input.revision ?? `i:${input.interactions}|v:${input.estimatedTotalVisits ?? 0}`
  const pressure =
    input.interactions +
    Object.values(input.countsByAction).reduce((a, b) => a + b, 0) +
    (input.estimatedTotalVisits ?? 0)
  if (pressure <= 0 || elements.length === 0) return elements

  const mutateCount = Math.min(elements.length, 2 + Math.floor(pressure % 7))
  const out = elements.map((el) => ({ ...el }))
  for (let i = 0; i < mutateCount; i++) {
    const rng = createRng(mixSeed(input.seed, `sat:${salt}:${i}`))
    const idx = Math.floor(rng() * out.length)
    const el = out[idx]
    const strokeBump = 0.3 + rng() * 1.4
    const opacity = clamp((el.opacity ?? 1) * (0.7 + rng() * 0.45), 0.3, 1)
    const pulse = 0.85 + 0.15 * Math.sin((mixSeed(input.seed, salt + i) % 360) * (Math.PI / 180))
    switch (el.type) {
      case 'rect':
        out[idx] = {
          ...el,
          width: el.width * (0.82 + rng() * 0.45),
          height: el.height * (0.82 + rng() * 0.45),
          strokeWidth: rules.stroke.thin + strokeBump,
          opacity: opacity * pulse,
        }
        break
      case 'line': {
        const dx = (rng() - 0.5) * 18
        const dy = (rng() - 0.5) * 18
        out[idx] = {
          ...el,
          x1: el.x1 + dx,
          y1: el.y1 + dy,
          x2: el.x2 - dx,
          y2: el.y2 - dy,
          strokeWidth: rules.stroke.thin + strokeBump,
          opacity: opacity * pulse,
        }
        break
      }
      case 'circle':
        out[idx] = {
          ...el,
          r: el.r * (0.75 + rng() * 0.55),
          strokeWidth: rules.stroke.thin + strokeBump,
          opacity: opacity * pulse,
        }
        break
      case 'path':
        out[idx] = {
          ...el,
          strokeWidth: rules.stroke.thin + strokeBump,
          opacity: opacity * pulse,
        }
        break
    }
  }
  return out
}

/**
 * Collective composition: categories → shapes, interactions → density/opacity,
 * stable ids/positions from day seed + category index. Cap element count; at cap,
 * new published revisions mutate size/thickness/orientation/opacity.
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

  // Sensor counters alone can feed a non-empty canvas (honest counter field, not digital visits).
  if (
    elements.length === 0 &&
    input.estimatedTotalVisits != null &&
    input.estimatedTotalVisits > 0
  ) {
    const sensorAmbient = clamp(
      Math.floor(Math.sqrt(input.estimatedTotalVisits) * rules.visitDensity),
      2,
      Math.min(10, rules.densityCap),
    )
    for (let i = 0; i < sensorAmbient; i++) {
      const id = `c-sensor-${i}`
      const rng = createRng(mixSeed(input.seed, `sensor:${i}`))
      const kind: CategoryKind = i % 3 === 0 ? 'rect' : i % 3 === 1 ? 'line' : 'circle'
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

  const actionPressure = Object.values(input.countsByAction).reduce((a, b) => a + b, 0)
  const saturated =
    elements.length >= rules.densityCap ||
    (elements.length >= Math.min(40, rules.densityCap) &&
      (input.interactions >= rules.densityCap || actionPressure >= rules.densityCap))
  const finalElements = saturated ? mutateAtCap(elements, input, rules) : elements

  return {
    size: rules.size,
    background: rules.palette.bg,
    foreground: rules.palette.fg,
    opacity,
    elements: finalElements,
    saturated,
  }
}
