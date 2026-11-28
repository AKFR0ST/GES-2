import { Link } from 'react-router-dom'
import type { CulturalEvent } from '../api/client'
import {
  CATEGORY_LABELS,
  formatEventDate,
  formatPrice,
  publicEventTags,
} from '../visitor/labels'

type EventCardProps = {
  event: CulturalEvent
  favorited: boolean
  busy?: boolean
  onFavorite?: (favorited: boolean) => void
  compact?: boolean
}

function GeometricMark({ seed }: { seed: string }) {
  const n = [...seed].reduce((acc, ch) => acc + ch.charCodeAt(0), 0)
  const variant = n % 4
  return (
    <div className={`event-geo event-geo-${variant}`} aria-hidden="true">
      <span />
      <span />
      <span />
    </div>
  )
}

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

export function EventCard({
  event,
  favorited,
  busy,
  onFavorite,
  compact = true,
}: EventCardProps) {
  const tags = publicEventTags(event.tags)

  return (
    <article className={compact ? 'event-card event-card-compact' : 'event-card'}>
      <GeometricMark seed={event.id + event.category} />
      <div className="event-card-body">
        <p className="event-card-meta">
          {CATEGORY_LABELS[event.category] ?? event.category}
        </p>
        <h2 className="event-card-title">
          <Link to={`/app/events/${event.id}`}>{event.title}</Link>
        </h2>
        <p className="event-card-meta">
          {formatEventDate(event.startsAt)} · {formatPrice(event.price)}
        </p>
        {!compact && tags.length > 0 ? (
          <p className="event-card-tags" aria-label="Теги">
            {tags.map((tag) => (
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
              className={favorited ? 'btn-heart btn-heart-on' : 'btn-heart'}
              disabled={busy}
              aria-pressed={favorited}
              aria-label={favorited ? 'Убрать из избранного' : 'В избранное'}
              onClick={() => onFavorite(!favorited)}
            >
              <HeartIcon filled={favorited} />
            </button>
          </div>
        ) : null}
      </div>
    </article>
  )
}
