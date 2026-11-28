import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  getVisitorRecommendations,
  type VisitorRecommendations,
} from '../../api/client'
import demoRoutes from '../../data/demoRoutes.json'
import { Portrait } from '../../portrait/Portrait'
import {
  PURPOSE_LABELS,
  VISIT_PURPOSES,
  formatEventDate,
  localizeVisitorMessage,
  purposeLabel,
  sanitizeRecommendationNote,
  sanitizeRecommendationReason,
  type VisitPurpose,
} from '../../visitor/labels'
import { useVisitor } from '../../visitor/VisitorContext'

const PURPOSE_STORAGE_KEY = 'ges2.selectedPurpose'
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

type GeoOffer = 'idle' | 'offer-voluntary' | 'need-geo-consent' | 'confirm-purpose'
type SelectedPurpose = VisitPurpose | 'UNKNOWN' | null
type VisitStep = 'purpose' | 'checkin' | 'done'

function loadStoredPurpose(): SelectedPurpose {
  try {
    const raw = sessionStorage.getItem(PURPOSE_STORAGE_KEY)
    if (!raw) return null
    if (raw === 'UNKNOWN') return 'UNKNOWN'
    if ((VISIT_PURPOSES as readonly string[]).includes(raw)) return raw as VisitPurpose
  } catch {
    // ignore
  }
  return null
}

