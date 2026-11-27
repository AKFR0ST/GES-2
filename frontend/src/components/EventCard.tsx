import { Link } from 'react-router-dom'
import type { CulturalEvent } from '../api/client'
import { CATEGORY_LABELS, formatEventDate, formatPrice } from '../visitor/labels'

type EventCardProps = {
  event: CulturalEvent
  favorited: boolean
  busy?: boolean
  onFavorite?: (favorited: boolean) => void
}

export function EventCard({ event, favorited, busy, onFavorite }: EventCardProps) {
  return (
    <article className="event-card">
      <div className="event-card-head">
        <p className="event-card-meta">
          {CATEGORY_LABELS[event.category] ?? event.category}
        </p>
        <h2 className="event-card-title">
          <Link to={`/app/events/${event.id}`}>{event.title}</Link>
        </h2>
      </div>
      <p className="event-card-meta">
        {formatEventDate(event.startsAt)} · {formatPrice(event.price)} · {event.location}
      </p>
      {event.tags.length > 0 ? (
        <p className="event-card-tags" aria-label="Теги">
          {event.tags.map((tag) => (
            <span key={tag} className="tag">
              {tag}
            </span>
          ))}
        </p>
      ) : null}
      {onFavorite ? (
        <div className="actions">
          <button
            type="button"
            className="btn"
            disabled={busy}
            aria-pressed={favorited}
            onClick={() => onFavorite(!favorited)}
          >
            {favorited ? 'Убрать из избранного' : 'В избранное'}
          </button>
        </div>
      ) : null}
    </article>
  )
}
