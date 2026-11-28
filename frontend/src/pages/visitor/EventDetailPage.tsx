import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { getEvent, type CulturalEvent } from '../../api/client'
import {
  CATEGORY_LABELS,
  formatEventDate,
  formatPrice,
  publicEventTags,
} from '../../visitor/labels'
import { useVisitor } from '../../visitor/VisitorContext'

function HeartIcon({ filled }: { filled: boolean }) {
  return (
    <svg
      className="heart-icon"
      viewBox="0 0 24 24"
      width="20"
      height="20"
      aria-hidden="true"
      focusable="false"
    >
      {filled ? (
        <path
          fill="currentColor"
          d="M12 21s-6.7-4.35-9.33-7.2C.8 11.7.5 8.6 2.4 6.7 4.1 4.95 6.85 5.1 8.5 6.7L12 10.2l3.5-3.5c1.65-1.6 4.4-1.75 6.1.0 1.9 1.9 1.6 5-.27 7.1C18.7 16.65 12 21 12 21z"
        />
      ) : (
        <path
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          d="M12.1 8.15l-.1.1-.1-.1C10.15 6.2 7.2 6.25 5.5 8c-1.75 1.8-1.55 4.55.35 6.5L12 20.1l6.15-5.6c1.9-1.95 2.1-4.7.35-6.5-1.7-1.75-4.65-1.8-6.4.15z"
        />
      )}
    </svg>
  )
}

export function EventDetailPage() {
  const { id = '' } = useParams()
  const {
    favorites,
    saving,
    saveAction,
    requestEventAction,
    canRecord,
    demoCheckInEnabled,
    identityStatus,
    activate,
  } = useVisitor()
  const [event, setEvent] = useState<CulturalEvent | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [viewRecorded, setViewRecorded] = useState(false)

  useEffect(() => {
    let cancelled = false
    setLoadError(null)
    void getEvent(id)
      .then((data) => {
        if (!cancelled) setEvent(data)
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setLoadError(err instanceof Error ? err.message : 'Событие не найдено')
        }
      })
    return () => {
      cancelled = true
    }
  }, [id])

  useEffect(() => {
    if (!event || !canRecord || viewRecorded) return
    setViewRecorded(true)
    void saveAction({
      type: 'EVENT_VIEWED',
      targetId: event.id,
    })
  }, [event, canRecord, viewRecorded, saveAction])

  if (loadError) {
    return (
      <section className="page">
        <h1>Событие</h1>
        <p role="alert">{loadError}</p>
        <Link to="/app/events">Афиша</Link>
      </section>
    )
  }

  if (!event) {
    return (
      <section className="page">
        <h1>Событие</h1>
        <p>Загрузка…</p>
      </section>
    )
  }

  const favorited = favorites.has(event.id)

  return (
    <section className="page">
      <p className="muted">
        <Link to="/app/events">Афиша</Link> / {CATEGORY_LABELS[event.category] ?? event.category}
      </p>
      <h1>{event.title}</h1>
      <p className="event-card-meta">
        {formatEventDate(event.startsAt)} · {formatPrice(event.price)} · {event.location}
      </p>
      <p>{event.description}</p>
      {publicEventTags(event.tags).length > 0 ? (
        <p className="event-card-tags">
          {publicEventTags(event.tags).map((tag) => (
            <span key={tag} className="tag">
              {tag}
            </span>
          ))}
        </p>
      ) : null}

      {identityStatus === 'GUEST' ? (
        <p className="muted" data-testid="guest-event-hint">
          Чтобы сохранить избранное,{' '}
          <button
            type="button"
            className="btn-text"
            disabled={saving}
            data-testid="enable-personalization"
            onClick={() => void activate()}
          >
            включите персонализацию
          </button>
          .
        </p>
      ) : null}

      <div className="actions">
        <button
          type="button"
          className={favorited ? 'btn-heart btn-heart-on' : 'btn-heart'}
          disabled={saving}
          aria-pressed={favorited}
          aria-label={favorited ? 'Убрать из избранного' : 'В избранное'}
          onClick={() =>
            void (favorited
              ? requestEventAction({ type: 'EVENT_UNFAVORITED', eventId: event.id })
              : requestEventAction({ type: 'EVENT_FAVORITED', eventId: event.id }))
          }
        >
          <HeartIcon filled={favorited} />
        </button>
      </div>

      <div className="panel">
        <h2>Участие</h2>
        {demoCheckInEnabled ? (
          <p className="muted compact-demo-note">Пробные действия — не реальная запись или оплата.</p>
        ) : null}
        <div className="actions">
          <button
            type="button"
            className="btn"
            disabled={saving}
            onClick={() =>
              void requestEventAction({ type: 'EVENT_REGISTERED', eventId: event.id })
            }
          >
            Записаться
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            disabled={saving}
            onClick={() =>
              void requestEventAction({ type: 'EVENT_PURCHASE_INTENT', eventId: event.id })
            }
          >
            Выбрать билет
          </button>
          {event.registrationUrl ? (
            <a
              className="btn btn-secondary"
              href={event.registrationUrl}
              target="_blank"
              rel="noreferrer"
            >
              Внешняя ссылка
            </a>
          ) : null}
        </div>
      </div>
    </section>
  )
}
