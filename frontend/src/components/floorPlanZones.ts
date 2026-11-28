/**
 * Official GES-2 floor-plan anchors from https://ges-2.org/floor-plan
 * (room names and floor labels as published on the site — not invented geometry).
 */
export const OFFICIAL_FLOOR_PLAN_URL = 'https://ges-2.org/floor-plan'

export type FloorPlanZone = {
  /** DOM id / hash on ges-2.org/floor-plan */
  id: string
  /** Room title as on the official page */
  title: string
  /** Floor label text shown next to the room on the official page */
  floorLabel: string
}

/** Order matches the official scroll list. */
export const OFFICIAL_FLOOR_PLAN_ZONES: FloorPlanZone[] = [
  { id: 'hall', title: 'Актовый зал + Кинотеатр', floorLabel: '1 этаж' },
  { id: 'atelier', title: 'Ателье', floorLabel: '1 этаж' },
  { id: 'library', title: 'Библиотека', floorLabel: '2 этаж' },
  { id: 'exhibition', title: 'Верхняя платформа', floorLabel: '3 этаж' },
  { id: 'galleries', title: 'Галереи', floorLabel: '-1 этаж' },
  { id: 'galleries-2', title: 'Галереи 2-го этажа', floorLabel: '2 этаж' },
  { id: 'cafe-2', title: 'Кафе «Бар-2»', floorLabel: '1 этаж' },
  { id: 'cafe-1', title: 'Кафе «Остановка»', floorLabel: '1 этаж' },
  { id: 'classrooms', title: 'Классы', floorLabel: '2, 3 этажи' },
  { id: 'shop', title: 'Магазин', floorLabel: '1 этаж' },
  { id: 'small-vaults', title: 'Малые своды', floorLabel: '1 этаж' },
  { id: 'pumproom', title: 'Насосная', floorLabel: '-1 этаж' },
  { id: 'parking', title: 'Парковка', floorLabel: '-1, -2 этажи' },
  { id: 'platforms', title: 'Платформы', floorLabel: '2 этаж' },
  { id: 'square', title: 'Площадь', floorLabel: '1 этаж' },
  { id: 'prospekt', title: 'Проспект', floorLabel: '1 этаж' },
  { id: 'residence', title: 'Резиденции', floorLabel: '1 этаж' },
  { id: 'restaurant', title: 'Ресторан «ГЭС-2»', floorLabel: '1 этаж' },
  { id: 'yard', title: 'Роща', floorLabel: '1 этаж' },
  { id: 'vaults', title: 'Своды', floorLabel: '1 этаж' },
  { id: 'stairs', title: 'Ступени', floorLabel: '1 этаж' },
]

/** Distinct floor labels in official order of first appearance. */
export const OFFICIAL_FLOOR_LABELS: string[] = [
  ...new Set(OFFICIAL_FLOOR_PLAN_ZONES.map((z) => z.floorLabel)),
]

export function officialFloorPlanUrl(zoneId?: string | null): string {
  if (!zoneId) return OFFICIAL_FLOOR_PLAN_URL
  return `${OFFICIAL_FLOOR_PLAN_URL}#${encodeURIComponent(zoneId)}`
}

export function zonesForFloor(floorLabel: string | 'all'): FloorPlanZone[] {
  if (floorLabel === 'all') return OFFICIAL_FLOOR_PLAN_ZONES
  return OFFICIAL_FLOOR_PLAN_ZONES.filter((z) => z.floorLabel === floorLabel)
}
