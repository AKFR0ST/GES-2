import { afterEach, describe, expect, it, vi } from 'vitest'

const memory = new Map<string, string>()
vi.stubGlobal('sessionStorage', {
  getItem: (key: string) => memory.get(key) ?? null,
  setItem: (key: string, value: string) => {
    memory.set(key, value)
  },
  removeItem: (key: string) => {
    memory.delete(key)
  },
  clear: () => memory.clear(),
  key: () => null,
  length: 0,
})

import {
  clearLinkPromptDismissed,
  clearPendingAction,
  dismissLinkPrompt,
  isAllowedPendingAction,
  readPendingAction,
  wasLinkPromptDismissed,
  writePendingAction,
} from './pendingAction'

afterEach(() => {
  memory.clear()
  clearPendingAction()
  clearLinkPromptDismissed()
})

describe('pendingAction whitelist', () => {
  it('allows only favorite/register/purchase-intent', () => {
    expect(isAllowedPendingAction('EVENT_FAVORITED')).toBe(true)
    expect(isAllowedPendingAction('EVENT_REGISTERED')).toBe(true)
    expect(isAllowedPendingAction('EVENT_PURCHASE_INTENT')).toBe(true)
    expect(isAllowedPendingAction('EVENT_VIEWED')).toBe(false)
    expect(isAllowedPendingAction('EVENT_ATTENDED')).toBe(false)
  })

  it('round-trips session storage and rejects illegal types', () => {
    writePendingAction({
      type: 'EVENT_FAVORITED',
      eventId: 'evt-1',
      returnPath: '/app/events/evt-1',
    })
    expect(readPendingAction()).toEqual({
      type: 'EVENT_FAVORITED',
      eventId: 'evt-1',
      returnPath: '/app/events/evt-1',
    })

    sessionStorage.setItem(
      'ges2.pendingAction',
      JSON.stringify({ type: 'EVENT_ATTENDED', eventId: 'x', returnPath: '/' }),
    )
    expect(readPendingAction()).toBeNull()
  })

  it('tracks soft-prompt dismissal for the session', () => {
    expect(wasLinkPromptDismissed()).toBe(false)
    dismissLinkPrompt()
    expect(wasLinkPromptDismissed()).toBe(true)
  })
})
