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

export function EventDetailPage() {
  const { id = '' } = useParams()
  const { favorites, saving, saveAction, canRecord } = useVisitor()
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
        <Link to="/app/events">К афише</Link>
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

      <div className="actions">
        <button
          type="button"
          className="btn"
          disabled={saving}
          aria-pressed={favorited}
          onClick={() =>
            void saveAction({
              type: favorited ? 'EVENT_UNFAVORITED' : 'EVENT_FAVORITED',
              targetId: event.id,
              successMessage: favorited ? 'Убрано из избранного' : 'В избранном',
            })
          }
        >
          {favorited ? 'Убрать из избранного' : 'В избранное'}
        </button>
      </div>

      <div className="panel">
        <h2>Демо-запись / покупка</h2>
        <p className="demo-banner">
          Это демо-кнопки прототипа. Они не оформляют реальную регистрацию или оплату.
        </p>
        <div className="actions">
          <button
            type="button"
            className="btn btn-secondary"
            disabled={saving}
            onClick={() =>
              void saveAction({
                type: 'EVENT_REGISTERED',
                targetId: event.id,
                properties: { demo: true },
                successMessage: 'Демо-регистрация записана (не реальная запись)',
              })
            }
          >
            Демо-регистрация
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            disabled={saving}
            onClick={() =>
              void saveAction({
                type: 'EVENT_PURCHASE_INTENT',
                targetId: event.id,
                properties: { demo: true },
                successMessage: 'Демо-намерение покупки записано (не оплата)',
              })
            }
          >
            Демо-покупка
          </button>
          {event.registrationUrl ? (
            <a
              className="btn btn-secondary"
              href={event.registrationUrl}
              target="_blank"
              rel="noreferrer"
            >
              Внешняя ссылка (демо)
            </a>
          ) : null}
        </div>
      </div>
    </section>
  )
}
