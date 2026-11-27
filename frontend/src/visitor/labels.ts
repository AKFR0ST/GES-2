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
    .replaceAll('check-in', 'отметка визита')
    .replaceAll('Check-in', 'Отметка визита')
    .replaceAll('GPS', 'геолокация')
}
