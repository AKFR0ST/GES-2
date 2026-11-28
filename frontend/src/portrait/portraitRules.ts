/**
 * Replaceable temporary monochrome portrait rules (GES-2 B/W).
 * Designers can change geometry, palette, density and weights here without API changes.
 */

export type CategoryKind =
  | 'rect'
  | 'line'
  | 'circle'
  | 'grid'
  | 'arrow'
  | 'hatch'
  | 'dots'

export type CategoryRule = {
  kind: CategoryKind
  /** How strongly one category count contributes to element count. */
  weight: number
  max: number
  /** Prefer filled shapes for this category (composition accent). */
  fillBias?: number
}

export type PortraitRules = {
  size: number
  margin: number
  /** Global complexity cap — beyond this, mutate existing elements. */
  densityCap: number
  stroke: { thin: number; medium: number; thick: number; heavy: number }
  palette: { fg: string; bg: string }
  /** Local guest portrait before activation. */
  guestSeed: number
  /**
   * Composition layout: asymmetry and limited visual centers.
   * Values are fractions of the drawable area (after margin).
   */
  composition: {
    /** Shift dominant mass toward this x fraction (0–1). */
    dominantBiasX: number
    /** Primary visual center (0–1). */
    centerA: { x: number; y: number }
    /** Secondary visual center (0–1); quieter. */
    centerB: { x: number; y: number }
    /** Reserved negative-space corner (elements avoid when possible). */
    negativeSpace: { x: number; y: number; w: number; h: number }
  }
  categories: Record<string, CategoryRule>
  /** Favorites change composition moderately. */
  favoriteBoost: number
  /** Confirmed visits (Stage 5) change composition more strongly. No fake attendance. */
  visitBoost: number
  /** Layer budgets — actions draw even when countsByCategory is empty. */
  layers: {
    baseElements: number
    purposeLines: number
    routeArrows: number
    artworkDetails: number
    visitRects: number
    favoriteAccents: number
    registerExpressive: number
    attendedMajor: number
    viewSmall: number
    /** Extra texture/hatch marks from workshops + scans. */
    textureMarks: number
  }
  /** Soft extras folded into category weights when categories are non-zero. */
  actionExtras: Record<string, number>
}

export const portraitRules: PortraitRules = {
  size: 360,
  margin: 32,
  densityCap: 36,
  stroke: { thin: 0.9, medium: 1.6, thick: 2.6, heavy: 3.4 },
  palette: { fg: '#000000', bg: '#ffffff' },
  guestSeed: 0x47455332, // "GES2"
  composition: {
    dominantBiasX: 0.38,
    centerA: { x: 0.36, y: 0.42 },
    centerB: { x: 0.72, y: 0.68 },
    negativeSpace: { x: 0.62, y: 0.08, w: 0.3, h: 0.28 },
  },
  categories: {
    // exhibitions → rectangles / planes
    EXHIBITION: { kind: 'rect', weight: 1.25, max: 7, fillBias: 0.45 },
    // performances → expressive diagonals
    PERFORMANCE: { kind: 'line', weight: 1.45, max: 7, fillBias: 0 },
    // games → circles / repeated dots
    GAME: { kind: 'dots', weight: 1.55, max: 8, fillBias: 0.55 },
    // workshops → grids / textures
    WORKSHOP: { kind: 'hatch', weight: 1.0, max: 5, fillBias: 0 },
    // mediator tours → lines / arrows
    MEDIATOR_TOUR: { kind: 'arrow', weight: 1.15, max: 5, fillBias: 0 },
  },
  favoriteBoost: 0.65,
  visitBoost: 1.8,
  layers: {
    /** Stage 12: empty white canvas until the first meaningful action. */
    baseElements: 0,
    purposeLines: 2,
    routeArrows: 2,
    artworkDetails: 3,
    visitRects: 3,
    favoriteAccents: 3,
    registerExpressive: 2,
    attendedMajor: 3,
    viewSmall: 2,
    textureMarks: 3,
  },
  actionExtras: {
    EVENT_VIEWED: 0.15,
    EVENT_REGISTERED: 0.35,
    EVENT_PURCHASE_INTENT: 0.35,
    EVENT_ATTENDED: 0.9,
    ARTWORK_VIEWED: 0.1,
    ARTWORK_SCANNED: 0.4,
    PURPOSE_SELECTED: 0.2,
    ROUTE_SELECTED: 0.25,
    PORTRAIT_SHARED: 0.2,
    EVENT_FAVORITED: 0.35,
  },
}
