import { buildPosterSvgString, type PosterScene } from './buildPosterSvg'
import { posterFilename, type PosterKind } from './posterMeta'

/**
 * SVG → PNG via XMLSerializer + Canvas.
 * Mobile Safari can reject toBlob or share; callers fall back to download / message.
 */
export async function exportPosterPng(
  scene: PosterScene,
  kind: PosterKind,
  isoDate: string,
): Promise<{ blob: Blob; filename: string }> {
  const svgMarkup = buildPosterSvgString(scene, kind, isoDate)
  const blob = await svgMarkupToPngBlob(svgMarkup)
  return { blob, filename: posterFilename(kind, isoDate) }
}

export async function svgMarkupToPngBlob(svgMarkup: string, scale = 2): Promise<Blob> {
  const parser = new DOMParser()
  const doc = parser.parseFromString(svgMarkup, 'image/svg+xml')
  const svgEl = doc.documentElement
  if (!(svgEl instanceof SVGElement) || svgEl.querySelector('parsererror')) {
    throw new Error('Не удалось разобрать SVG постера')
  }

  // XMLSerializer path required by Stage 7 — not a data-URL shortcut alone.
  const serialized = new XMLSerializer().serializeToString(svgEl)
  const svgBlob = new Blob([serialized], { type: 'image/svg+xml;charset=utf-8' })
  const url = URL.createObjectURL(svgBlob)

  try {
    const image = await loadImage(url)
    const width = Math.max(1, Math.round((image.naturalWidth || 640) * scale))
    const height = Math.max(1, Math.round((image.naturalHeight || 640) * scale))
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d')
    if (!ctx) {
      throw new Error('Canvas 2D недоступен в этом браузере')
    }
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, width, height)
    ctx.drawImage(image, 0, 0, width, height)

    const png = await canvasToBlob(canvas)
    if (!png) {
      throw new Error('toBlob недоступен — сохраните скриншот вручную')
    }
    return png
  } finally {
    URL.revokeObjectURL(url)
  }
}

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error('Не удалось отрисовать SVG (часто на старых мобильных браузерах)'))
    image.src = url
  })
}

function canvasToBlob(canvas: HTMLCanvasElement): Promise<Blob | null> {
  return new Promise((resolve) => {
    if (canvas.toBlob) {
      canvas.toBlob((blob) => resolve(blob), 'image/png')
      return
    }
    try {
      const dataUrl = canvas.toDataURL('image/png')
      const comma = dataUrl.indexOf(',')
      const binary = atob(dataUrl.slice(comma + 1))
      const bytes = new Uint8Array(binary.length)
      for (let i = 0; i < binary.length; i += 1) {
        bytes[i] = binary.charCodeAt(i)
      }
      resolve(new Blob([bytes], { type: 'image/png' }))
    } catch {
      resolve(null)
    }
  })
}
