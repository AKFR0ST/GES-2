import { describe, expect, it } from 'vitest'
import { generateCanvas, type CanvasInput } from './canvasGenerator'
import { canvasRules } from './canvasRules'

const base: CanvasInput = {
  seed: 0x47455332,
  interactions: 0,
  observedProfiles: 0,
  countsByCategory: {},
  countsByAction: {},
  estimatedTotalVisits: null,
  observedDigitalVisits: 0,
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
    expect(a.structureSignature).toBeTruthy()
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
    expect(scene.elements.length).toBeLessThanOrEqual(canvasRules.densityCap)
    expect(scene.saturated).toBe(true)
  })

  it('sensor counters alone produce a non-empty canvas', () => {
    const scene = generateCanvas({
      ...base,
      interactions: 0,
      estimatedTotalVisits: 120,
    })
    expect(scene.elements.length).toBeGreaterThan(2)
    expect(scene.elements.some((el) => el.id.startsWith('c-sensor-'))).toBe(true)
  })

  it('digital visits alone produce a non-empty canvas without sensor mixing', () => {
    const scene = generateCanvas({
      ...base,
      interactions: 0,
      observedDigitalVisits: 3,
      estimatedTotalVisits: null,
    })
    expect(scene.elements.length).toBeGreaterThan(2)
    expect(scene.elements.some((el) => el.id.startsWith('c-digital-'))).toBe(true)
    expect(scene.elements.every((el) => !el.id.startsWith('c-sensor-'))).toBe(true)
  })

  it('digital visits change opacity separately from sensor entrances', () => {
    const none = generateCanvas({
      ...base,
      interactions: 4,
      countsByCategory: { EXHIBITION: 3 },
      observedDigitalVisits: 0,
      estimatedTotalVisits: null,
    })
    const digital = generateCanvas({
      ...base,
      interactions: 4,
      countsByCategory: { EXHIBITION: 3 },
      observedDigitalVisits: 6,
      estimatedTotalVisits: null,
    })
    const sensor = generateCanvas({
      ...base,
      interactions: 4,
      countsByCategory: { EXHIBITION: 3 },
      observedDigitalVisits: 0,
      estimatedTotalVisits: 6,
    })
    expect(digital.opacity).toBeGreaterThan(none.opacity)
    expect(digital.opacity).not.toBe(sensor.opacity)
  })

  it('at saturation mutates on revision without reshuffling ids every poll', () => {
    const heavy = {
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
      countsByAction: { EVENT_VIEWED: 500, EVENT_ATTENDED: 20 },
      estimatedTotalVisits: 200,
    }
    const a = generateCanvas({ ...heavy, revision: 'rev-a' })
    const b = generateCanvas({ ...heavy, revision: 'rev-a' })
    const c = generateCanvas({ ...heavy, revision: 'rev-b' })
    expect(a).toEqual(b)
    expect(a.elements.map((el) => el.id)).toEqual(c.elements.map((el) => el.id))
    expect(a.elements).not.toEqual(c.elements)
    expect(a.structureSignature).not.toBe(c.structureSignature)
  })

  it('single-category activity at category cap mutates on new revision', () => {
    const baseCat = {
      ...base,
      interactions: 40,
      observedProfiles: 10,
      countsByCategory: { EXHIBITION: 80 },
      countsByAction: { EVENT_VIEWED: 40 },
    }
    const a = generateCanvas({ ...baseCat, revision: 'cat-a' })
    const b = generateCanvas({ ...baseCat, revision: 'cat-b' })
    expect(a.elements.some((el) => el.id.startsWith('c-exhibition-'))).toBe(true)
    expect(a.structureSignature).not.toBe(b.structureSignature)
  })

  it('unchanged revision yields identical scene', () => {
    const input = {
      ...base,
      interactions: 20,
      countsByCategory: { GAME: 8 },
      countsByAction: { EVENT_VIEWED: 20 },
      observedDigitalVisits: 2,
      revision: 'same',
    }
    expect(generateCanvas(input)).toEqual(generateCanvas(input))
  })
})
