import { POSTER_BRAND } from './posterMeta'

export type ShareResult = 'shared' | 'downloaded' | 'cancelled'

/**
 * Prefer Web Share API with file when available; otherwise trigger a download.
 * iOS Safari often supports share with files only on HTTPS / installed context.
 */
export async function shareOrDownloadPng(
  blob: Blob,
  filename: string,
): Promise<ShareResult> {
  const file = new File([blob], filename, { type: 'image/png' })

  if (canShareFiles(file)) {
    try {
      await navigator.share({
        files: [file],
        title: POSTER_BRAND,
        text: POSTER_BRAND,
      })
      return 'shared'
    } catch (err) {
      if (isAbortError(err)) return 'cancelled'
      // Fall through to download when share rejects (e.g. permission / unsupported file).
    }
  }

  downloadBlob(blob, filename)
  return 'downloaded'
}

export function canShareFiles(file: File): boolean {
  if (typeof navigator === 'undefined' || typeof navigator.share !== 'function') {
    return false
  }
  if (typeof navigator.canShare !== 'function') {
    return false
  }
  try {
    return navigator.canShare({ files: [file] })
  } catch {
    return false
  }
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.rel = 'noopener'
  a.style.display = 'none'
  document.body.appendChild(a)
  a.click()
  a.remove()
  // Delay revoke so mobile Safari can start the download.
  window.setTimeout(() => URL.revokeObjectURL(url), 1500)
}

function isAbortError(err: unknown): boolean {
  return (
    err instanceof DOMException &&
    (err.name === 'AbortError' || err.name === 'NotAllowedError')
  )
}
