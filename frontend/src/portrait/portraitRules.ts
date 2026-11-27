/**
 * Replaceable temporary monochrome portrait rules.
 * Designers can change geometry, palette, density and weights here without API changes.
 */

export type CategoryKind = 'rect' | 'line' | 'circle' | 'grid' | 'arrow'

export type CategoryRule = {
  kind: CategoryKind
  /** How strongly one category count contributes to element count. */
  weight: number
  max: number
}

export type PortraitRules = {
  size: number
  margin: number
  densityCap: number
  stroke: { thin: number; medium: number; thick: number }
  palette: { fg: string; bg: string }
  /** Local guest portrait before activation. */
  guestSeed: number
  categories: Record<string, CategoryRule>
  /** Favorites change composition moderately. */
  favoriteBoost: number
  /** Confirmed visits (Stage 5) change composition more strongly. No fake attendance. */
  visitBoost: number
  /** Layer budgets when countsByCategory is empty — actions still draw. */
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
  }
  /** Extra elements from non-category actions (views, scans, routes…). */
  actionExtras: Record<string, number>
}

export const portraitRules: PortraitRules = {
  size: 360,
  margin: 28,
  densityCap: 36,
  stroke: { thin: 1, medium: 1.6, thick: 2.4 },
  palette: { fg: '#000000', bg: '#ffffff' },
  guestSeed: 0x47455332, // "GES2"
  categories: {
    EXHIBITION: { kind: 'rect', weight: 1.2, max: 8 },
    PERFORMANCE: { kind: 'line', weight: 1.4, max: 8 },
    GAME: { kind: 'circle', weight: 1.5, max: 10 },
    WORKSHOP: { kind: 'grid', weight: 0.9, max: 4 },
    MEDIATOR_TOUR: { kind: 'arrow', weight: 1.1, max: 6 },
  },
  favoriteBoost: 0.55,
  visitBoost: 1.8,
  layers: {
    baseElements: 3,
    purposeLines: 2,
    routeArrows: 2,
    artworkDetails: 3,
    visitRects: 3,
    favoriteAccents: 2,
    registerExpressive: 2,
    attendedMajor: 3,
    viewSmall: 2,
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
    EVENT_FAVORITED: 0.3,
  },
}
