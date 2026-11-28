import { describe, expect, it } from 'vitest'
import { buildPosterSvgString } from './buildPosterSvg'
import {
  formatPosterDateRu,
  posterCaption,
  posterFilename,
  POSTER_BRAND,
} from './posterMeta'

describe('posterMeta', () => {
  it('formats Moscow calendar date without inventing personal fields', () => {
    expect(formatPosterDateRu('2026-11-27')).toMatch(/2026/)
    expect(posterCaption('collective', '2026-11-27')).toContain(POSTER_BRAND)
    expect(posterCaption('personal', '2026-11-27')).toContain('личный')
    expect(posterFilename('collective', '2026-11-27')).toBe('ges2-canvas-2026-11-27.png')
  })

  it('SVG poster omits ids emails and seeds and frames composition', () => {
    const svg = buildPosterSvgString(
      {
        size: 100,
        background: '#fff',
        foreground: '#000',
        demoLabeled: true,
        elements: [
          {
            type: 'rect',
            id: 'r1',
            x: 10,
            y: 10,
            width: 20,
            height: 20,
            fill: 'none',
            strokeWidth: 1,
          },
        ],
      },
      'collective',
      '2026-11-27',
    )
    expect(svg).toContain(POSTER_BRAND)
    expect(svg).toContain('Коллективный холст')
    expect(svg).toContain('DEMO')
    expect(svg).toContain('viewBox="0 0 156 228"')
    expect(svg.toLowerCase()).not.toContain('visitor')
    expect(svg.toLowerCase()).not.toContain('email')
    expect(svg).not.toContain('@')
    expect(svg).not.toMatch(/seed\s*=/i)
    expect(svg).not.toMatch(/[0-9a-f]{8}-[0-9a-f]{4}-/i)
  })
})
