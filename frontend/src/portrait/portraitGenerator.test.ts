import { describe, expect, it } from 'vitest'
import {
  createRng,
  generatePortrait,
  guestPortraitInput,
  type PortraitInput,
} from './portraitGenerator'
import { portraitRules } from './portraitRules'

function baseInput(overrides: Partial<PortraitInput> = {}): PortraitInput {
  return {
    seed: 42,
    countsByCategory: {
      EXHIBITION: 0,
      PERFORMANCE: 0,
      GAME: 0,
      WORKSHOP: 0,
      MEDIATOR_TOUR: 0,
    },
    countsByAction: {
      EVENT_FAVORITED: 0,
      EVENT_VIEWED: 0,
    },
    visits: 0,
    ...overrides,
  }
}

function sceneSignature(input: PortraitInput): string {
  return generatePortrait(input).structureSignature
}

describe('portraitGenerator', () => {
  it('is deterministic for the same input', () => {
    const input = baseInput({
      countsByCategory: { EXHIBITION: 2, PERFORMANCE: 1, GAME: 1 },
      countsByAction: { EVENT_FAVORITED: 1 },
    })
    const a = generatePortrait(input)
    const b = generatePortrait(input)
    expect(a).toEqual(b)
    expect(a.elements.map((el) => el.id)).toEqual(b.elements.map((el) => el.id))
    expect(a.structureSignature).toEqual(b.structureSignature)
  })

  it('reacts to category count changes with stable prior ids', () => {
    const before = generatePortrait(
      baseInput({
        countsByCategory: { EXHIBITION: 1, PERFORMANCE: 0 },
      }),
    )
    const after = generatePortrait(
      baseInput({
        countsByCategory: { EXHIBITION: 2, PERFORMANCE: 1 },
      }),
    )

    const beforeIds = before.elements.map((el) => el.id)
    const afterIds = after.elements.map((el) => el.id)

    expect(afterIds.length).toBeGreaterThan(beforeIds.length)
    for (const id of beforeIds) {
      if (id.startsWith('base-') || id.startsWith('fav-')) continue
      expect(afterIds).toContain(id)
    }

    const beforeExh0 = before.elements.find((el) => el.id === 'exhibition-0')
    const afterExh0 = after.elements.find((el) => el.id === 'exhibition-0')
    expect(beforeExh0).toBeDefined()
    expect(afterExh0).toEqual(beforeExh0)
  })

  it('uses different geometry for different seeds', () => {
    const a = generatePortrait(baseInput({ seed: 1, countsByCategory: { GAME: 3 } }))
    const b = generatePortrait(baseInput({ seed: 99, countsByCategory: { GAME: 3 } }))
    expect(a.structureSignature).not.toEqual(b.structureSignature)
  })

  it('guest portrait is stable empty white canvas (Stage 12)', () => {
    const a = generatePortrait(guestPortraitInput())
    const b = generatePortrait(guestPortraitInput())
    expect(a).toEqual(b)
    expect(a.elements.length).toBe(0)
    expect(a.background).toBe('#ffffff')
  })

  it('createRng is deterministic', () => {
    const a = createRng(123)
    const b = createRng(123)
    expect([a(), a(), a()]).toEqual([b(), b(), b()])
  })

  it('new profile without activity is also an empty canvas', () => {
    const guest = generatePortrait(guestPortraitInput())
    const personal = generatePortrait(baseInput({ seed: 99_001 }))
    expect(guest.elements.length).toBe(0)
    expect(personal.elements.length).toBe(0)
    // Empty scenes share the same empty signature regardless of seed.
    expect(personal.structureSignature).toEqual(guest.structureSignature)
  })

  it('first meaningful action creates visible elements from empty canvas', () => {
    const empty = generatePortrait(baseInput())
    expect(empty.elements.length).toBe(0)
    const afterFav = generatePortrait(baseInput({ countsByAction: { EVENT_FAVORITED: 1 } }))
    expect(afterFav.elements.length).toBeGreaterThan(0)
    expect(afterFav.structureSignature).not.toEqual(empty.structureSignature)
  })

  it('changes SVG scene for purpose with empty countsByCategory', () => {
    const empty = sceneSignature(baseInput())
    const purpose = sceneSignature(
      baseInput({
        countsByAction: { PURPOSE_SELECTED: 1 },
      }),
    )
    expect(purpose).not.toEqual(empty)
    expect(
      generatePortrait(baseInput({ countsByAction: { PURPOSE_SELECTED: 1 } })).elements.some((el) =>
        el.id.startsWith('purpose-'),
      ),
    ).toBe(true)
  })

  it('changes SVG scene for route, favorite, attended, visit, scan', () => {
    const empty = sceneSignature(baseInput())
    const route = sceneSignature(baseInput({ countsByAction: { ROUTE_SELECTED: 1 } }))
    const fav = sceneSignature(baseInput({ countsByAction: { EVENT_FAVORITED: 1 } }))
    const attended = sceneSignature(baseInput({ countsByAction: { EVENT_ATTENDED: 1 } }))
    const visit = sceneSignature(baseInput({ visits: 1 }))
    const scan = sceneSignature(baseInput({ countsByAction: { ARTWORK_SCANNED: 1 } }))
    expect(route).not.toEqual(empty)
    expect(fav).not.toEqual(empty)
    expect(attended).not.toEqual(empty)
    expect(visit).not.toEqual(empty)
    expect(scan).not.toEqual(empty)
  })

  it('favorite after purpose+route changes structure signature (DEF-02 regression)', () => {
    const route = baseInput({
      countsByAction: { PURPOSE_SELECTED: 1, ROUTE_SELECTED: 1 },
    })
    const afterFav = baseInput({
      countsByCategory: { EXHIBITION: 2 },
      countsByAction: {
        PURPOSE_SELECTED: 1,
        ROUTE_SELECTED: 1,
        EVENT_VIEWED: 1,
        EVENT_FAVORITED: 1,
      },
    })
    const before = generatePortrait(route)
    const after = generatePortrait(afterFav)
    expect(after.structureSignature).not.toEqual(before.structureSignature)
    expect(after.elements.some((el) => el.id.startsWith('fav-'))).toBe(true)
    // Geometry of at least one pre-existing id must also morph (favorite mutate).
    const beforeById = new Map(before.elements.map((el) => [el.id, el]))
    const mutated = after.elements.some((el) => {
      const prev = beforeById.get(el.id)
      return prev != null && JSON.stringify(prev) !== JSON.stringify(el)
    })
    expect(mutated).toBe(true)
  })

  it('unfavorite (EVENT_FAVORITED drop) changes structure', () => {
    const withFav = sceneSignature(
      baseInput({
        countsByAction: { PURPOSE_SELECTED: 1, ROUTE_SELECTED: 1, EVENT_FAVORITED: 1 },
      }),
    )
    const without = sceneSignature(
      baseInput({
        countsByAction: { PURPOSE_SELECTED: 1, ROUTE_SELECTED: 1, EVENT_FAVORITED: 0 },
      }),
    )
    expect(withFav).not.toEqual(without)
  })

  it('identical event re-send input does not change portrait', () => {
    const input = baseInput({
      countsByAction: {
        PURPOSE_SELECTED: 1,
        ROUTE_SELECTED: 1,
        EVENT_VIEWED: 2,
        EVENT_FAVORITED: 1,
      },
      countsByCategory: { EXHIBITION: 2 },
      visits: 1,
    })
    expect(generatePortrait(input)).toEqual(generatePortrait(input))
  })

  it('reload-stable: same action input yields identical scene', () => {
    const input = baseInput({
      countsByAction: {
        PURPOSE_SELECTED: 1,
        ROUTE_SELECTED: 1,
        EVENT_VIEWED: 2,
        ARTWORK_SCANNED: 1,
        EVENT_ATTENDED: 1,
      },
      visits: 1,
    })
    expect(generatePortrait(input)).toEqual(generatePortrait(input))
  })

  it('mutates existing elements at global density cap instead of growing forever', () => {
    const heavy = baseInput({
      countsByCategory: {
        EXHIBITION: 20,
        PERFORMANCE: 20,
        GAME: 20,
        WORKSHOP: 20,
        MEDIATOR_TOUR: 20,
      },
      countsByAction: {
        EVENT_ATTENDED: 5,
        EVENT_FAVORITED: 5,
        EVENT_REGISTERED: 5,
        ARTWORK_SCANNED: 5,
        PURPOSE_SELECTED: 3,
        ROUTE_SELECTED: 3,
      },
      visits: 10,
    })
    const scene = generatePortrait(heavy)
    expect(scene.elements.length).toBeLessThanOrEqual(portraitRules.densityCap)
  })

  it('layer saturation mutates rather than ignoring further pressure', () => {
    const mid = baseInput({
      countsByCategory: {
        EXHIBITION: 8,
        PERFORMANCE: 8,
        GAME: 8,
        WORKSHOP: 4,
        MEDIATOR_TOUR: 6,
      },
      countsByAction: {
        EVENT_FAVORITED: 2,
        EVENT_ATTENDED: 2,
        PURPOSE_SELECTED: 2,
        ROUTE_SELECTED: 2,
        ARTWORK_SCANNED: 3,
      },
      visits: 3,
    })
    const a = generatePortrait(mid)
    const heavier = {
      ...mid,
      countsByAction: {
        ...mid.countsByAction,
        EVENT_FAVORITED: 3,
        EVENT_ATTENDED: 4,
      },
      visits: 5,
    }
    const b = generatePortrait(heavier)
    expect(a.elements.length).toBeLessThanOrEqual(portraitRules.densityCap)
    expect(b.elements.length).toBeLessThanOrEqual(portraitRules.densityCap)
    expect(b.structureSignature).not.toEqual(a.structureSignature)
  })

  it('maps categories to intended form families', () => {
    const exhibition = generatePortrait(baseInput({ countsByCategory: { EXHIBITION: 2 } }))
    const performance = generatePortrait(baseInput({ countsByCategory: { PERFORMANCE: 2 } }))
    const game = generatePortrait(baseInput({ countsByCategory: { GAME: 2 } }))
    const workshop = generatePortrait(baseInput({ countsByCategory: { WORKSHOP: 2 } }))
    const tour = generatePortrait(baseInput({ countsByCategory: { MEDIATOR_TOUR: 2 } }))

    expect(exhibition.elements.some((el) => el.id.startsWith('exhibition-') && el.type === 'rect')).toBe(
      true,
    )
    expect(performance.elements.some((el) => el.id.startsWith('performance-') && el.type === 'line')).toBe(
      true,
    )
    expect(game.elements.some((el) => el.id.startsWith('game-') && el.type === 'path')).toBe(true)
    expect(workshop.elements.some((el) => el.id.startsWith('workshop-') && el.type === 'path')).toBe(
      true,
    )
    expect(tour.elements.some((el) => el.id.startsWith('mediator_tour-') && el.type === 'path')).toBe(
      true,
    )
  })
})
