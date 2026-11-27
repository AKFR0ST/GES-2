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

export function VisitorHomePage() {
  const {
    visitor,
    events,
    portraitInput,
    saving,
    activate,
    setPersonalization,
    saveAction,
    canRecord,
  } = useVisitor()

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
