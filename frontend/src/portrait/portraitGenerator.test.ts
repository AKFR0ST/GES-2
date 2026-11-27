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
  const scene = generatePortrait(input)
  return scene.elements
    .map((el) => {
      if (el.type === 'rect') {
        return `${el.id}:${el.type}:${el.width.toFixed(2)}:${el.strokeWidth}`
      }
      if (el.type === 'circle') {
        return `${el.id}:${el.type}:${el.r.toFixed(2)}:${el.strokeWidth}`
      }
      if (el.type === 'line') {
        return `${el.id}:${el.type}:${el.x1.toFixed(1)}:${el.strokeWidth}`
      }
      return `${el.id}:${el.type}:${el.strokeWidth}`
    })
    .join('|')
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
      if (id.startsWith('base-')) continue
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
    expect(a.elements).not.toEqual(b.elements)
  })

  it('guest portrait is stable', () => {
    const a = generatePortrait(guestPortraitInput())
    const b = generatePortrait(guestPortraitInput())
    expect(a).toEqual(b)
    expect(a.elements.length).toBeGreaterThan(0)
  })

  it('createRng is deterministic', () => {
    const a = createRng(123)
    const b = createRng(123)
    expect([a(), a(), a()]).toEqual([b(), b(), b()])
  })

  it('changes SVG scene for purpose with empty countsByCategory', () => {
    const empty = sceneSignature(baseInput())
    const purpose = sceneSignature(
      baseInput({
        countsByAction: { PURPOSE_SELECTED: 1 },
      }),
    )
    expect(purpose).not.toEqual(empty)
    expect(generatePortrait(baseInput({ countsByAction: { PURPOSE_SELECTED: 1 } })).elements.some((el) =>
      el.id.startsWith('purpose-'),
    )).toBe(true)
  })

  it('changes SVG scene for route, favorite, attended with empty categories', () => {
    const empty = sceneSignature(baseInput())
    const route = sceneSignature(baseInput({ countsByAction: { ROUTE_SELECTED: 1 } }))
    const fav = sceneSignature(baseInput({ countsByAction: { EVENT_FAVORITED: 1 } }))
    const attended = sceneSignature(baseInput({ countsByAction: { EVENT_ATTENDED: 1 } }))
    const visit = sceneSignature(baseInput({ visits: 1 }))
    expect(route).not.toEqual(empty)
    expect(fav).not.toEqual(empty)
    expect(attended).not.toEqual(empty)
    expect(visit).not.toEqual(empty)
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

  it('mutates existing elements at density cap instead of growing forever', () => {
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
})
