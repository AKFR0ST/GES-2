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
  consentLabel,
  formatEventDate,
  localizeVisitorMessage,
  purposeLabel,
  type VisitPurpose,
} from '../../visitor/labels'
import { useVisitor } from '../../visitor/VisitorContext'

const PURPOSE_STORAGE_KEY = 'ges2.selectedPurpose'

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
  const [recs, setRecs] = useState<VisitorRecommendations | null>(null)
  const [localPurposeNote, setLocalPurposeNote] = useState<string | null>(null)

  const todayEvents = events
    .filter((event) => {
      const start = new Date(event.startsAt).getTime()
      const now = Date.now()
      return isTodayMoscow(event.startsAt) || (start >= now && start - now < 48 * 3600_000)
    })
    .slice(0, 5)

  useEffect(() => {
    void getVisitorRecommendations()
      .then(setRecs)
      .catch(() => setRecs(null))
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
    if (!canRecord) {
      setLocalPurposeNote(
        purpose === 'UNKNOWN'
          ? 'Локально: цель не указана. Сохранится при отметке визита после создания портрета.'
          : `Локально выбрано: ${purposeLabel(purpose)}. Сохранится при отметке визита после создания портрета.`,
      )
      return
    }
    if (purpose === 'UNKNOWN') {
      setLocalPurposeNote('Цель: не указано. При отметке визита подтвердите выбор.')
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
        `Локально выбран демо-маршрут ${durationMin} мин. Сохранение — после создания портрета.`,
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

  async function completeCheckIn(
    body:
      | { voluntary: true }
      | { demo: true }
      | { latitude: number; longitude: number; accuracyMeters: number },
  ) {
    const result =
      'demo' in body
        ? await demoCheckIn({ ...purposePayload() })
        : await checkIn({ ...body, ...purposePayload() })
    if (!result) {
      if (!('voluntary' in body) && !('demo' in body)) {
        setGeoOffer('offer-voluntary')
        setGeoHint(
          'Геопроверка не подтвердила присутствие (неточно / вне радиуса / отказ API). Координаты не сохраняются. Можно отметить визит добровольно.',
        )
      }
      return
    }
    setGeoOffer('idle')
    setGeoHint(null)
    setPendingCheckIn(null)
    void refresh()
    void getVisitorRecommendations().then(setRecs).catch(() => undefined)
  }

  function beginCheckIn(
    body:
      | { voluntary: true }
      | { demo: true }
      | { latitude: number; longitude: number; accuracyMeters: number },
  ) {
    if (selectedPurpose == null) {
      setPendingCheckIn(body)
      setGeoOffer('confirm-purpose')
      setGeoHint(
        'demo' in body
          ? 'Выберите цель (или «Не хочу указывать») и подтвердите демо-симуляцию.'
          : 'Выберите цель визита или «Не хочу указывать», затем подтвердите отметку.',
      )
      return
    }
    void completeCheckIn(body)
  }

  async function onImAtGes2() {
    setGeoHint(null)
    setGeoOffer('idle')
    if (!canRecord) {
      setGeoHint('Сначала создайте портрет — без профиля визит не записывается.')
      return
    }
    if (!visitor?.consents.GEOLOCATION) {
      setGeoOffer('need-geo-consent')
      setGeoHint(
        'Геолокация запрашивается только по нажатию «Я в ГЭС-2» и не в фоне. Можно отказаться и отметить визит добровольно.',
      )
      return
    }
    await requestGeoAndCheckIn()
  }

  async function requestGeoAndCheckIn() {
    if (!navigator.geolocation) {
      setGeoOffer('offer-voluntary')
      setGeoHint(
        'Геолокация недоступна в этом браузере. Можно отметить визит добровольно (ниже доказательность).',
      )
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
          setGeoHint(`${reason} Можно отметить визит добровольно (ниже доказательность).`)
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

  return (
    <section className="page visitor-home">
      <h1>Живой портрет</h1>
      <p className="lead">
        Мобильный прототип ГЭС-2. Портрет — временная монохромная композиция; дизайнер сможет
        заменить правила без смены API.
      </p>

      <Portrait
        input={portraitInput}
        label={
          visitor?.activated
            ? 'Ваш персональный портрет'
            : 'Локальный базовый портрет гостя'
        }
      />

      <div className="panel">
        {!visitor ? (
          <p>Загрузка профиля…</p>
        ) : visitor.activated ? (
          <>
            <p>
              Профиль активен.
              {visitor.consents.PERSONALIZATION
                ? ' Персональные действия сохраняются.'
                : ` Без согласия «${consentLabel('PERSONALIZATION')}» аналитика не пишется.`}
            </p>
            <div className="actions">
              {visitor.consents.PERSONALIZATION ? (
                <button
                  type="button"
                  className="btn"
                  disabled={saving}
                  onClick={() => void setPersonalization(false)}
                >
                  Отозвать персонализацию
                </button>
              ) : (
                <button
                  type="button"
                  className="btn"
                  disabled={saving}
                  onClick={() => void setPersonalization(true)}
                >
                  Включить персонализацию
                </button>
              )}
              <Link className="btn btn-secondary" to="/app/portrait">
                Открыть портрет
              </Link>
            </div>
          </>
        ) : (
          <>
            <p>
              Гость: показан локальный базовый портрет. Каталог и афиша доступны без профиля;
              персональная аналитика появится после создания портрета.
            </p>
            <button
              type="button"
              className="btn btn-large"
              disabled={saving}
              onClick={() => void activate()}
            >
              Создать мой портрет
            </button>
          </>
        )}
      </div>

      <section className="section" aria-labelledby="today-heading">
        <h2 id="today-heading">Сегодня в ГЭС-2</h2>
        <p className="muted">Демо-афиша (синтетические события, не реальная программа).</p>
        {todayEvents.length === 0 ? (
          <p>Сейчас нет ближайших демо-событий.</p>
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

      <section className="section" aria-labelledby="foryou-heading">
        <h2 id="foryou-heading">Для вас</h2>
        <p className="muted">
          {recs?.note ??
            'Подборка текущих событий. Персонализация появится после действий в профиле.'}
        </p>
        {!recs || recs.items.length === 0 ? (
          <p>Сейчас нет рекомендаций в афише.</p>
        ) : (
          <ul className="simple-list">
            {recs.items.map((item) => (
              <li key={item.eventId}>
                <Link to={`/app/events/${item.eventId}`}>{item.title}</Link>
                <span className="muted"> — {formatEventDate(item.startsAt)}</span>
                <p className="muted">{item.reasonRu}</p>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="section" aria-labelledby="checkin-heading">
        <h2 id="checkin-heading">Мой визит</h2>
        <p className="muted">
          Один профиль = один наблюдаемый визит за календарный день (Москва). Геолокация не равна
          билету; повторная отметка не увеличивает счётчик. Счётчики входов и билеты — отдельные
          метрики.
        </p>
        {stats && canRecord ? (
          <p>
            Наблюдаемых визитов в профиле: <strong>{stats.visits}</strong>
          </p>
        ) : null}
        {demoCheckInEnabled ? (
          <div className="panel demo-sim-panel">
            <p className="demo-banner">Демо-режим симуляции — не реальное присутствие в ГЭС-2.</p>
            <p className="muted">
              Вы можете попробовать сценарий посещения, даже если сейчас находитесь вне ГЭС-2.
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
                setGeoHint('Добровольная отметка без геолокации (ниже доказательность).')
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
              {'demo' in pendingCheckIn ? 'Подтвердить демо-симуляцию' : 'Подтвердить отметку'}
            </button>
          </div>
        ) : null}
      </section>

      <section className="section" aria-labelledby="purpose-heading">
        <h2 id="purpose-heading">Цель</h2>
        <p className="muted">
          {canRecord
            ? 'Выбор сохраняется как намерение; к физическому визиту привязывается только при отметке.'
            : 'Можно выбрать локально до создания портрета; к визиту привяжется при отметке.'}
        </p>
        {localPurposeNote ? <p className="muted">{localPurposeNote}</p> : null}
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
