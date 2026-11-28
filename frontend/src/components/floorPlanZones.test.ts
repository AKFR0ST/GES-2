import { describe, expect, it } from 'vitest'
import {
  OFFICIAL_FLOOR_LABELS,
  OFFICIAL_FLOOR_PLAN_URL,
  OFFICIAL_FLOOR_PLAN_ZONES,
  officialFloorPlanUrl,
  zonesForFloor,
} from './floorPlanZones'

describe('floorPlanZones', () => {
  it('keeps official room count and unique anchors', () => {
    expect(OFFICIAL_FLOOR_PLAN_ZONES).toHaveLength(21)
    const ids = OFFICIAL_FLOOR_PLAN_ZONES.map((z) => z.id)
    expect(new Set(ids).size).toBe(21)
  })

  it('builds deep links without inventing paths', () => {
    expect(officialFloorPlanUrl()).toBe(OFFICIAL_FLOOR_PLAN_URL)
    expect(officialFloorPlanUrl('galleries')).toBe(`${OFFICIAL_FLOOR_PLAN_URL}#galleries`)
  })

  it('filters by published floor labels', () => {
    expect(OFFICIAL_FLOOR_LABELS.length).toBeGreaterThanOrEqual(5)
    const firstFloor = zonesForFloor('1 этаж')
    expect(firstFloor.every((z) => z.floorLabel === '1 этаж')).toBe(true)
    expect(firstFloor.some((z) => z.id === 'hall')).toBe(true)
    expect(zonesForFloor('all')).toHaveLength(21)
  })
})
