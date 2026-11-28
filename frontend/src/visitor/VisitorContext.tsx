import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import {
  activateVisitor,
  canRecordPersonal,
  checkInVisit,
  checkOutVisit,
  demoCheckInVisit,
  getCapabilities,
  getVisitor,
  getVisitorStats,
  linkVisitorProfile,
  listEvents,
  newEventId,
  recordActivity,
  updateConsent,
  updateVisitorContact,
  visitorStatus,
  type CulturalEvent,
  type VisitCheckResult,
  type VisitorFamiliarity,
  type VisitorIdentityStatus,
  type VisitorProfile,
  type VisitorStats,
} from '../api/client'
import {
  guestPortraitInput,
  pendingPersonalPortraitInput,
  type PortraitInput,
} from '../portrait/portraitGenerator'
import { portraitRules } from '../portrait/portraitRules'
import { localizeVisitorMessage } from './labels'
import {
  clearPendingAction,
  dismissLinkPrompt,
  isAllowedPendingAction,
  readPendingAction,
  wasLinkPromptDismissed,
  writePendingAction,
  type PendingAction,
  type PendingActionType,
} from './pendingAction'

type VisitorContextValue = {
  visitor: VisitorProfile | null
  identityStatus: VisitorIdentityStatus
  events: CulturalEvent[]
  stats: VisitorStats | null
  portraitInput: PortraitInput
  loading: boolean
  saving: boolean
  error: string | null
  flash: string | null
  setFlash: (message: string | null) => void
  clearError: () => void
  refresh: () => Promise<void>
  activate: () => Promise<void>
  setPersonalization: (granted: boolean) => Promise<void>
  setGeolocationConsent: (granted: boolean) => Promise<void>
  updateContact: (input: {
    email?: string
    marketingConsent?: boolean
    clearContact?: boolean
  }) => Promise<boolean>
  linkProfile: (input: {
    email: string
    familiarity: VisitorFamiliarity
    personalDataConsent: boolean
  }) => Promise<boolean>
  saveAction: (input: {
    type: string
    targetId?: string
    properties?: Record<string, unknown>
    successMessage?: string
  }) => Promise<boolean>
  /**
   * Favorite / register / ticket with soft profile-save prompt for TEMPORARY,
   * and personalization gate for GUEST. Whitelisted pending resume after link.
   */
  requestEventAction: (input: {
    type: PendingActionType | 'EVENT_UNFAVORITED'
    eventId: string
    returnPath?: string
  }) => Promise<boolean>
  checkIn: (body: {
    voluntary?: boolean
    latitude?: number
    longitude?: number
    accuracyMeters?: number
    confirmPurpose?: boolean
    purpose?: string
  }) => Promise<VisitCheckResult | null>
  demoCheckIn: (body: {
    confirmPurpose?: boolean
    purpose?: string
  }) => Promise<VisitCheckResult | null>
  checkOut: () => Promise<VisitCheckResult | null>
  favorites: Set<string>
  canRecord: boolean
  /** Server-gated jury simulation; never trust URL/localStorage alone. */
  demoCheckInEnabled: boolean
  linkModalOpen: boolean
  openLinkModal: () => void
  closeLinkModal: () => void
  softPromptVisible: boolean
  dismissSoftPrompt: () => void
  pendingAction: PendingAction | null
}

const VisitorContext = createContext<VisitorContextValue | null>(null)

