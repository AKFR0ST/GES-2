import { describe, expect, it } from 'vitest'
import { generateCanvas, type CanvasInput } from './canvasGenerator'

const base: CanvasInput = {
  seed: 0x47455332,
  interactions: 0,
  observedProfiles: 0,
  countsByCategory: {},
  countsByAction: {},
  estimatedTotalVisits: null,
}

describe('generateCanvas', () => {
  it('is deterministic for the same aggregate input', () => {
    const a = generateCanvas({
      ...base,
      interactions: 12,
      observedProfiles: 4,
      countsByCategory: { EXHIBITION: 6, GAME: 5 },
      countsByAction: { EVENT_VIEWED: 12 },
    })
    const b = generateCanvas({
      ...base,
      interactions: 12,
      observedProfiles: 4,
      countsByCategory: { EXHIBITION: 6, GAME: 5 },
      countsByAction: { EVENT_VIEWED: 12 },
    })
    expect(a).toEqual(b)
    expect(a.elements.length).toBeGreaterThan(0)
    expect(new Set(a.elements.map((el) => el.id)).size).toBe(a.elements.length)
  })

  it('keeps earlier element positions when counts grow', () => {
    const small = generateCanvas({
      ...base,
      interactions: 5,
      countsByCategory: { EXHIBITION: 3 },
      countsByAction: { EVENT_VIEWED: 5 },
    })
    const large = generateCanvas({
      ...base,
      interactions: 10,
      countsByCategory: { EXHIBITION: 6 },
      countsByAction: { EVENT_VIEWED: 10 },
    })
    const first = small.elements[0]
    const match = large.elements.find((el) => el.id === first.id)
    expect(match).toEqual(first)
  })

  it('does not treat null visits as physical attendance boost', () => {
    const without = generateCanvas({
      ...base,
      interactions: 8,
      countsByCategory: { PERFORMANCE: 5 },
      countsByAction: { EVENT_VIEWED: 8 },
      estimatedTotalVisits: null,
    })
    const zero = generateCanvas({
      ...base,
      interactions: 8,
      countsByCategory: { PERFORMANCE: 5 },
      countsByAction: { EVENT_VIEWED: 8 },
      estimatedTotalVisits: 0,
    })
    expect(without).toEqual(zero)
  })

  it('caps element count', () => {
    const scene = generateCanvas({
      ...base,
      interactions: 500,
      observedProfiles: 80,
      countsByCategory: {
        EXHIBITION: 100,
        PERFORMANCE: 100,
        GAME: 100,
        WORKSHOP: 100,
        MEDIATOR_TOUR: 100,
      },
      countsByAction: { EVENT_VIEWED: 500 },
      estimatedTotalVisits: 200,
    })
    expect(scene.elements.length).toBeLessThanOrEqual(64)
  })
})
