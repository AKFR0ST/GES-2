import type { SvgPrimitive } from '../portrait/svgPrimitives'
import { posterCaption, type PosterKind } from './posterMeta'

/** Outer poster margins around the composition. */
const MARGIN = 28
const CAPTION_BAND = 72
const TITLE_SIZE = 15
const META_SIZE = 12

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
  /** When true, caption marks DEMO (jury simulation / synthetic) — no PII. */
  demoLabeled?: boolean
}

/**
 * Build a self-contained SVG string for PNG export.
 * Poster framing: title, date, GES-2 credit, composition with margins.
 * No visitor IDs, emails, seeds, UUIDs, or geo.
 */
export function buildPosterSvgString(
  scene: PosterScene,
  kind: PosterKind,
  isoDate: string,
): string {
  const art = scene.size
  const width = art + MARGIN * 2
  const height = art + MARGIN * 2 + CAPTION_BAND
  const caption = escapeXml(posterCaption(kind, isoDate))
  const demoNote = scene.demoLabeled ? escapeXml(' · DEMO') : ''
  const stroke = scene.foreground
  const opacity = scene.opacity ?? 1
  const body = scene.elements.map((el) => primitiveToMarkup(el, stroke)).join('')
  const title =
    kind === 'collective' ? 'Коллективный холст' : 'Личный портрет'
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">`,
    `<rect x="0" y="0" width="${width}" height="${height}" fill="${scene.background}"/>`,
    `<rect x="${MARGIN}" y="${MARGIN}" width="${art}" height="${art}" fill="${scene.background}" stroke="${stroke}" stroke-width="1"/>`,
    `<g transform="translate(${MARGIN}, ${MARGIN})" opacity="${opacity}">${body}</g>`,
    `<text x="${width / 2}" y="${art + MARGIN * 2 + 26}" text-anchor="middle" font-family="Helvetica Neue, Helvetica, Arial, sans-serif" font-size="${TITLE_SIZE}" font-weight="600" fill="${stroke}">${escapeXml(title)}${demoNote}</text>`,
    `<text x="${width / 2}" y="${art + MARGIN * 2 + 48}" text-anchor="middle" font-family="Helvetica Neue, Helvetica, Arial, sans-serif" font-size="${META_SIZE}" fill="${stroke}">${caption}</text>`,
    `</svg>`,
  ].join('')
}

export { CAPTION_BAND, MARGIN }
