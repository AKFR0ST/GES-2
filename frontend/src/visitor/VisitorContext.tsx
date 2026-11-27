import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import {
  activateVisitor,
  canRecordPersonal,
  checkInVisit,
  checkOutVisit,
  getVisitor,
  getVisitorStats,
  listEvents,
  newEventId,
  recordActivity,
  updateConsent,
  type CulturalEvent,
  type VisitCheckResult,
  type VisitorProfile,
  type VisitorStats,
} from '../api/client'
import { guestPortraitInput, type PortraitInput } from '../portrait/portraitGenerator'
import { portraitRules } from '../portrait/portraitRules'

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
  checkOut: () => Promise<VisitCheckResult | null>
  favorites: Set<string>
  canRecord: boolean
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

  const refresh = useCallback(async () => {
    const [profile, catalog] = await Promise.all([getVisitor(), listEvents()])
    setVisitor(profile)
    setEvents(catalog)
    if (canRecordPersonal(profile)) {
      setStats(await getVisitorStats())
    } else {
      setStats(null)
    }
  }, [])

  useEffect(() => {
    setLoading(true)
    void refresh()
      .catch((err: unknown) => {
        setError(err instanceof Error ? err.message : 'Не удалось загрузить данные')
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
      setError(err instanceof Error ? err.message : 'Активация не удалась')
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
        setError(err instanceof Error ? err.message : 'Не удалось обновить согласие')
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
            : 'Согласие на геолокацию отозвано. Приложение работает без GPS.',
        )
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Не удалось обновить согласие GEOLOCATION')
        throw err
      } finally {
        setSaving(false)
      }
    },
    [refresh],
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
        setFlash('Сначала сохраните портрет и включите PERSONALIZATION.')
        return null
      }
      setSaving(true)
      setError(null)
      try {
        const result = await checkInVisit(body)
        setStats(await getVisitorStats())
        setFlash(result.message)
        return result
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Не удалось отметить визит')
        setFlash(null)
        return null
      } finally {
        setSaving(false)
      }
    },
    [visitor],
  )

  const checkOut = useCallback(async () => {
    if (!canRecordPersonal(visitor)) {
      setFlash('Сначала сохраните портрет и включите PERSONALIZATION.')
      return null
    }
    setSaving(true)
    setError(null)
    try {
      const result = await checkOutVisit(true)
      setStats(await getVisitorStats())
      const duration =
        result.durationSecondsEstimate != null
          ? ` Оценка длительности: ${Math.round(result.durationSecondsEstimate / 60)} мин (подвыборка, не вся аудитория).`
          : ''
      setFlash(`${result.message}${duration}`)
      return result
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось отметить уход')
      setFlash(null)
      return null
    } finally {
      setSaving(false)
    }
  }, [visitor])

  const saveAction = useCallback(
    async (input: {
      type: string
      targetId?: string
      properties?: Record<string, unknown>
      successMessage?: string
    }) => {
      if (!canRecordPersonal(visitor)) {
        setFlash('Без активации и согласия PERSONALIZATION действия не сохраняются.')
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
        // Re-fetch stats after save — do not treat optimistic UI as persisted.
        setStats(await getVisitorStats())
        const profile = await getVisitor()
        setVisitor(profile)
        if (input.successMessage) setFlash(input.successMessage)
        return true
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Не удалось сохранить действие')
        setFlash(null)
        return false
      } finally {
        setSaving(false)
      }
    },
    [visitor],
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
    return guestPortraitInput(portraitRules.guestSeed)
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
    saveAction,
    checkIn,
    checkOut,
    favorites,
    canRecord,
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
