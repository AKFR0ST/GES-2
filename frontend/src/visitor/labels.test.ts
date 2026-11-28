import { describe, expect, it } from 'vitest'
import {
  publicEventTags,
  sanitizeRecommendationNote,
  sanitizeRecommendationReason,
} from './labels'

describe('visitor copy helpers', () => {
  it('strips internal English tags from event tags', () => {
    expect(publicEventTags(['light', 'installation', 'paper', 'семейный'])).toEqual([
      'семейный',
    ])
  })

  it('removes quoted internal tags from recommendation reasons', () => {
    const raw =
      'Потому что совпадает с вашими интересами («light»); близко к выбранным сценариям визита.'
    const clean = sanitizeRecommendationReason(raw)
    expect(clean.toLowerCase()).not.toContain('light')
    expect(clean).toMatch(/интересам|сценари/i)
  })

  it('softens recommendation notes', () => {
    const note = sanitizeRecommendationNote(
      'Персональные рекомендации по вашим действиям. Не претендуют на знание всей аудитории ГЭС-2.',
    )
    expect(note.toLowerCase()).not.toContain('не претендуют на знание')
  })
})
