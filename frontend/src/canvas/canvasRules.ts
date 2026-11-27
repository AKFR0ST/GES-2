/**
 * Collective canvas composition rules — separate from personal portrait,
 * same monochrome language and category→shape mapping.
 */

import type { CategoryKind } from '../portrait/portraitRules'

export type CanvasCategoryRule = {
  kind: CategoryKind
  weight: number
  max: number
}

export type CanvasRules = {
  size: number
  margin: number
  densityCap: number
  stroke: { thin: number; medium: number; thick: number }
  palette: { fg: string; bg: string }
  /** Base opacity floor; interactions raise saturation/opacity toward 1. */
  opacityFloor: number
  /** How strongly total interactions raise density. */
  interactionDensity: number
  /**
   * Reserved for Stage 5 counter import. Must not invent physical visits now;
   * only applied when estimatedTotalVisits is a positive number from the API.
   */
  visitDensity: number
  categories: Record<string, CanvasCategoryRule>
  actionExtras: Record<string, number>
}

export const canvasRules: CanvasRules = {
  size: 720,
  margin: 48,
  // Practical cap at/under sum of per-category maxes so saturation mutations can fire.
  densityCap: 48,
  stroke: { thin: 1.2, medium: 1.8, thick: 2.6 },
  palette: { fg: '#000000', bg: '#ffffff' },
  opacityFloor: 0.35,
  interactionDensity: 0.45,
  visitDensity: 0.9,
  categories: {
    EXHIBITION: { kind: 'rect', weight: 1.1, max: 14 },
    PERFORMANCE: { kind: 'line', weight: 1.3, max: 14 },
    GAME: { kind: 'circle', weight: 1.4, max: 16 },
    WORKSHOP: { kind: 'grid', weight: 0.85, max: 8 },
    MEDIATOR_TOUR: { kind: 'arrow', weight: 1.0, max: 10 },
    OTHER: { kind: 'line', weight: 0.7, max: 8 },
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
