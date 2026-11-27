import type { SvgPrimitive } from '../portrait/svgPrimitives'
import { posterCaption, type PosterKind } from './posterMeta'

const CAPTION_BAND = 56

function escapeXml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function primitiveToMarkup(el: SvgPrimitive, stroke: string): string {
  const opacity = el.opacity ?? 1
  switch (el.type) {
    case 'rect':
      return `<rect x="${el.x}" y="${el.y}" width="${el.width}" height="${el.height}" fill="${el.fill}" stroke="${stroke}" stroke-width="${el.strokeWidth}" opacity="${opacity}"/>`
    case 'line':
      return `<line x1="${el.x1}" y1="${el.y1}" x2="${el.x2}" y2="${el.y2}" stroke="${stroke}" stroke-width="${el.strokeWidth}" opacity="${opacity}"/>`
    case 'circle':
      return `<circle cx="${el.cx}" cy="${el.cy}" r="${el.r}" fill="${el.fill}" stroke="${stroke}" stroke-width="${el.strokeWidth}" opacity="${opacity}"/>`
    case 'path':
      return `<path d="${el.d}" fill="${el.fill}" stroke="${stroke}" stroke-width="${el.strokeWidth}" opacity="${opacity}"/>`
  }
}

export type PosterScene = {
  size: number
  background: string
  foreground: string
  opacity?: number
  elements: SvgPrimitive[]
}

/**
 * Build a self-contained SVG string for PNG export.
 * Caption band only — no visitor IDs, emails, seeds, or contact fields.
 */
export function buildPosterSvgString(
  scene: PosterScene,
  kind: PosterKind,
  isoDate: string,
): string {
  const size = scene.size
  const totalH = size + CAPTION_BAND
  const caption = escapeXml(posterCaption(kind, isoDate))
  const stroke = scene.foreground
  const opacity = scene.opacity ?? 1
  const body = scene.elements.map((el) => primitiveToMarkup(el, stroke)).join('')
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${totalH}" viewBox="0 0 ${size} ${totalH}">`,
    `<rect x="0" y="0" width="${size}" height="${totalH}" fill="${scene.background}"/>`,
    `<g opacity="${opacity}">${body}</g>`,
    `<rect x="0" y="${size}" width="${size}" height="${CAPTION_BAND}" fill="${scene.background}" stroke="${stroke}" stroke-width="1"/>`,
    `<text x="${size / 2}" y="${size + 34}" text-anchor="middle" font-family="Helvetica Neue, Helvetica, Arial, sans-serif" font-size="14" fill="${stroke}">${caption}</text>`,
    `</svg>`,
  ].join('')
}

export { CAPTION_BAND }
