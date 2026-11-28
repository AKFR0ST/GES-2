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
  /** Sensor counter entrances — null/undefined until Stage 5. Never treat as digital visits. */
  estimatedTotalVisits: number | null
  /**
   * Observed digital visits for the Moscow day (API aggregate). Includes DEMO_SIMULATED only
   * when the canvas dataMode is ARTIFICIAL. Never summed with estimatedTotalVisits.
   */
  observedDigitalVisits?: number
  /**
   * Optional revision string from the API. Used for at-cap / category-cap mutations so new
   * published revisions still change the scene without reshuffling every poll.
   */
  revision?: string | null
}

export type CanvasScene = {
  size: number
  background: string
  foreground: string
  /** Scene-level saturation from interactions, digital visits, and (separately) sensor visits. */
  opacity: number
  elements: SvgPrimitive[]
  saturated: boolean
  /** Stable fingerprint of ids + geometry for e2e / animation gating. */
  structureSignature: string
}

function digitalVisitsOf(input: CanvasInput): number {
  return Math.max(0, input.observedDigitalVisits ?? 0)
}

function saturationOpacity(input: CanvasInput, rules: CanvasRules): number {
  const digital = digitalVisitsOf(input)
  const interactionBoost = Math.min(0.5, input.interactions * 0.02 * rules.interactionDensity)
  const digitalBoost =
    digital > 0 ? Math.min(0.35, digital * 0.06 * rules.digitalVisitDensity) : 0
  const sensorBoost =
    input.estimatedTotalVisits != null && input.estimatedTotalVisits > 0
      ? Math.min(0.2, input.estimatedTotalVisits * 0.008 * rules.visitDensity)
      : 0
  return clamp(
    rules.opacityFloor + interactionBoost + digitalBoost + sensorBoost,
    rules.opacityFloor,
    1,
  )
}

function elementCountForCategory(
  category: string,
  rawCount: number,
  input: CanvasInput,
  rules: CanvasRules,
): { count: number; atCategoryCap: boolean } {
  const rule = rules.categories[category]
  if (!rule || rawCount <= 0) return { count: 0, atCategoryCap: false }

  const digital = digitalVisitsOf(input)
  const density =
    1 +
    Math.min(2.5, input.interactions * 0.04 * rules.interactionDensity) +
    (digital > 0 ? Math.min(1.8, digital * 0.08 * rules.digitalVisitDensity) : 0) +
    (input.estimatedTotalVisits != null && input.estimatedTotalVisits > 0
      ? Math.min(1.2, input.estimatedTotalVisits * 0.015 * rules.visitDensity)
      : 0)

  let extras = 0
  for (const [action, weight] of Object.entries(rules.actionExtras)) {
    extras += (input.countsByAction[action] ?? 0) * weight
  }

  const profileSoft = 1 + Math.min(1, input.observedProfiles * 0.03)
  const weighted = rawCount * rule.weight * density * profileSoft + extras * 0.06
  const uncapped = Math.floor(weighted)
  const count = clamp(uncapped, 0, rule.max)
  return { count, atCategoryCap: uncapped >= rule.max }
}

function makePrimitive(
  kind: CategoryKind,
  id: string,
  rng: () => number,
  rules: CanvasRules,
  toward: 'a' | 'b' | 'dominant' | 'any',
  fillBias?: number,
): SvgPrimitive {
  const layout = { size: rules.size, margin: rules.margin }
  const guide = rules.composition
  const stroke =
    kind === 'rect' || kind === 'arrow' ? rules.stroke.medium : rules.stroke.thin
  switch (kind) {
    case 'rect':
      return makeRect(id, rng, layout, stroke, 1, {
        fillBias: fillBias ?? 0.35,
        guide,
        dominant: toward === 'dominant' || toward === 'a',
      })
    case 'line':
      return makeLine(id, rng, layout, stroke, 1, { guide, diagonal: true })
    case 'circle':
      return makeCircle(id, rng, layout, stroke, 1, { fillBias: fillBias ?? 0.3, guide })
    case 'grid':
      return makeGrid(id, rng, layout, stroke, 1, { guide })
    case 'arrow':
      return makeArrow(id, rng, layout, stroke, 1, { guide })
    case 'hatch':
      return makeHatch(id, rng, layout, stroke, 1, { guide })
    case 'dots':
      return makeDots(id, rng, layout, stroke, 1, { guide })
  }
}

