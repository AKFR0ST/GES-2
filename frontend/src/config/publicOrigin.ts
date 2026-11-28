/**
 * Public HTTPS origin for visitor QR links on the live canvas.
 * Prefer VITE_PUBLIC_APP_ORIGIN (no trailing slash). Falls back to window.location.origin
 * in the browser, then a documented VPS default for offline/build-time QR generation.
 */
const DEFAULT_PUBLIC_ORIGIN = 'https://ges2.95-56-251-100.sslip.io'

export function publicAppOrigin(): string {
  const fromEnv = import.meta.env.VITE_PUBLIC_APP_ORIGIN?.trim()
  if (fromEnv) return fromEnv.replace(/\/$/, '')
  if (typeof window !== 'undefined' && window.location?.origin) {
    return window.location.origin.replace(/\/$/, '')
  }
  return DEFAULT_PUBLIC_ORIGIN
}

/** Absolute HTTPS URL to the visitor app — no passwords, tokens, or visitor ids. */
export function publicVisitorAppUrl(): string {
  return `${publicAppOrigin()}/app`
}
