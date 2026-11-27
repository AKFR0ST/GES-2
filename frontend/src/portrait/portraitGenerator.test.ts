import { describe, expect, it } from 'vitest'
import {
  createRng,
  generatePortrait,
  guestPortraitInput,
  type PortraitInput,
} from './portraitGenerator'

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
})
