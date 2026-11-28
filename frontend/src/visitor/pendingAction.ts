/** Whitelisted event actions that may resume after profile link. */
export type PendingActionType =
  | 'EVENT_FAVORITED'
  | 'EVENT_REGISTERED'
  | 'EVENT_PURCHASE_INTENT'

export type PendingAction = {
  type: PendingActionType
  eventId: string
  returnPath: string
}

const STORAGE_KEY = 'ges2.pendingAction'
const PROMPT_DISMISSED_KEY = 'ges2.linkPromptDismissed'

const ALLOWED = new Set<string>([
  'EVENT_FAVORITED',
  'EVENT_REGISTERED',
  'EVENT_PURCHASE_INTENT',
])

function storage(): Storage | null {
  try {
    if (typeof sessionStorage === 'undefined') return null
    return sessionStorage
  } catch {
    return null
  }
}

export function isAllowedPendingAction(type: string): type is PendingActionType {
  return ALLOWED.has(type)
}

export function readPendingAction(): PendingAction | null {
  const store = storage()
  if (!store) return null
  try {
    const raw = store.getItem(STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as PendingAction
    if (!parsed || !isAllowedPendingAction(parsed.type) || !parsed.eventId) return null
    return {
      type: parsed.type,
      eventId: parsed.eventId,
      returnPath: parsed.returnPath || `/app/events/${parsed.eventId}`,
    }
  } catch {
    return null
  }
}

export function writePendingAction(action: PendingAction): void {
  const store = storage()
  if (!store || !isAllowedPendingAction(action.type)) return
  store.setItem(STORAGE_KEY, JSON.stringify(action))
}

export function clearPendingAction(): void {
  storage()?.removeItem(STORAGE_KEY)
}

export function wasLinkPromptDismissed(): boolean {
  return storage()?.getItem(PROMPT_DISMISSED_KEY) === '1'
}

export function dismissLinkPrompt(): void {
  storage()?.setItem(PROMPT_DISMISSED_KEY, '1')
}

export function clearLinkPromptDismissed(): void {
  storage()?.removeItem(PROMPT_DISMISSED_KEY)
}
