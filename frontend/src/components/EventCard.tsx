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
              className={favorited ? 'btn btn-secondary' : 'btn'}
              disabled={busy}
              aria-pressed={favorited}
              onClick={() => onFavorite(!favorited)}
            >
              {favorited ? 'Убрать из избранного' : 'В избранное'}
            </button>
          </div>
        ) : null}
      </div>
    </article>
  )
}
