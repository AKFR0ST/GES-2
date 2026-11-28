import type { AnalyticsResponse, RecommendationsResponse } from '../dashboard/types'
import { randomUuid } from '../utils/uuid'

export type ConsentMap = Record<string, boolean>

export type VisitorIdentityStatus = 'GUEST' | 'TEMPORARY' | 'LINKED'

export type VisitorFamiliarity = 'FIRST_TIME' | 'RETURNING' | 'UNKNOWN'

export type VisitorProfile = {
  activated: boolean
  id: string | null
  createdAt: string | null
  email: string | null
  consents: ConsentMap
  status: VisitorIdentityStatus
  familiarity: VisitorFamiliarity | null
  profileLinkedAt: string | null
}

export type CulturalEvent = {
  id: string
  title: string
  description: string
  category: string
  startsAt: string
  price: number | null
  tags: string[]
  location: string
  registrationUrl: string | null
}

export type Artwork = {
  id: string
  title: string
  description: string
  category: string
  zone: string
  tags: string[]
}

export type VisitorStats = {
  seed: number
  interactions: number
  countsByCategory: Record<string, number>
  countsByAction: Record<string, number>
  favoriteIds: string[]
  visits: number
  actionWeights: Record<string, number>
}

/** Public collective-canvas aggregates — no visitor ids or per-user events. */
export type CanvasAggregate = {
  date: string
  seed: number
  revision: string
  /** Unique digital profiles with voluntary activity that day (after small-group rules). */
  observedProfiles: number
  interactions: number
  countsByCategory: Record<string, number>
  countsByAction: Record<string, number>
  /** Sensor counter entrances — never summed with digital visits. */
  estimatedTotalVisits: number | null
  /**
   * Observed digital visits (1 profile × Moscow day). Includes DEMO_SIMULATED only when
   * dataMode is ARTIFICIAL. Suppressed to 0 when below the active small-group threshold.
   */
  observedDigitalVisits: number
  dataMode: 'OBSERVED' | 'ARTIFICIAL' | string
  suppressionThreshold: number
}

async function parseJson<T>(response: Response): Promise<T> {
  if (!response.ok) {
    let message = response.statusText
    try {
      const body = (await response.json()) as { message?: string }
      if (body.message) message = body.message
    } catch {
      // ignore
    }
    throw new Error(message)
  }
  return (await response.json()) as T
}

function normalizeVisitor(raw: VisitorProfile): VisitorProfile {
  const activated = Boolean(raw.activated)
  const status: VisitorIdentityStatus =
    raw.status ?? (activated ? 'TEMPORARY' : 'GUEST')
  return {
    activated,
    id: raw.id ?? null,
    createdAt: raw.createdAt ?? null,
    email: raw.email ?? null,
    consents: raw.consents ?? {},
    status,
    familiarity: raw.familiarity ?? null,
    profileLinkedAt: raw.profileLinkedAt ?? null,
  }
}

export async function getVisitor(): Promise<VisitorProfile> {
  const response = await fetch('/api/visitor', { credentials: 'include' })
  return normalizeVisitor(await parseJson(response))
}

export async function activateVisitor(email?: string): Promise<VisitorProfile> {
  const response = await fetch('/api/visitor', {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(email ? { email } : {}),
  })
  return normalizeVisitor(await parseJson(response))
}

