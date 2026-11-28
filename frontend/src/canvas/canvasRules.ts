/**
 * Collective canvas composition rules — Stage 11.3 monochrome language at installation scale.
 * Same category→shape mapping as personal portraits; different size, density, and structure.
 */

import type { CategoryKind } from '../portrait/portraitRules'
import type { CompositionGuide } from '../portrait/svgPrimitives'

export type CanvasCategoryRule = {
  kind: CategoryKind
  weight: number
  max: number
  fillBias?: number
}

export type CanvasRules = {
  size: number
  margin: number
  densityCap: number
  stroke: { thin: number; medium: number; thick: number }
  palette: { fg: string; bg: string }
  /** Base opacity floor; interactions / digital visits raise saturation toward 1. */
  opacityFloor: number
  /** How strongly total interactions raise density. */
  interactionDensity: number
  /**
   * Sensor counter entrances only — applied when estimatedTotalVisits is a positive API number.
   * Never treat digital visits as this boost.
   */
  visitDensity: number
  /** Observed digital visits (incl. DEMO_SIMULATED in ARTIFICIAL mode) — separate from sensors. */
  digitalVisitDensity: number
  /** Asymmetry / dual centers — shared language with portraitRules.composition, wider field. */
  composition: CompositionGuide
  categories: Record<string, CanvasCategoryRule>
  actionExtras: Record<string, number>
}

export const canvasRules: CanvasRules = {
  size: 960,
  margin: 56,
  // Practical cap at/under sum of per-category maxes so saturation mutations can fire.
  densityCap: 56,
  stroke: { thin: 1.4, medium: 2.2, thick: 3.2 },
  palette: { fg: '#000000', bg: '#ffffff' },
  opacityFloor: 0.38,
  interactionDensity: 0.5,
  visitDensity: 0.9,
  digitalVisitDensity: 1.35,
  composition: {
    // Installation-scale dual centers + reserved quiet corner (not a random pile).
    dominantBiasX: 0.34,
    centerA: { x: 0.32, y: 0.4 },
    centerB: { x: 0.7, y: 0.66 },
    negativeSpace: { x: 0.58, y: 0.06, w: 0.34, h: 0.26 },
  },
  categories: {
    EXHIBITION: { kind: 'rect', weight: 1.15, max: 16, fillBias: 0.4 },
    PERFORMANCE: { kind: 'line', weight: 1.35, max: 16, fillBias: 0 },
    GAME: { kind: 'dots', weight: 1.45, max: 18, fillBias: 0.5 },
    WORKSHOP: { kind: 'hatch', weight: 0.95, max: 10, fillBias: 0 },
    MEDIATOR_TOUR: { kind: 'arrow', weight: 1.05, max: 12, fillBias: 0 },
    OTHER: { kind: 'line', weight: 0.7, max: 8, fillBias: 0 },
  },
  actionExtras: {
    EVENT_VIEWED: 0.12,
    EVENT_FAVORITED: 0.2,
    EVENT_REGISTERED: 0.28,
    EVENT_PURCHASE_INTENT: 0.28,
    EVENT_ATTENDED: 0.55,
    ARTWORK_VIEWED: 0.1,
    ARTWORK_SCANNED: 0.35,
    PURPOSE_SELECTED: 0.15,
    ROUTE_SELECTED: 0.2,
    PORTRAIT_SHARED: 0.18,
  },
}
