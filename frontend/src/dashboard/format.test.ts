import { describe, expect, it } from 'vitest'
import { fmt, fmtShare, fmtShareWithDenom } from './format'

describe('dashboard formatting', () => {
  it('treats null coverage as unavailable not zero', () => {
    expect(fmtShare(null)).toBe('н/д')
    expect(fmtShare(undefined)).toBe('н/д')
    expect(fmt(null)).toBe('н/д')
  })

  it('formats ratios without clamping anomalies', () => {
    expect(fmtShare(1.25)).toContain('125')
  })

  it('shows explicit denominator for shares', () => {
    expect(fmtShareWithDenom(0.25, 1, 4, 'визитов')).toContain('1/4')
    expect(fmtShareWithDenom(null, 0, 0, 'визитов')).toBe('н/д')
    expect(fmtShareWithDenom(0.5, 1, 0, 'визитов')).toBe('н/д')
  })
})
