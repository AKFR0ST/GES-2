export const EVENT_CATEGORIES = [
  'EXHIBITION',
  'PERFORMANCE',
  'GAME',
  'WORKSHOP',
  'MEDIATOR_TOUR',
] as const

export type EventCategory = (typeof EVENT_CATEGORIES)[number]

export const CATEGORY_LABELS: Record<string, string> = {
  EXHIBITION: 'Выставки',
  PERFORMANCE: 'Перформансы',
  GAME: 'Игры',
  WORKSHOP: 'Воркшопы',
  MEDIATOR_TOUR: 'Медиаторские туры',
  OTHER: 'Другое',
}

export const VISIT_PURPOSES = [
  'ART',
  'LEISURE',
  'WORK',
  'SOCIAL',
  'EVENT',
  'OTHER',
] as const

export type VisitPurpose = (typeof VISIT_PURPOSES)[number]

export const PURPOSE_LABELS: Record<VisitPurpose | 'UNKNOWN', string> = {
  ART: 'Искусство',
  LEISURE: 'Досуг',
  WORK: 'Работа',
  SOCIAL: 'Общение',
  EVENT: 'Событие',
  OTHER: 'Другое',
  UNKNOWN: 'Не указано',
}

export const CONSENT_LABELS: Record<string, string> = {
  PERSONALIZATION: 'Персонализация',
  GEOLOCATION: 'Геолокация',
  MARKETING: 'Подписка на подборки',
  PERSONAL_DATA: 'Персональные данные',
}

export function consentLabel(type: string): string {
  return CONSENT_LABELS[type] ?? type
}

export function purposeLabel(purpose: string | null | undefined): string {
  if (!purpose) return PURPOSE_LABELS.UNKNOWN
  return PURPOSE_LABELS[purpose as VisitPurpose | 'UNKNOWN'] ?? purpose
}

export function categoryLabel(category: string): string {
  return CATEGORY_LABELS[category] ?? category
}

export function formatPrice(price: number | null): string {
  if (price == null) return 'Цена не указана'
  if (price === 0) return 'Бесплатно'
  return `${price.toLocaleString('ru-RU')} ₽`
}

export function formatEventDate(iso: string): string {
  return new Date(iso).toLocaleString('ru-RU', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  })
}

/** Localize common API / English jargon fragments shown to visitors. */
export function localizeVisitorMessage(message: string): string {
  return message
    .replaceAll('PERSONALIZATION', CONSENT_LABELS.PERSONALIZATION)
    .replaceAll('GEOLOCATION', CONSENT_LABELS.GEOLOCATION)
    .replaceAll('MARKETING', CONSENT_LABELS.MARKETING)
    .replaceAll('DEMO_SIMULATED', 'демо-симуляция')
    .replaceAll('check-in', 'отметка визита')
    .replaceAll('Check-in', 'Отметка визита')
    .replaceAll('GPS', 'геолокация')
}

/** Internal catalog tags never shown as user-facing interest labels. */
const INTERNAL_EVENT_TAGS = new Set([
  'light',
  'installation',
  'paper',
  'sound',
  'media',
  'archive',
  'workshop',
  'tour',
  'game',
  'performance',
  'exhibition',
])

export function publicEventTags(tags: string[]): string[] {
  return tags.filter((tag) => {
    const key = tag.trim().toLowerCase()
    if (!key) return false
    if (INTERNAL_EVENT_TAGS.has(key)) return false
    // Strip bare English technical tokens
    if (/^[a-z0-9_-]+$/i.test(tag) && !/[а-яё]/i.test(tag)) return false
    return true
  })
}

/**
 * Soften recommendation copy: drop quoted internal tags and methodology tone.
 */
export function sanitizeRecommendationReason(reason: string): string {
  let text = reason
    .replace(/«[^»]*»/g, '')
    .replace(/\([^)]*»[^)]*\)/g, '')
    .replace(/\b(light|installation|paper|sound|media|archive)\b/gi, '')
    .replace(/\s{2,}/g, ' ')
    .replace(/\s+([.,;])/g, '$1')
    .replace(/\(\s*\)/g, '')
    .replace(/;\s*;/g, ';')
    .replace(/Потому что\s*[.;]?\s*$/i, '')
    .trim()

  text = text
    .replace(/совпадает с вашими интересами\s*[.;]?/gi, 'совпадает с вашими интересами')
    .replace(/Не претендуют на знание всей аудитории ГЭС-2\.?/gi, '')
    .trim()

  if (!text || text.length < 8) {
    return 'Подобрано по вашим интересам и впечатлениям.'
  }
  if (!/[.!?…]$/.test(text)) text += '.'
  return text
}

export function sanitizeRecommendationNote(note: string | null | undefined): string {
  if (!note) {
    return 'Короткая подборка текущих событий — как заметка куратора, не отчёт алгоритма.'
  }
  return note
    .replace(/PERSONAL|GENERAL/g, '')
    .replace(/Не претендуют на знание всей аудитории ГЭС-2\.?/gi, '')
    .replace(/\s{2,}/g, ' ')
    .trim()
}