function mutateElements(
  elements: SvgPrimitive[],
  input: CanvasInput,
  rules: CanvasRules,
  saltPrefix: string,
  mutateCount: number,
): SvgPrimitive[] {
  if (mutateCount <= 0 || elements.length === 0) return elements
  const salt =
    input.revision ??
    `i:${input.interactions}|d:${digitalVisitsOf(input)}|v:${input.estimatedTotalVisits ?? 0}`
  const out = elements.map((el) => ({ ...el }))
  const n = Math.min(elements.length, mutateCount)
  for (let i = 0; i < n; i++) {
    const rng = createRng(mixSeed(input.seed, `${saltPrefix}:${salt}:${i}`))
    const idx = Math.floor(rng() * out.length)
    const el = out[idx]
    const strokeBump = 0.35 + rng() * 1.5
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
        const dx = (rng() - 0.5) * 22
        const dy = (rng() - 0.5) * 22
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

function structureSignature(elements: SvgPrimitive[]): string {
  return elements
    .map((el) => {
      switch (el.type) {
        case 'rect':
          return `rect#${el.id}:{x=${el.x},y=${el.y},w=${el.width},h=${el.height},o=${el.opacity ?? 1},sw=${el.strokeWidth}}`
        case 'line':
          return `line#${el.id}:{x1=${el.x1},y1=${el.y1},x2=${el.x2},y2=${el.y2},o=${el.opacity ?? 1},sw=${el.strokeWidth}}`
        case 'circle':
          return `circle#${el.id}:{cx=${el.cx},cy=${el.cy},r=${el.r},o=${el.opacity ?? 1},sw=${el.strokeWidth}}`
        case 'path':
          return `path#${el.id}:{d=${el.d},o=${el.opacity ?? 1},sw=${el.strokeWidth}}`
      }
    })
    .join('|')
}

/**
 * Collective composition: categories → shapes with Stage 11.3 guides, interactions → density,
 * digital visits → separate density/opacity (not sensor), stable ids from day seed.
 * Category cap and global cap both mutate on new published revisions.
 */
export function generateCanvas(
  input: CanvasInput,
  rules: CanvasRules = canvasRules,
): CanvasScene {
  let elements: SvgPrimitive[] = []
  const opacity = saturationOpacity(input, rules)
  const categoryOrder = Object.keys(rules.categories)
  const layout = { size: rules.size, margin: rules.margin }
  const categoriesAtCap: string[] = []
  const towardCycle: Array<'dominant' | 'a' | 'b' | 'any'> = ['dominant', 'a', 'b', 'any']

  for (const category of categoryOrder) {
    const rule = rules.categories[category]
    const { count, atCategoryCap } = elementCountForCategory(
      category,
      input.countsByCategory[category] ?? 0,
      input,
      rules,
    )
    if (atCategoryCap) categoriesAtCap.push(category)
    for (let i = 0; i < count; i++) {
      if (elements.length >= rules.densityCap) break
      const id = `c-${category.toLowerCase()}-${i}`
      const rng = createRng(mixSeed(input.seed, `canvas:${category}:${i}`))
      const toward = towardCycle[i % towardCycle.length]
      elements.push(makePrimitive(rule.kind, id, rng, rules, toward, rule.fillBias))
    }
  }

  // Ambient field from non-category actions when categories are empty/suppressed.
  if (elements.length === 0 && input.interactions > 0) {
    const ambient = clamp(
      Math.floor(input.interactions * 0.35 * rules.interactionDensity),
      1,
      Math.min(14, rules.densityCap),
    )
    for (let i = 0; i < ambient; i++) {
      const id = `c-ambient-${i}`
      const rng = createRng(mixSeed(input.seed, `ambient:${i}`))
      const kind: CategoryKind = i % 2 === 0 ? 'line' : 'circle'
      elements.push(makePrimitive(kind, id, rng, rules, towardCycle[i % towardCycle.length]))
    }
  }

  // Digital visits alone can feed a non-empty canvas (demo check-in path).
  const digital = digitalVisitsOf(input)
  if (elements.length === 0 && digital > 0) {
    const visitAmbient = clamp(
      Math.floor(digital * 1.5 * rules.digitalVisitDensity),
      2,
      Math.min(12, rules.densityCap),
    )
    for (let i = 0; i < visitAmbient; i++) {
      const id = `c-digital-${i}`
      const rng = createRng(mixSeed(input.seed, `digital:${i}`))
      const kind: CategoryKind = i % 3 === 0 ? 'rect' : i % 3 === 1 ? 'line' : 'circle'
      elements.push(makePrimitive(kind, id, rng, rules, towardCycle[i % towardCycle.length], 0.4))
    }
  }

  // Sensor counters alone — honest counter field, never digital visits.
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
      elements.push(makePrimitive(kind, id, rng, rules, towardCycle[i % towardCycle.length]))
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
        1,
        { fillBias: 0, guide: rules.composition, dominant: true },
      ),
      makeLine(
        'c-empty-1',
        createRng(mixSeed(input.seed, 'empty-line')),
        layout,
        rules.stroke.thin,
        1,
        { guide: rules.composition, diagonal: true },
      ),
    )
  }

  // Category-cap mutations: new published data still changes composition before global cap.
  if (categoriesAtCap.length > 0 && input.revision) {
    const cappedIds = new Set(
      elements
        .filter((el) =>
          categoriesAtCap.some((cat) => el.id.startsWith(`c-${cat.toLowerCase()}-`)),
        )
        .map((el) => el.id),
    )
    if (cappedIds.size > 0) {
      const capped = elements.filter((el) => cappedIds.has(el.id))
      const rest = elements.filter((el) => !cappedIds.has(el.id))
      const pressure =
        input.interactions +
        digital +
        Object.values(input.countsByAction).reduce((a, b) => a + b, 0)
      const mutated = mutateElements(
        capped,
        input,
        rules,
        'catcap',
        Math.min(capped.length, 2 + Math.floor(pressure % 5)),
      )
      elements = [...rest, ...mutated]
    }
  }

  const actionPressure = Object.values(input.countsByAction).reduce((a, b) => a + b, 0)
  const saturated =
    elements.length >= rules.densityCap ||
    (elements.length >= Math.min(40, rules.densityCap) &&
      (input.interactions >= rules.densityCap ||
        actionPressure >= rules.densityCap ||
        digital >= Math.max(8, rules.densityCap / 4)))
  const finalElements = saturated
    ? mutateElements(
        elements,
        input,
        rules,
        'sat',
        Math.min(elements.length, 2 + Math.floor((input.interactions + digital) % 7)),
      )
    : elements

  return {
    size: rules.size,
    background: rules.palette.bg,
    foreground: rules.palette.fg,
    opacity,
    elements: finalElements,
    saturated,
    structureSignature: structureSignature(finalElements),
  }
}
