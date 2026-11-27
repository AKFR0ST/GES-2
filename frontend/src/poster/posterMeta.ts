/** Caption and filename helpers for Stage 7 posters — no IDs, emails, or contacts. */

export const POSTER_BRAND = 'GES-2 — Живой портрет'

export type PosterKind = 'personal' | 'collective'

export function formatPosterDateRu(isoDate: string): string {
  const [y, m, d] = isoDate.split('-').map(Number)
  if (!y || !m || !d) return isoDate
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('ru-RU', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  })
}

export function posterCaption(kind: PosterKind, isoDate: string): string {
  const day = formatPosterDateRu(isoDate)
  if (kind === 'collective') {
    return `${POSTER_BRAND} · коллективный день · ${day}`
  }
  return `${POSTER_BRAND} · личный портрет · ${day}`
}

export function posterFilename(kind: PosterKind, isoDate: string): string {
  const safe = isoDate.replace(/[^\d-]/g, '')
  return kind === 'collective'
    ? `ges2-canvas-${safe}.png`
    : `ges2-portrait-${safe}.png`
}

/** Moscow calendar date YYYY-MM-DD for “today” posters. */
export function moscowTodayIso(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Moscow',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date())
}