export function VisitorProvider({ children }: { children: ReactNode }) {
  const [visitor, setVisitor] = useState<VisitorProfile | null>(null)
  const [events, setEvents] = useState<CulturalEvent[]>([])
  const [stats, setStats] = useState<VisitorStats | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [flash, setFlash] = useState<string | null>(null)
  const [demoCheckInEnabled, setDemoCheckInEnabled] = useState(false)
  const [linkModalOpen, setLinkModalOpen] = useState(false)
  const [softPromptVisible, setSoftPromptVisible] = useState(false)
  const [pendingAction, setPendingAction] = useState<PendingAction | null>(() => readPendingAction())
  /** Ignore stale getVisitorStats responses when actions overlap (DEF-02). */
  const statsEpochRef = useRef(0)
  /** Keep last stats-backed portrait across brief stats gaps (SPA), avoid guest flicker. */
  const lastStatsPortraitRef = useRef<PortraitInput | null>(null)
  const resumeDoneRef = useRef(false)

  const applyStats = useCallback(async () => {
    const epoch = ++statsEpochRef.current
    const next = await getVisitorStats()
    if (epoch === statsEpochRef.current) {
      setStats(next)
    }
    return next
  }, [])

  const refresh = useCallback(async () => {
    const [profile, catalog, caps] = await Promise.all([
      getVisitor(),
      listEvents(),
      getCapabilities().catch(() => ({ demoCheckInEnabled: false })),
    ])
    setVisitor(profile)
    setEvents(catalog)
    setDemoCheckInEnabled(Boolean(caps.demoCheckInEnabled))
    if (canRecordPersonal(profile)) {
      await applyStats()
    } else {
      statsEpochRef.current += 1
      setStats(null)
    }
  }, [applyStats])

  useEffect(() => {
    setLoading(true)
    void refresh()
      .catch((err: unknown) => {
        setError(
          err instanceof Error
            ? localizeVisitorMessage(err.message)
            : 'Не удалось загрузить данные',
        )
      })
      .finally(() => setLoading(false))
  }, [refresh])

  const activate = useCallback(async () => {
    setSaving(true)
    setError(null)
    try {
      await activateVisitor()
      await refresh()
      setFlash(null)
    } catch (err) {
      setError(
        err instanceof Error ? localizeVisitorMessage(err.message) : 'Не удалось создать портрет',
      )
      throw err
    } finally {
      setSaving(false)
    }
  }, [refresh])

  const setPersonalization = useCallback(
    async (granted: boolean) => {
      setSaving(true)
      setError(null)
      try {
        await updateConsent('PERSONALIZATION', granted)
        if (!granted) {
          lastStatsPortraitRef.current = null
          statsEpochRef.current += 1
          setStats(null)
        }
        await refresh()
        setFlash(null)
      } catch (err) {
        setError(
          err instanceof Error
            ? localizeVisitorMessage(err.message)
            : 'Не удалось обновить согласие',
        )
        throw err
      } finally {
        setSaving(false)
      }
    },
    [refresh],
  )

  const setGeolocationConsent = useCallback(
    async (granted: boolean) => {
      setSaving(true)
      setError(null)
      try {
        await updateConsent('GEOLOCATION', granted)
        await refresh()
        setFlash(null)
      } catch (err) {
        setError(
          err instanceof Error
            ? localizeVisitorMessage(err.message)
            : 'Не удалось обновить согласие на геолокацию',
        )
        throw err
      } finally {
        setSaving(false)
      }
    },
    [refresh],
  )

  const updateContact = useCallback(
    async (input: {
      email?: string
      marketingConsent?: boolean
      clearContact?: boolean
    }) => {
      if (!visitor?.activated) {
        setError('Сначала включите персонализацию.')
        return false
      }
      setSaving(true)
      setError(null)
      try {
        const profile = await updateVisitorContact(input)
        setVisitor(profile)
        setFlash(null)
        return true
      } catch (err) {
        setError(
          err instanceof Error
            ? localizeVisitorMessage(err.message)
            : 'Не удалось сохранить контакт',
        )
        return false
      } finally {
        setSaving(false)
      }
    },
    [visitor],
  )

  const linkProfile = useCallback(
    async (input: {
      email: string
      familiarity: VisitorFamiliarity
      personalDataConsent: boolean
    }) => {
      if (!visitor?.activated) {
        setError('Сначала включите персонализацию.')
        return false
      }
      setSaving(true)
      setError(null)
      try {
        const profile = await linkVisitorProfile(input)
        setVisitor(profile)
        setLinkModalOpen(false)
        setSoftPromptVisible(false)
        setFlash(null)
        return true
      } catch (err) {
        setError(
          err instanceof Error
            ? localizeVisitorMessage(err.message)
            : 'Не удалось сохранить профиль',
        )
        return false
      } finally {
        setSaving(false)
      }
    },
    [visitor],
  )

  const checkIn = useCallback(
    async (body: {
      voluntary?: boolean
      latitude?: number
      longitude?: number
      accuracyMeters?: number
      confirmPurpose?: boolean
      purpose?: string
    }) => {
      if (!canRecordPersonal(visitor)) {
        setError('Сначала включите персонализацию.')
        return null
      }
      setSaving(true)
      setError(null)
      try {
        const result = await checkInVisit(body)
        await applyStats()
        setFlash(null)
        return result
      } catch (err) {
        setError(
          err instanceof Error
            ? localizeVisitorMessage(err.message)
            : 'Не удалось отметить визит',
        )
        setFlash(null)
        return null
      } finally {
        setSaving(false)
      }
    },
    [visitor, applyStats],
  )

  const demoCheckIn = useCallback(
    async (body: { confirmPurpose?: boolean; purpose?: string }) => {
      if (!canRecordPersonal(visitor)) {
        setError('Сначала включите персонализацию.')
        return null
      }
      setSaving(true)
      setError(null)
      try {
        const result = await demoCheckInVisit(body)
        await applyStats()
        setFlash(null)
        return result
      } catch (err) {
        setError(
          err instanceof Error
            ? localizeVisitorMessage(err.message)
            : 'Не удалось отметить посещение',
        )
        setFlash(null)
        return null
      } finally {
        setSaving(false)
      }
    },
    [visitor, applyStats],
  )

  const checkOut = useCallback(async () => {
    if (!canRecordPersonal(visitor)) {
      setError('Сначала включите персонализацию.')
      return null
    }
    setSaving(true)
    setError(null)
    try {
      const result = await checkOutVisit(true)
      await applyStats()
      setFlash(null)
      return result
    } catch (err) {
      setError(
        err instanceof Error
          ? localizeVisitorMessage(err.message)
          : 'Не удалось отметить уход',
      )
      setFlash(null)
      return null
    } finally {
      setSaving(false)
    }
  }, [visitor, applyStats])

  const saveAction = useCallback(
    async (input: {
      type: string
      targetId?: string
      properties?: Record<string, unknown>
      successMessage?: string
    }) => {
      if (!canRecordPersonal(visitor)) {
        setError('Не удалось сохранить действие — включите персонализацию.')
        return false
      }
      setSaving(true)
      setError(null)
      try {
        await recordActivity({
          eventId: newEventId(),
          type: input.type,
          targetId: input.targetId,
          properties: input.properties,
        })
        await applyStats()
        const profile = await getVisitor()
        setVisitor(profile)
        setFlash(null)
        return true
      } catch (err) {
        setError(
          err instanceof Error
            ? localizeVisitorMessage(err.message)
            : 'Не удалось сохранить действие',
        )
        setFlash(null)
        return false
      } finally {
        setSaving(false)
      }
    },
    [visitor, applyStats],
  )

  const maybeShowSoftPrompt = useCallback(() => {
    if (wasLinkPromptDismissed()) return
    setSoftPromptVisible(true)
  }, [])

  const requestEventAction = useCallback(
    async (input: {
      type: PendingActionType | 'EVENT_UNFAVORITED'
      eventId: string
      returnPath?: string
    }) => {
      const status = visitorStatus(visitor)
      const returnPath = input.returnPath ?? `/app/events/${input.eventId}`

      if (input.type === 'EVENT_UNFAVORITED') {
        if (!canRecordPersonal(visitor)) {
          setError('Сначала включите персонализацию.')
          return false
        }
        return saveAction({ type: 'EVENT_UNFAVORITED', targetId: input.eventId })
      }

      if (!isAllowedPendingAction(input.type)) {
        return false
      }

      if (status === 'GUEST') {
        const pending: PendingAction = {
          type: input.type,
          eventId: input.eventId,
          returnPath,
        }
        writePendingAction(pending)
        setPendingAction(pending)
        setError('Включите персонализацию, чтобы сохранить действие.')
        return false
      }

      if (!canRecordPersonal(visitor)) {
        setError('Сначала включите персонализацию.')
        return false
      }

      const ok = await saveAction({
        type: input.type,
        targetId: input.eventId,
        properties: input.type === 'EVENT_FAVORITED' ? undefined : { demo: true },
      })
      if (!ok) return false

      if (status === 'TEMPORARY') {
        const pending: PendingAction = {
          type: input.type,
          eventId: input.eventId,
          returnPath,
        }
        // Action already done — keep pending only as resume marker for navigation after link.
        writePendingAction(pending)
        setPendingAction(pending)
        maybeShowSoftPrompt()
      }
      return true
    },
    [visitor, saveAction, maybeShowSoftPrompt],
  )

  // After LINKED, resume a pending action once if it was stored before the action ran (guest path).
  useEffect(() => {
    if (resumeDoneRef.current) return
    if (visitorStatus(visitor) !== 'LINKED') return
    const pending = readPendingAction()
    if (!pending) return
    resumeDoneRef.current = true
    setPendingAction(pending)

    void (async () => {
      // Favorites/register may already be recorded for TEMPORARY→LINKED; only fill gaps.
      const currentFavs = new Set(stats?.favoriteIds ?? [])
      if (pending.type === 'EVENT_FAVORITED' && currentFavs.has(pending.eventId)) {
        clearPendingAction()
        setPendingAction(null)
        return
      }
      if (pending.type === 'EVENT_FAVORITED' || pending.type === 'EVENT_REGISTERED' || pending.type === 'EVENT_PURCHASE_INTENT') {
        if (pending.type !== 'EVENT_FAVORITED' || !currentFavs.has(pending.eventId)) {
          await saveAction({
            type: pending.type,
            targetId: pending.eventId,
            properties: pending.type === 'EVENT_FAVORITED' ? undefined : { demo: true },
          })
        }
      }
      clearPendingAction()
      setPendingAction(null)
    })()
  }, [visitor, stats, saveAction])

  const personalizationOn = Boolean(visitor?.activated && visitor.consents.PERSONALIZATION)

  const portraitInput: PortraitInput = useMemo(() => {
    if (stats && personalizationOn) {
      return {
        seed: stats.seed,
        countsByCategory: stats.countsByCategory,
        countsByAction: stats.countsByAction,
        visits: stats.visits,
      }
    }
    if (personalizationOn && lastStatsPortraitRef.current) {
      return lastStatsPortraitRef.current
    }
    if (personalizationOn && visitor?.id) {
      return pendingPersonalPortraitInput(visitor.id)
    }
    return guestPortraitInput(portraitRules.guestSeed)
  }, [stats, visitor, personalizationOn])

  useEffect(() => {
    if (stats && personalizationOn) {
      lastStatsPortraitRef.current = {
        seed: stats.seed,
        countsByCategory: stats.countsByCategory,
        countsByAction: stats.countsByAction,
        visits: stats.visits,
      }
      return
    }
    if (!personalizationOn) {
      lastStatsPortraitRef.current = null
    }
  }, [stats, personalizationOn])

  const favorites = useMemo(() => new Set(stats?.favoriteIds ?? []), [stats])
  const canRecord = canRecordPersonal(visitor)
  const identityStatus = visitorStatus(visitor)

  const value: VisitorContextValue = {
    visitor,
    identityStatus,
    events,
    stats,
    portraitInput,
    loading,
    saving,
    error,
    flash,
    setFlash,
    clearError: () => setError(null),
    refresh,
    activate,
    setPersonalization,
    setGeolocationConsent,
    updateContact,
    linkProfile,
    saveAction,
    requestEventAction,
    checkIn,
    demoCheckIn,
    checkOut,
    favorites,
    canRecord,
    demoCheckInEnabled,
    linkModalOpen,
    openLinkModal: () => setLinkModalOpen(true),
    closeLinkModal: () => {
      setLinkModalOpen(false)
      dismissLinkPrompt()
      setSoftPromptVisible(false)
    },
    softPromptVisible,
    dismissSoftPrompt: () => {
      dismissLinkPrompt()
      setSoftPromptVisible(false)
    },
    pendingAction,
  }

  return <VisitorContext.Provider value={value}>{children}</VisitorContext.Provider>
}

export function useVisitor(): VisitorContextValue {
  const ctx = useContext(VisitorContext)
  if (!ctx) {
    throw new Error('useVisitor must be used within VisitorProvider')
  }
  return ctx
}