export function VisitorHomePage() {
  const {
    visitor,
    events,
    stats,
    portraitInput,
    saving,
    activate,
    setPersonalization,
    setGeolocationConsent,
    saveAction,
    checkIn,
    demoCheckIn,
    checkOut,
    canRecord,
    demoCheckInEnabled,
    refresh,
  } = useVisitor()

  const [geoOffer, setGeoOffer] = useState<GeoOffer>('idle')
  const [geoHint, setGeoHint] = useState<string | null>(null)
  const [selectedPurpose, setSelectedPurpose] = useState<SelectedPurpose>(() => loadStoredPurpose())
  const [pendingCheckIn, setPendingCheckIn] = useState<
    | { voluntary: true }
    | { demo: true }
    | { latitude: number; longitude: number; accuracyMeters: number }
    | null
  >(null)
  const [pendingGeoCapturedAt, setPendingGeoCapturedAt] = useState<number | null>(null)
  const [recs, setRecs] = useState<VisitorRecommendations | null>(null)
  const [recsLoading, setRecsLoading] = useState(true)
  const [localPurposeNote, setLocalPurposeNote] = useState<string | null>(null)
  const [visitSuccess, setVisitSuccess] = useState<string | null>(null)
  const [visitStep, setVisitStep] = useState<VisitStep>(() =>
    loadStoredPurpose() != null ? 'checkin' : 'purpose',
  )

  const todayEvents = events
    .filter((event) => {
      const start = new Date(event.startsAt).getTime()
      const now = Date.now()
      return isTodayMoscow(event.startsAt) || (start >= now && start - now < 48 * 3600_000)
    })
    .slice(0, 5)

  const activated = Boolean(visitor?.activated)
  const hasVisitTrail = Boolean(stats && (stats.visits > 0 || stats.interactions > 0))

  useEffect(() => {
    let cancelled = false
    setRecsLoading(true)
    void getVisitorRecommendations()
      .then((data) => {
        if (!cancelled) setRecs(data)
      })
      .catch(() => {
        if (!cancelled) setRecs(null)
      })
      .finally(() => {
        if (!cancelled) setRecsLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [stats, visitor?.consents.PERSONALIZATION, canRecord])

  function rememberPurpose(purpose: SelectedPurpose) {
    setSelectedPurpose(purpose)
    try {
      if (purpose) sessionStorage.setItem(PURPOSE_STORAGE_KEY, purpose)
      else sessionStorage.removeItem(PURPOSE_STORAGE_KEY)
    } catch {
      // ignore
    }
  }

  async function onPurpose(purpose: VisitPurpose | 'UNKNOWN') {
    rememberPurpose(purpose)
    setVisitStep('checkin')
    if (!canRecord) {
      setLocalPurposeNote(
        purpose === 'UNKNOWN'
          ? 'Цель пока локально. Сохранится при отметке визита после создания портрета.'
          : `Выбрано: ${purposeLabel(purpose)}. Сохранится при отметке визита.`,
      )
      return
    }
    if (purpose === 'UNKNOWN') {
      setLocalPurposeNote('Цель не указана — можно отметить визит без детали.')
      return
    }
    await saveAction({
      type: 'PURPOSE_SELECTED',
      properties: { purpose },
      successMessage: `Сценарий визита: ${PURPOSE_LABELS[purpose]}`,
    })
    setLocalPurposeNote(null)
  }

  async function onRoute(routeId: string, durationMin: number) {
    if (!canRecord) {
      setLocalPurposeNote(
        `Маршрут ${durationMin} мин выбран локально. Сохранение — после создания портрета.`,
      )
      return
    }
    await saveAction({
      type: 'ROUTE_SELECTED',
      properties: { routeId, durationMin, demo: true },
      successMessage: `Выбран демо-маршрут ${durationMin} мин`,
    })
  }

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
    setGeoOffer('offer-voluntary')
    setGeoHint(hint)
    setVisitStep('checkin')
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
          'Геопозиция устарела после ожидания. GPS-ошибка ≠ успешная отметка. Можно отметить визит добровольно или запросить геолокацию снова.',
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
        // Presence unconfirmed (outside / uncertain / API error) — clear stale coords path.
        offerVoluntaryAlternate(
          'Присутствие не подтверждено. Координаты не сохраняются. GPS-ошибка ≠ успешная отметка. Можно отметить визит добровольно.',
        )
      }
      return
    }
    setGeoOffer('idle')
    setGeoHint(null)
    clearPendingGeo()
    setVisitStep('done')
    setVisitSuccess(
      'demo' in body
        ? 'Демо-визит отмечен. Это симуляция, не реальное присутствие в ГЭС-2.'
        : 'Визит отмечен. Спасибо — ваш след сохранён в портрете.',
    )
    void refresh()
    void getVisitorRecommendations().then(setRecs).catch(() => undefined)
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
      setGeoOffer('confirm-purpose')
      setVisitStep('purpose')
      setGeoHint(
        'demo' in body
          ? 'Сначала выберите цель (или «Не хочу указывать»), затем подтвердите демо-симуляцию.'
          : isGeo
            ? 'Сначала выберите цель визита. Если присутствие не подтвердится — будет предложен добровольный путь.'
            : 'Сначала выберите цель визита или «Не хочу указывать».',
      )
      return
    }
    if (isGeo) {
      setPendingGeoCapturedAt(Date.now())
    }
    void completeCheckIn(body)
  }

  async function onImAtGes2() {
    setGeoHint(null)
    setGeoOffer('idle')
    setVisitSuccess(null)
    if (!canRecord) {
      setGeoHint('Сначала создайте портрет — без профиля визит не записывается.')
      return
    }
    if (!visitor?.consents.GEOLOCATION) {
      setGeoOffer('need-geo-consent')
      setGeoHint(
        'Геолокация запрашивается только по нажатию и не в фоне. Можно отказаться и отметить визит добровольно.',
      )
      return
    }
    await requestGeoAndCheckIn()
  }

  async function requestGeoAndCheckIn() {
    if (!navigator.geolocation) {
      setGeoOffer('offer-voluntary')
      setGeoHint('Геолокация недоступна. Можно отметить визит добровольно.')
      return
    }
    if (!window.isSecureContext && window.location.hostname !== 'localhost') {
      setGeoOffer('offer-voluntary')
      setGeoHint('Без HTTPS браузер не отдаёт координаты. Можно отметить визит добровольно.')
      return
    }

    setGeoHint('Запрос разовой геопозиции…')
    await new Promise<void>((resolve) => {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          void (async () => {
            beginCheckIn({
              latitude: pos.coords.latitude,
              longitude: pos.coords.longitude,
              accuracyMeters: pos.coords.accuracy,
            })
            resolve()
          })()
        },
        (err) => {
          setGeoOffer('offer-voluntary')
          const reason =
            err.code === err.PERMISSION_DENIED
              ? 'Доступ к геолокации запрещён — приложение продолжает работать.'
              : err.code === err.TIMEOUT
                ? 'Таймаут геолокации.'
                : 'Геолокация недоступна или неточна.'
          setGeoHint(`${reason} Можно отметить визит добровольно.`)
          resolve()
        },
        { enableHighAccuracy: true, timeout: 12_000, maximumAge: 0 },
      )
    })
  }

  async function grantGeoAndRetry() {
    await setGeolocationConsent(true)
    setGeoOffer('idle')
    await requestGeoAndCheckIn()
  }

  const primaryCta = !visitor ? (
    <p className="muted">Загрузка профиля…</p>
  ) : activated ? (
    <div className="hero-cta-block">
      <Link
        className="btn btn-large"
        to="/app/portrait"
        data-testid="hero-primary-cta"
      >
        {hasVisitTrail ? 'Продолжить портрет' : 'Мой портрет'}
      </Link>
      <p className="hero-benefit">
        {visitor.consents.PERSONALIZATION
          ? 'Профиль активен — интересы и визиты меняют композицию.'
          : 'Профиль есть; включите персонализацию, чтобы сохранять следы.'}
      </p>
      {!visitor.consents.PERSONALIZATION ? (
        <button
          type="button"
          className="btn btn-secondary"
          disabled={saving}
          onClick={() => void setPersonalization(true)}
        >
          Включить персонализацию
        </button>
      ) : (
        <button
          type="button"
          className="btn-text"
          disabled={saving}
          onClick={() => void setPersonalization(false)}
        >
          Отозвать персонализацию
        </button>
      )}
      <p className="visually-hidden">Профиль активен</p>
    </div>
  ) : (
    <div className="hero-cta-block">
      <button
        type="button"
        className="btn btn-large"
        disabled={saving}
        data-testid="hero-primary-cta"
        onClick={() => void activate()}
      >
        Создать мой портрет
      </button>
      <p className="hero-benefit">
        Без регистрации — портрет сохраняется в этом устройстве как анонимный профиль.
      </p>
      <p className="visually-hidden">Гость: показан локальный базовый портрет</p>
    </div>
  )

  return (
    <section className="page visitor-home">
      <section className="visitor-hero" aria-labelledby="hero-heading">
        <p className="hero-kicker">Живой портрет ГЭС-2</p>
        <h1 id="hero-heading">Каждый визит оставляет след</h1>
        <p className="hero-lead">
          Ваши интересы и впечатления становятся произведением искусства.
        </p>
        <div className="hero-portrait-wrap">
          <Portrait
            input={portraitInput}
            className="portrait-compact"
            label={activated ? 'Ваш портрет' : 'Превью портрета'}
          />
        </div>
        {primaryCta}
      </section>

      <section className="quick-actions" aria-label="Быстрые действия">
        <a className="quick-card" href="#today-heading">
          <span className="quick-card-mark" aria-hidden="true" />
          <span className="quick-card-title">Сегодня в ГЭС-2</span>
          <span className="quick-card-sub">Ближайшие события</span>
        </a>
        <a className="quick-card" href="#routes-heading">
          <span className="quick-card-mark quick-card-mark-2" aria-hidden="true" />
          <span className="quick-card-title">Маршруты</span>
          <span className="quick-card-sub">15 / 30 / 60 мин</span>
        </a>
        <a className="quick-card" href="#checkin-heading">
          <span className="quick-card-mark quick-card-mark-3" aria-hidden="true" />
          <span className="quick-card-title">Мой визит</span>
          <span className="quick-card-sub">Отметить присутствие</span>
        </a>
        <Link className="quick-card" to="/canvas">
          <span className="quick-card-mark quick-card-mark-4" aria-hidden="true" />
          <span className="quick-card-title">Общий холст</span>
          <span className="quick-card-sub">Коллективная работа</span>
        </Link>
      </section>

      <section className="section" aria-labelledby="today-heading">
        <h2 id="today-heading">Сегодня в ГЭС-2</h2>
        <p className="muted">Демо-афиша (синтетические события, не реальная программа).</p>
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

      <section className="section foryou-section" aria-labelledby="foryou-heading">
        <h2 id="foryou-heading">Для вас</h2>
        <p className="muted">{sanitizeRecommendationNote(recs?.note)}</p>
        {recsLoading ? (
          <p className="muted">Подбираем события…</p>
        ) : !recs || recs.items.length === 0 ? (
          <p>
            Сейчас нет событий в афише.{' '}
            <Link to="/app/events">Открыть каталог</Link>
          </p>
        ) : (
          <ul className="rec-list">
            {recs.items.map((item) => (
              <li key={item.eventId} className="rec-item">
                <Link to={`/app/events/${item.eventId}`}>{item.title}</Link>
                <span className="muted"> — {formatEventDate(item.startsAt)}</span>
                <p className="rec-reason">{sanitizeRecommendationReason(item.reasonRu)}</p>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="section visit-flow" aria-labelledby="checkin-heading">
        <h2 id="checkin-heading">Мой визит</h2>
        <p className="muted">
          Короткий сценарий: цель → отметка → результат. Один наблюдаемый визит на профиль за
          календарный день (Москва). Это не билет.
        </p>

        <ol className="visit-steps" aria-label="Шаги визита">
          <li className={visitStep === 'purpose' ? 'visit-step visit-step-active' : 'visit-step'}>
            <h3>1. Цель</h3>
            {localPurposeNote ? <p className="muted">{localPurposeNote}</p> : null}
            <div className="chip-grid" role="group" aria-label="Цель визита">
              {VISIT_PURPOSES.map((purpose) => (
                <button
                  key={purpose}
                  type="button"
                  className={
                    selectedPurpose === purpose ? 'btn btn-selected' : 'btn btn-secondary'
                  }
                  disabled={saving}
                  onClick={() => void onPurpose(purpose)}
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
                onClick={() => void onPurpose('UNKNOWN')}
              >
                Не хочу указывать
              </button>
            </div>
          </li>

          <li className={visitStep === 'checkin' ? 'visit-step visit-step-active' : 'visit-step'}>
            <h3>2. Отметка</h3>
            {demoCheckInEnabled ? (
              <div className="panel demo-sim-panel">
                <p className="demo-banner">
                  Демо-режим симуляции — не реальное присутствие в ГЭС-2.
                </p>
                <p className="muted">
                  Можно попробовать сценарий посещения, даже если вы сейчас вне площадки.
                </p>
                <button
                  type="button"
                  className="btn"
                  disabled={saving || !canRecord}
                  onClick={() => beginCheckIn({ demo: true })}
                >
                  Симулировать посещение ГЭС-2
                </button>
              </div>
            ) : null}
            <div className="actions">
              <button
                type="button"
                className="btn btn-large"
                disabled={saving}
                onClick={() => void onImAtGes2()}
              >
                Я в ГЭС-2
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                disabled={saving || !canRecord}
                onClick={() => void checkOut()}
              >
                Отметить уход
              </button>
            </div>
            {geoHint ? <p className="muted">{localizeVisitorMessage(geoHint)}</p> : null}
            {geoOffer === 'need-geo-consent' ? (
              <div className="actions">
                <button
                  type="button"
                  className="btn"
                  disabled={saving}
                  onClick={() => void grantGeoAndRetry()}
                >
                  Разрешить разовую геолокацию
                </button>
                <button
                  type="button"
                  className="btn btn-secondary"
                  disabled={saving}
                  onClick={() => {
                    setGeoOffer('offer-voluntary')
                    setGeoHint('Добровольная отметка без геолокации.')
                  }}
                >
                  Без геолокации
                </button>
              </div>
            ) : null}
            {geoOffer === 'offer-voluntary' ? (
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
            {geoOffer === 'confirm-purpose' && pendingCheckIn ? (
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
                      onClick={() => rememberPurpose(purpose)}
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
                    onClick={() => rememberPurpose('UNKNOWN')}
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
                  {'demo' in pendingCheckIn
                    ? 'Подтвердить демо-симуляцию'
                    : 'Подтвердить отметку'}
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
                          'Присутствие по GPS ещё не подтверждено. Альтернатива: добровольная отметка без геолокации.',
                        )
                      }
                    >
                      Отметить посещение без геолокации
                    </button>
                  </div>
                ) : null}
              </div>
            ) : null}
          </li>

          <li className={visitStep === 'done' ? 'visit-step visit-step-active' : 'visit-step'}>
            <h3>3. Результат</h3>
            {visitSuccess ? (
              <p className="visit-success" role="status">
                {visitSuccess}
              </p>
            ) : (
              <p className="muted">После отметки здесь появится подтверждение.</p>
            )}
            {stats && canRecord ? (
              <p>
                Наблюдаемых визитов в профиле: <strong>{stats.visits}</strong>
              </p>
            ) : null}
          </li>
        </ol>
      </section>

      <section className="section" aria-labelledby="routes-heading">
        <h2 id="routes-heading">Маршруты 15 / 30 / 60 мин</h2>
        <p className="demo-banner">{demoRoutes.disclaimer}</p>
        <div className="route-list">
          {demoRoutes.routes.map((route) => (
            <article key={route.id} className="route-card">
              <h3>
                {route.durationMin} мин — {route.title}
              </h3>
              <p className="muted">{route.stops.join(' → ')}</p>
              <button
                type="button"
                className="btn"
                disabled={saving}
                onClick={() => void onRoute(route.id, route.durationMin)}
              >
                Выбрать маршрут
              </button>
            </article>
          ))}
        </div>
      </section>
    </section>
  )
}
