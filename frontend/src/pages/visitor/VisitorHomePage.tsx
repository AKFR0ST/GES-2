import { useState } from 'react'
import { Link } from 'react-router-dom'
import demoRoutes from '../../data/demoRoutes.json'
import { Portrait } from '../../portrait/Portrait'
import {
  PURPOSE_LABELS,
  VISIT_PURPOSES,
  formatEventDate,
  type VisitPurpose,
} from '../../visitor/labels'
import { useVisitor } from '../../visitor/VisitorContext'

function isTodayMoscow(iso: string): boolean {
  const fmt = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Moscow',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  })
  return fmt.format(new Date(iso)) === fmt.format(new Date())
}

type GeoOffer = 'idle' | 'offer-voluntary' | 'need-geo-consent'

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
    checkOut,
    canRecord,
  } = useVisitor()

  const [geoOffer, setGeoOffer] = useState<GeoOffer>('idle')
  const [geoHint, setGeoHint] = useState<string | null>(null)

  const todayEvents = events
    .filter((event) => {
      const start = new Date(event.startsAt).getTime()
      const now = Date.now()
      // «Сегодня» and near-term demo recommendations
      return isTodayMoscow(event.startsAt) || (start >= now && start - now < 48 * 3600_000)
    })
    .slice(0, 5)

  async function onPurpose(purpose: VisitPurpose) {
    await saveAction({
      type: 'PURPOSE_SELECTED',
      properties: { purpose },
      successMessage: `Сценарий визита: ${PURPOSE_LABELS[purpose]}`,
    })
  }

  async function onRoute(routeId: string, durationMin: number) {
    await saveAction({
      type: 'ROUTE_SELECTED',
      properties: { routeId, durationMin, demo: true },
      successMessage: `Выбран демо-маршрут ${durationMin} мин`,
    })
  }

  async function onImAtGes2() {
    setGeoHint(null)
    setGeoOffer('idle')
    if (!canRecord) {
      setGeoHint('Сначала сохраните портрет — без профиля визит не записывается.')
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
      setGeoHint('Геолокация недоступна в этом браузере. Можно отметить визит добровольно (ниже доказательность).')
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
            const result = await checkIn({
              latitude: pos.coords.latitude,
              longitude: pos.coords.longitude,
              accuracyMeters: pos.coords.accuracy,
            })
            if (!result) {
              setGeoOffer('offer-voluntary')
              setGeoHint(
                'Геопроверка не подтвердила присутствие (неточно / вне радиуса / отказ API). Координаты не сохраняются. Можно отметить визит добровольно.',
              )
            } else {
              setGeoOffer('idle')
              setGeoHint(null)
            }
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
                : ' Без PERSONALIZATION аналитика не пишется.'}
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
              Гость: показан локальный базовый портрет. Каталог работает без профиля; персональная
              аналитика появится после сохранения.
            </p>
            <button
              type="button"
              className="btn btn-large"
              disabled={saving}
              onClick={() => void activate()}
            >
              Сохранить мой портрет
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

      <section className="section" aria-labelledby="checkin-heading">
        <h2 id="checkin-heading">Наблюдаемый визит</h2>
        <p className="muted">
          Один профиль = один наблюдаемый визит за календарный день (Москва). GPS не равен билету;
          повторный check-in не увеличивает счётчик. Счётчики входов и билеты — отдельные метрики.
        </p>
        {stats && canRecord ? (
          <p>
            Наблюдаемых визитов в профиле: <strong>{stats.visits}</strong>
          </p>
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
        {geoHint ? <p className="muted">{geoHint}</p> : null}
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
                setGeoHint('Добровольная отметка без GPS (ниже доказательность).')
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
            onClick={() =>
              void checkIn({ voluntary: true }).then((result) => {
                if (result) {
                  setGeoOffer('idle')
                  setGeoHint(null)
                }
              })
            }
          >
            Добровольный check-in без GPS
          </button>
        ) : null}
      </section>

      <section className="section" aria-labelledby="purpose-heading">
        <h2 id="purpose-heading">Сценарий визита</h2>
        <p className="muted">
          {canRecord
            ? 'Выбор сохранится в профиле.'
            : 'Можно выбрать локально; сохранение — после активации.'}
        </p>
        <div className="chip-grid" role="group" aria-label="Сценарии визита">
          {VISIT_PURPOSES.map((purpose) => (
            <button
              key={purpose}
              type="button"
              className="btn btn-secondary"
              disabled={saving}
              onClick={() => void onPurpose(purpose)}
            >
              {PURPOSE_LABELS[purpose]}
            </button>
          ))}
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
