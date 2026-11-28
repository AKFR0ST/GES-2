import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { FloorPlan } from '../../components/FloorPlan'
import { HomeCollectivePortrait } from '../../components/HomeCollectivePortrait'
import {
  PURPOSE_LABELS,
  VISIT_PURPOSES,
  formatEventDate,
  localizeVisitorMessage,
  purposeLabel,
  type VisitPurpose,
} from '../../visitor/labels'
import { useVisitor } from '../../visitor/VisitorContext'

/** Stale GPS must not be reused after a long purpose-confirm delay. */
const PENDING_GEO_MAX_AGE_MS = 60_000

function isTodayMoscow(iso: string): boolean {
  const fmt = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Moscow',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  })
  return fmt.format(new Date(iso)) === fmt.format(new Date())
}

type SelectedPurpose = VisitPurpose | 'UNKNOWN' | null
type GeoUiState =
  | 'idle'
  | 'locating'
  | 'near'
  | 'outside'
  | 'failed'
  | 'need-consent'
  | 'offer-voluntary'
  | 'confirm-purpose'
  | 'checked-in'

export function VisitorHomePage() {
  const {
    visitor,
    events,
    saving,
    activate,
    setPersonalization,
    setGeolocationConsent,
    saveAction,
    checkIn,
    demoCheckIn,
    canRecord,
    demoCheckInEnabled,
    refresh,
  } = useVisitor()

  const [geoState, setGeoState] = useState<GeoUiState>('idle')
  const [geoHint, setGeoHint] = useState<string | null>(null)
  const [selectedPurpose, setSelectedPurpose] = useState<SelectedPurpose>(null)
  const [pendingCheckIn, setPendingCheckIn] = useState<
    | { voluntary: true }
    | { demo: true }
    | { latitude: number; longitude: number; accuracyMeters: number }
    | null
  >(null)
  const [pendingGeoCapturedAt, setPendingGeoCapturedAt] = useState<number | null>(null)
  const [visitMarked, setVisitMarked] = useState(false)
  const autoGeoTriedRef = useRef(false)
  const geoDeniedRef = useRef(false)

  const todayEvents = events
    .filter((event) => {
      const start = new Date(event.startsAt).getTime()
      const now = Date.now()
      return isTodayMoscow(event.startsAt) || (start >= now && start - now < 48 * 3600_000)
    })
    .slice(0, 5)

  const upcomingEvents = events
    .filter((event) => new Date(event.startsAt).getTime() >= Date.now())
    .slice(0, 5)

  const personalizationOn = Boolean(visitor?.consents.PERSONALIZATION)
  const showPersonalizationCta = Boolean(visitor) && !personalizationOn

  function purposePayload(): { confirmPurpose: true; purpose?: string } {
    if (selectedPurpose === 'UNKNOWN') {
      return { confirmPurpose: true, purpose: 'UNKNOWN' }
    }
    if (selectedPurpose) {
      return { confirmPurpose: true, purpose: selectedPurpose }
    }
    return { confirmPurpose: true, purpose: 'UNKNOWN' }
  }

  function clearPendingGeo() {
    setPendingCheckIn(null)
    setPendingGeoCapturedAt(null)
  }

  function offerVoluntaryAlternate(hint: string) {
    clearPendingGeo()
    setGeoState('offer-voluntary')
    setGeoHint(hint)
  }

  async function completeCheckIn(
    body:
      | { voluntary: true }
      | { demo: true }
      | { latitude: number; longitude: number; accuracyMeters: number },
  ) {
    const isGeo = !('voluntary' in body) && !('demo' in body)
    if (isGeo && pendingGeoCapturedAt != null) {
      const age = Date.now() - pendingGeoCapturedAt
      if (age > PENDING_GEO_MAX_AGE_MS) {
        offerVoluntaryAlternate(
          'Геопозиция устарела. Можно отметить посещение добровольно или определить местоположение снова.',
        )
        return
      }
    }

    const result =
      'demo' in body
        ? await demoCheckIn({ ...purposePayload() })
        : await checkIn({ ...body, ...purposePayload() })
    if (!result) {
      if (isGeo) {
        offerVoluntaryAlternate(
          'Присутствие не подтверждено. Можно отметить посещение добровольно.',
        )
      }
      return
    }
    clearPendingGeo()
    setGeoHint(null)
    setGeoState('checked-in')
    setVisitMarked(true)
    // Do not carry purpose into a later visit without a fresh choice.
    setSelectedPurpose(null)
    void refresh()
  }

  function beginCheckIn(
    body:
      | { voluntary: true }
      | { demo: true }
      | { latitude: number; longitude: number; accuracyMeters: number },
  ) {
    const isGeo = !('voluntary' in body) && !('demo' in body)
    if (selectedPurpose == null) {
      setPendingCheckIn(body)
      setPendingGeoCapturedAt(isGeo ? Date.now() : null)
      setGeoState('confirm-purpose')
      setGeoHint('Выберите цель визита или «Не хочу указывать», затем подтвердите отметку.')
      return
    }
    if (isGeo) {
      setPendingGeoCapturedAt(Date.now())
    }
    void completeCheckIn(body)
  }

  async function enablePersonalization() {
    if (!visitor) return
    if (!visitor.activated) {
      await activate()
      return
    }
    await setPersonalization(true)
  }

  async function onPurpose(purpose: VisitPurpose | 'UNKNOWN') {
    setSelectedPurpose(purpose)
    if (!canRecord) return
    if (purpose === 'UNKNOWN') return
    await saveAction({
      type: 'PURPOSE_SELECTED',
      properties: { purpose },
    })
  }

  const requestGeoAndCheckIn = useCallback(async () => {
    if (!navigator.geolocation) {
      offerVoluntaryAlternate('Не удалось определить местоположение. Можно отметить посещение добровольно.')
      return
    }
    if (!window.isSecureContext && window.location.hostname !== 'localhost') {
      offerVoluntaryAlternate('Без HTTPS браузер не отдаёт координаты. Можно отметить посещение добровольно.')
      return
    }

    setGeoState('locating')
    setGeoHint(null)
    await new Promise<void>((resolve) => {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          void (async () => {
            setPendingGeoCapturedAt(Date.now())
            beginCheckIn({
              latitude: pos.coords.latitude,
              longitude: pos.coords.longitude,
              accuracyMeters: pos.coords.accuracy,
            })
            resolve()
          })()
        },
        (err) => {
          if (err.code === err.PERMISSION_DENIED) {
            geoDeniedRef.current = true
          }
          const reason =
            err.code === err.PERMISSION_DENIED
              ? 'Требуется разрешение на геолокацию.'
              : err.code === err.TIMEOUT
                ? 'Не удалось определить местоположение (таймаут).'
                : 'Не удалось определить местоположение.'
          offerVoluntaryAlternate(`${reason} Можно отметить посещение добровольно.`)
          resolve()
        },
        { enableHighAccuracy: true, timeout: 12_000, maximumAge: 0 },
      )
    })
  // beginCheckIn closes over selectedPurpose; intentional for user-driven flow
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedPurpose, canRecord])

  async function grantGeoAndRetry() {
    await setGeolocationConsent(true)
    setGeoState('idle')
    await requestGeoAndCheckIn()
  }

  async function onMarkVisit() {
    setVisitMarked(false)
    setGeoHint(null)
    if (!canRecord) {
      setGeoHint('Сначала включите персонализацию — без профиля посещение не записывается.')
      return
    }

    if (demoCheckInEnabled) {
      beginCheckIn({ demo: true })
      return
    }

    if (!visitor?.consents.GEOLOCATION) {
      setGeoState('need-consent')
      setGeoHint(
        'Координаты нужны, чтобы отметить посещение ГЭС-2. Браузер запросит разрешение. Системный запрос не заменяет согласие в приложении.',
      )
      return
    }
    await requestGeoAndCheckIn()
  }

  // One-shot auto geo when already consented + permission likely granted (real mode only).
  useEffect(() => {
    if (autoGeoTriedRef.current || geoDeniedRef.current) return
    if (!canRecord || demoCheckInEnabled || visitMarked) return
    if (!visitor?.consents.GEOLOCATION) return
    if (typeof navigator === 'undefined' || !navigator.permissions) return

    autoGeoTriedRef.current = true
    void navigator.permissions
      .query({ name: 'geolocation' as PermissionName })
      .then((status) => {
        if (status.state === 'granted' && !geoDeniedRef.current) {
          void requestGeoAndCheckIn()
        }
      })
      .catch(() => {
        // Permissions API unavailable — skip auto check.
      })
  }, [canRecord, demoCheckInEnabled, visitMarked, visitor?.consents.GEOLOCATION, requestGeoAndCheckIn])

  const locationStatusText = (() => {
    if (visitMarked || geoState === 'checked-in') return 'Посещение отмечено'
    if (geoState === 'locating') return 'Определяем местоположение…'
    if (geoState === 'near') return 'Вы рядом с ГЭС-2'
    if (geoState === 'outside') return 'Вы вне зоны ГЭС-2'
    if (geoState === 'failed') return 'Не удалось определить местоположение'
    return null
  })()

  return (
    <section className="page visitor-home">
      <header className="home-header">
        <p className="home-brand">ГЭС-2</p>
        <h1 className="visually-hidden">Главная</h1>
      </header>

      <section className="section visit-block" aria-labelledby="checkin-heading">
        <h2 id="checkin-heading">Посещение</h2>

        {demoCheckInEnabled ? (
          <p className="muted compact-demo-note" data-testid="demo-checkin-note">
            Демонстрационный сценарий — GPS не запрашивается.
          </p>
        ) : (
          <p className="muted">
            Определите местоположение, чтобы отметить посещение ГЭС-2.
          </p>
        )}

        {locationStatusText ? (
          <p className="visit-success" role="status" data-testid="visit-status">
            {locationStatusText}
          </p>
        ) : null}

        {geoHint ? <p className="muted">{localizeVisitorMessage(geoHint)}</p> : null}

        <div className="actions">
          <button
            type="button"
            className="btn btn-large"
            disabled={saving || geoState === 'locating'}
            data-testid="mark-visit-cta"
            onClick={() => void onMarkVisit()}
          >
            {geoState === 'locating'
              ? 'Определяем…'
              : demoCheckInEnabled
                ? 'Отметить посещение'
                : geoState === 'idle' && !visitMarked
                  ? 'Определить местоположение'
                  : 'Отметить посещение'}
          </button>
        </div>

        {geoState === 'need-consent' ? (
          <div className="actions">
            <button
              type="button"
              className="btn"
              disabled={saving}
              onClick={() => void grantGeoAndRetry()}
            >
              Разрешить и продолжить
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              disabled={saving}
              onClick={() => {
                setGeoState('offer-voluntary')
                setGeoHint('Добровольная отметка без геолокации.')
              }}
            >
              Без геолокации
            </button>
          </div>
        ) : null}

        {geoState === 'offer-voluntary' ? (
          <button
            type="button"
            className="btn"
            disabled={saving || !canRecord}
            data-testid="voluntary-checkin"
            onClick={() => beginCheckIn({ voluntary: true })}
          >
            Отметить посещение
          </button>
        ) : null}

        {geoState === 'confirm-purpose' && pendingCheckIn ? (
          <div className="panel">
            <p>Подтвердите цель для этого визита:</p>
            <div className="chip-grid" role="group" aria-label="Цель визита">
              {VISIT_PURPOSES.map((purpose) => (
                <button
                  key={purpose}
                  type="button"
                  className={
                    selectedPurpose === purpose ? 'btn btn-selected' : 'btn btn-secondary'
                  }
                  disabled={saving}
                  onClick={() => setSelectedPurpose(purpose)}
                >
                  {PURPOSE_LABELS[purpose]}
                </button>
              ))}
              <button
                type="button"
                className={
                  selectedPurpose === 'UNKNOWN' ? 'btn btn-selected' : 'btn btn-secondary'
                }
                disabled={saving}
                onClick={() => setSelectedPurpose('UNKNOWN')}
              >
                Не хочу указывать
              </button>
            </div>
            <button
              type="button"
              className="btn"
              disabled={saving || selectedPurpose == null}
              onClick={() => void completeCheckIn(pendingCheckIn)}
            >
              Подтвердить отметку
            </button>
            {!('voluntary' in pendingCheckIn) && !('demo' in pendingCheckIn) ? (
              <div className="actions" style={{ marginTop: '0.75rem' }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  disabled={saving || !canRecord}
                  data-testid="voluntary-checkin-alternate"
                  onClick={() =>
                    offerVoluntaryAlternate(
                      'Присутствие по GPS ещё не подтверждено. Альтернатива: добровольная отметка.',
                    )
                  }
                >
                  Отметить посещение без геолокации
                </button>
              </div>
            ) : null}
          </div>
        ) : null}
      </section>

      {showPersonalizationCta ? (
        <section className="section" aria-labelledby="personalization-heading">
          <h2 id="personalization-heading" className="visually-hidden">
            Персонализация
          </h2>
          <p className="muted">Сохраняйте впечатления в личном портрете.</p>
          <button
            type="button"
            className="btn"
            disabled={saving}
            data-testid="enable-personalization"
            onClick={() => void enablePersonalization()}
          >
            Включить персонализацию
          </button>
        </section>
      ) : null}

      <FloorPlan />

      <HomeCollectivePortrait />

      <section className="section" aria-labelledby="purpose-heading">
        <h2 id="purpose-heading">Цель визита</h2>
        <p className="muted">По желанию — не обязательно.</p>
        <div className="chip-grid" role="group" aria-label="Цель визита">
          {VISIT_PURPOSES.map((purpose) => (
            <button
              key={purpose}
              type="button"
              className={selectedPurpose === purpose ? 'btn btn-selected' : 'btn btn-secondary'}
              disabled={saving}
              onClick={() => void onPurpose(purpose)}
            >
              {PURPOSE_LABELS[purpose]}
            </button>
          ))}
          <button
            type="button"
            className={selectedPurpose === 'UNKNOWN' ? 'btn btn-selected' : 'btn btn-secondary'}
            disabled={saving}
            onClick={() => void onPurpose('UNKNOWN')}
          >
            Не хочу указывать
          </button>
        </div>
        {selectedPurpose && selectedPurpose !== 'UNKNOWN' ? (
          <p className="muted visually-hidden">Выбрано: {purposeLabel(selectedPurpose)}</p>
        ) : null}
      </section>

      <section className="section" aria-labelledby="today-heading">
        <h2 id="today-heading">Сегодня в ГЭС-2</h2>
        {todayEvents.length === 0 ? (
          <p>
            Сейчас нет ближайших событий.{' '}
            <Link className="text-link" to="/app/events">
              Смотреть всю афишу
            </Link>
          </p>
        ) : (
          <ul className="simple-list">
            {todayEvents.map((event) => (
              <li key={event.id}>
                <Link to={`/app/events/${event.id}`}>{event.title}</Link>
                <span className="muted"> — {formatEventDate(event.startsAt)}</span>
              </li>
            ))}
          </ul>
        )}
        <Link className="text-link" to="/app/events">
          Вся афиша
        </Link>
      </section>

      <section className="section" aria-labelledby="upcoming-heading">
        <h2 id="upcoming-heading">Ближайшие мероприятия</h2>
        {upcomingEvents.length === 0 ? (
          <p className="muted">Нет запланированных событий в каталоге.</p>
        ) : (
          <ul className="simple-list">
            {upcomingEvents.map((event) => (
              <li key={event.id}>
                <Link to={`/app/events/${event.id}`}>{event.title}</Link>
                <span className="muted"> — {formatEventDate(event.startsAt)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </section>
  )
}
