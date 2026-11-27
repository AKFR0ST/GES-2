import { useEffect, useState } from 'react'
import {
  activateVisitor,
  getVisitor,
  getVisitorStats,
  listEvents,
  newEventId,
  recordActivity,
  updateConsent,
  type CulturalEvent,
  type VisitorProfile,
  type VisitorStats,
} from '../api/client'

export function AppPage() {
  const [visitor, setVisitor] = useState<VisitorProfile | null>(null)
  const [events, setEvents] = useState<CulturalEvent[]>([])
  const [stats, setStats] = useState<VisitorStats | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function refresh() {
    const [profile, catalog] = await Promise.all([getVisitor(), listEvents()])
    setVisitor(profile)
    setEvents(catalog)
    if (profile.activated && profile.consents.PERSONALIZATION) {
      setStats(await getVisitorStats())
    } else {
      setStats(null)
    }
  }

  useEffect(() => {
    void refresh().catch((err: unknown) => {
      setMessage(err instanceof Error ? err.message : 'Failed to load')
    })
  }, [])

  async function onActivate() {
    setBusy(true)
    setMessage(null)
    try {
      await activateVisitor()
      await refresh()
      setMessage('Профиль активирован. Cookie HttpOnly сохранит его после перезагрузки.')
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Activation failed')
    } finally {
      setBusy(false)
    }
  }

  async function onTogglePersonalization(granted: boolean) {
    setBusy(true)
    setMessage(null)
    try {
      await updateConsent('PERSONALIZATION', granted)
      await refresh()
      setMessage(
        granted
          ? 'PERSONALIZATION включена.'
          : 'PERSONALIZATION отозвана: персональный след очищен.',
      )
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Consent update failed')
    } finally {
      setBusy(false)
    }
  }

  async function onView(event: CulturalEvent) {
    if (!visitor?.activated || !visitor.consents.PERSONALIZATION) {
      setMessage('Нужна активация и согласие PERSONALIZATION для записи действий.')
      return
    }
    setBusy(true)
    try {
      await recordActivity({
        eventId: newEventId(),
        type: 'EVENT_VIEWED',
        targetId: event.id,
      })
      await refresh()
      setMessage(`Просмотр записан: ${event.title}`)
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Activity failed')
    } finally {
      setBusy(false)
    }
  }

  async function onFavorite(event: CulturalEvent, favorited: boolean) {
    if (!visitor?.activated || !visitor.consents.PERSONALIZATION) {
      setMessage('Нужна активация и согласие PERSONALIZATION для записи действий.')
      return
    }
    setBusy(true)
    try {
      await recordActivity({
        eventId: newEventId(),
        type: favorited ? 'EVENT_FAVORITED' : 'EVENT_UNFAVORITED',
        targetId: event.id,
      })
      await refresh()
      setMessage(favorited ? `В избранном: ${event.title}` : `Убрано из избранного: ${event.title}`)
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Activity failed')
    } finally {
      setBusy(false)
    }
  }

  const favorites = new Set(stats?.favoriteIds ?? [])

  return (
    <section className="page app-page">
      <h1>Каталог</h1>
      <p>
        Публичный каталог доступен без профиля. Активация создаёт анонимный профиль и cookie —
        без пароля и обязательного email.
      </p>

      <div className="panel">
        <h2>Профиль</h2>
        {visitor == null ? (
          <p>Загрузка…</p>
        ) : visitor.activated ? (
          <>
            <p className="mono">id: {visitor.id}</p>
            <p>
              PERSONALIZATION:{' '}
              {visitor.consents.PERSONALIZATION ? 'да' : 'нет'} · GEOLOCATION:{' '}
              {visitor.consents.GEOLOCATION ? 'да' : 'нет'} · MARKETING:{' '}
              {visitor.consents.MARKETING ? 'да' : 'нет'}
            </p>
            <div className="actions">
              {visitor.consents.PERSONALIZATION ? (
                <button
                  type="button"
                  className="btn"
                  disabled={busy}
                  onClick={() => void onTogglePersonalization(false)}
                >
                  Отозвать персонализацию
                </button>
              ) : (
                <button
                  type="button"
                  className="btn"
                  disabled={busy}
                  onClick={() => void onTogglePersonalization(true)}
                >
                  Включить персонализацию
                </button>
              )}
            </div>
          </>
        ) : (
          <>
            <p>Гость: профиль ещё не активирован. GET /api/visitor профиль не создаёт.</p>
            <button type="button" className="btn" disabled={busy} onClick={() => void onActivate()}>
              Активировать анонимный профиль
            </button>
          </>
        )}
      </div>

      {stats ? (
        <div className="panel">
          <h2>Статистика портрета</h2>
          <p>
            seed={stats.seed} · interactions={stats.interactions} · visits={stats.visits} (Stage 5)
          </p>
          <p className="muted">
            Избранное (текущее состояние):{' '}
            {stats.favoriteIds.length ? stats.favoriteIds.join(', ') : '—'}
          </p>
        </div>
      ) : null}

      {message ? <p className="flash">{message}</p> : null}

      <div className="event-list">
        {events.map((event) => (
          <article key={event.id} className="event-item">
            <h2>{event.title}</h2>
            <p className="muted">
              {event.category} · {new Date(event.startsAt).toLocaleString('ru-RU')} ·{' '}
              {event.location}
            </p>
            <p>{event.description}</p>
            <div className="actions">
              <button
                type="button"
                className="btn"
                disabled={busy}
                onClick={() => void onView(event)}
              >
                Смотреть
              </button>
              {favorites.has(event.id) ? (
                <button
                  type="button"
                  className="btn"
                  disabled={busy}
                  onClick={() => void onFavorite(event, false)}
                >
                  Убрать из избранного
                </button>
              ) : (
                <button
                  type="button"
                  className="btn"
                  disabled={busy}
                  onClick={() => void onFavorite(event, true)}
                >
                  В избранное
                </button>
              )}
            </div>
          </article>
        ))}
      </div>
    </section>
  )
}