export async function updateVisitorContact(body: {
  email?: string
  marketingConsent?: boolean
  clearContact?: boolean
}): Promise<VisitorProfile> {
  const response = await fetch('/api/visitor/contact', {
    method: 'PUT',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  return normalizeVisitor(await parseJson(response))
}

export async function linkVisitorProfile(body: {
  email: string
  familiarity: VisitorFamiliarity
  personalDataConsent: boolean
}): Promise<VisitorProfile> {
  const response = await fetch('/api/visitor/link-profile', {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  return normalizeVisitor(await parseJson(response))
}

export type VisitorHistory = {
  visits: Array<{
    visitDate: string
    startedAt: string
    purpose: string | null
    evidence: string
    demoSimulated: boolean
  }>
  attendedEvents: Array<{
    eventId: string
    title: string
    attendedAt: string
  }>
}

export async function getVisitorHistory(): Promise<VisitorHistory> {
  const response = await fetch('/api/visitor/history', { credentials: 'include' })
  return parseJson(response)
}

export type VisitorRecommendations = {
  generatedAt: string
  personalized: boolean
  mode: string
  note: string
  items: Array<{
    eventId: string
    title: string
    startsAt: string
    tags: string[]
    reasonRu: string
  }>
}

export async function getVisitorRecommendations(): Promise<VisitorRecommendations> {
  const response = await fetch('/api/visitor/recommendations', {
    credentials: 'include',
  })
  return parseJson(response)
}

export async function updateConsent(
  type: string,
  granted: boolean,
): Promise<VisitorProfile> {
  const response = await fetch('/api/consents', {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ type, granted }),
  })
  return normalizeVisitor(await parseJson(response))
}

export async function listEvents(): Promise<CulturalEvent[]> {
  const response = await fetch('/api/events', { credentials: 'include' })
  return parseJson(response)
}

export async function getEvent(id: string): Promise<CulturalEvent> {
  const response = await fetch(`/api/events/${encodeURIComponent(id)}`, {
    credentials: 'include',
  })
  return parseJson(response)
}

export async function getArtwork(id: string): Promise<Artwork> {
  const response = await fetch(`/api/artworks/${encodeURIComponent(id)}`, {
    credentials: 'include',
  })
  return parseJson(response)
}

export async function recordActivity(input: {
  eventId: string
  type: string
  targetId?: string
  properties?: Record<string, unknown>
}): Promise<unknown> {
  const response = await fetch('/api/activities', {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  })
  return parseJson(response)
}

export async function getVisitorStats(): Promise<VisitorStats> {
  const response = await fetch('/api/visitor/stats', { credentials: 'include' })
  return parseJson(response)
}

export async function getCanvasAggregate(date?: string): Promise<CanvasAggregate> {
  const query = date ? `?date=${encodeURIComponent(date)}` : ''
  const response = await fetch(`/api/canvas${query}`, { credentials: 'include' })
  return parseJson(response)
}

export type VisitCheckResult = {
  id: string
  visitDate: string
  startedAt: string
  endedAt: string | null
  purpose: string | null
  evidence: string
  created: boolean
  presence: string
  message: string
  durationSecondsEstimate: number | null
  durationNote: string | null
}

export async function checkInVisit(body: {
  voluntary?: boolean
  latitude?: number
  longitude?: number
  accuracyMeters?: number
  confirmPurpose?: boolean
  purpose?: string
}): Promise<VisitCheckResult> {
  const response = await fetch('/api/visits/check-in', {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  return parseJson(response)
}

/** Jury demo simulation — no GPS; server capability must be on. */
export async function demoCheckInVisit(body: {
  confirmPurpose?: boolean
  purpose?: string
}): Promise<VisitCheckResult> {
  const response = await fetch('/api/visits/demo-check-in', {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  return parseJson(response)
}

export type PublicCapabilities = {
  demoCheckInEnabled: boolean
}

export async function getCapabilities(): Promise<PublicCapabilities> {
  const response = await fetch('/api/capabilities', { credentials: 'include' })
  return parseJson(response)
}

export async function checkOutVisit(voluntary = true): Promise<VisitCheckResult> {
  const response = await fetch('/api/visits/check-out', {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ voluntary }),
  })
  return parseJson(response)
}

export async function pingAnalytics(
  username: string,
  password: string,
): Promise<{ status: string; role: string }> {
  const token = btoa(`${username}:${password}`)
  const response = await fetch('/api/analytics/ping', {
    headers: { Authorization: `Basic ${token}` },
  })
  return parseJson(response)
}

function basicAuthHeader(username: string, password: string): HeadersInit {
  return { Authorization: `Basic ${btoa(`${username}:${password}`)}` }
}

export async function getAnalytics(
  username: string,
  password: string,
  from: string,
  to: string,
): Promise<AnalyticsResponse> {
  const params = new URLSearchParams({ from, to })
  const response = await fetch(`/api/analytics?${params}`, {
    headers: basicAuthHeader(username, password),
  })
  return parseJson(response)
}

export async function getRecommendations(
  username: string,
  password: string,
): Promise<RecommendationsResponse> {
  const response = await fetch('/api/recommendations', {
    headers: basicAuthHeader(username, password),
  })
  return parseJson(response)
}

export type AiInsightsResponse = {
  source: 'GIGACHAT' | 'TEMPLATE' | string
  from: string
  to: string
  timezone: string
  observations: Array<{
    title: string
    observation: string
    numericBasis: string
    dataLimitation: string
    proposedAction: string
    hypothesisCheck: string | null
    marketingHypothesis: boolean
  }>
  limits: string[]
  error: string | null
  gigachatConfigured: boolean
}

export async function postAnalyticsInsights(
  username: string,
  password: string,
  from: string,
  to: string,
): Promise<AiInsightsResponse> {
  const response = await fetch('/api/analytics/insights', {
    method: 'POST',
    headers: {
      ...basicAuthHeader(username, password),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ from, to }),
  })
  return parseJson(response)
}

export async function downloadCrmExport(
  username: string,
  password: string,
  from: string,
  to: string,
): Promise<void> {
  const params = new URLSearchParams({ from, to })
  const response = await fetch(`/api/crm/export?${params}`, {
    headers: basicAuthHeader(username, password),
  })
  if (!response.ok) {
    let message = response.statusText
    try {
      const body = (await response.json()) as { message?: string }
      if (body.message) message = body.message
    } catch {
      // ignore
    }
    throw new Error(message)
  }
  const blob = await response.blob()
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = 'ges2-crm-export.csv'
  a.click()
  URL.revokeObjectURL(url)
}

export function newEventId(): string {
  return randomUuid()
}

export function canRecordPersonal(visitor: VisitorProfile | null): boolean {
  return Boolean(visitor?.activated && visitor.consents.PERSONALIZATION)
}

export function visitorStatus(visitor: VisitorProfile | null): VisitorIdentityStatus {
  if (!visitor?.activated) return 'GUEST'
  return visitor.status ?? 'TEMPORARY'
}
