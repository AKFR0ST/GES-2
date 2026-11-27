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

export const PURPOSE_LABELS: Record<VisitPurpose, string> = {
  ART: 'Искусство',
  LEISURE: 'Досуг',
  WORK: 'Работа',
  SOCIAL: 'Общение',
  EVENT: 'Событие',
  OTHER: 'Другое',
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
