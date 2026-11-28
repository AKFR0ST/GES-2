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
  listEvents,
  newEventId,
  recordActivity,
  updateConsent,
  updateVisitorContact,
  type CulturalEvent,
  type VisitCheckResult,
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

type VisitorContextValue = {
  visitor: VisitorProfile | null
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
  saveAction: (input: {
    type: string
    targetId?: string
    properties?: Record<string, unknown>
    successMessage?: string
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
  /** Ignore stale getVisitorStats responses when actions overlap (DEF-02). */
  const statsEpochRef = useRef(0)
  /** Keep last stats-backed portrait across brief stats gaps (SPA), avoid guest flicker. */
  const lastStatsPortraitRef = useRef<PortraitInput | null>(null)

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
      setFlash('Портрет сохранён. Действия будут учитываться после обновления статистики.')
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
        await refresh()
        setFlash(
          granted
            ? 'Персонализация включена.'
            : 'Персонализация отозвана: персональный след очищен.',
        )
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
        setFlash(
          granted
            ? 'Согласие на геолокацию для разовой проверки «Я в ГЭС-2» записано.'
            : 'Согласие на геолокацию отозвано. Приложение работает без геолокации.',
        )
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
        setFlash('Сначала создайте портрет.')
        return false
      }
      setSaving(true)
      setError(null)
      try {
        const profile = await updateVisitorContact(input)
        setVisitor(profile)
        setFlash(
          input.clearContact
            ? 'Контакт удалён. Подписка на подборки отключена.'
            : 'Контакт сохранён. Письма не отправляются — это демо-форма.',
        )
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
        setFlash('Сначала создайте портрет и включите персонализацию.')
        return null
      }
      setSaving(true)
      setError(null)
      try {
        const result = await checkInVisit(body)
        await applyStats()
        setFlash(localizeVisitorMessage(result.message))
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
        setFlash('Сначала создайте портрет и включите персонализацию.')
        return null
      }
      setSaving(true)
      setError(null)
      try {
        const result = await demoCheckInVisit(body)
        await applyStats()
        setFlash(localizeVisitorMessage(result.message))
        return result
      } catch (err) {
        setError(
          err instanceof Error
            ? localizeVisitorMessage(err.message)
            : 'Не удалось выполнить демо-симуляцию',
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
      setFlash('Сначала создайте портрет и включите персонализацию.')
      return null
    }
    setSaving(true)
    setError(null)
    try {
      const result = await checkOutVisit(true)
      await applyStats()
      const duration =
        result.durationSecondsEstimate != null
          ? ` Оценка длительности: ${Math.round(result.durationSecondsEstimate / 60)} мин (подвыборка, не вся аудитория).`
          : ''
      setFlash(`${localizeVisitorMessage(result.message)}${duration}`)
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
        setFlash('Без портрета и согласия на персонализацию действия не сохраняются.')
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
        // Re-fetch stats after save — epoch guard drops stale overlapping responses (DEF-02).
        await applyStats()
        const profile = await getVisitor()
        setVisitor(profile)
        if (input.successMessage) setFlash(input.successMessage)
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

  const portraitInput: PortraitInput = useMemo(() => {
    if (stats && visitor?.activated) {
      return {
        seed: stats.seed,
        countsByCategory: stats.countsByCategory,
        countsByAction: stats.countsByAction,
        visits: stats.visits,
      }
    }
    // SPA: reuse last stats portrait while a refetch is in flight.
    if (visitor?.activated && lastStatsPortraitRef.current) {
      return lastStatsPortraitRef.current
    }
    // Full remount before stats arrive — personal base seed, never guest (DEF-02).
    if (visitor?.activated && visitor.id) {
      return pendingPersonalPortraitInput(visitor.id)
    }
    return guestPortraitInput(portraitRules.guestSeed)
  }, [stats, visitor])

  useEffect(() => {
    if (stats && visitor?.activated) {
      lastStatsPortraitRef.current = {
        seed: stats.seed,
        countsByCategory: stats.countsByCategory,
        countsByAction: stats.countsByAction,
        visits: stats.visits,
      }
      return
    }
    if (!visitor?.activated) {
      lastStatsPortraitRef.current = null
    }
  }, [stats, visitor])

  const favorites = useMemo(() => new Set(stats?.favoriteIds ?? []), [stats])
  const canRecord = canRecordPersonal(visitor)

  const value: VisitorContextValue = {
    visitor,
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
    saveAction,
    checkIn,
    demoCheckIn,
    checkOut,
    favorites,
    canRecord,
    demoCheckInEnabled,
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
