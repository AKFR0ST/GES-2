import { Link } from 'react-router-dom'
import { EventCard } from '../../components/EventCard'
import { useVisitor } from '../../visitor/VisitorContext'

export function FavoritesPage() {
  const { events, favorites, saving, saveAction, canRecord, visitor } = useVisitor()
  const favoriteEvents = events.filter((event) => favorites.has(event.id))

  return (
    <section className="page">
      <h1>Избранное</h1>
      {!visitor?.activated ? (
        <p>
          Активируйте портрет на <Link to="/app">главной</Link>, чтобы сохранять избранное.
        </p>
      ) : !canRecord ? (
        <p>Включите PERSONALIZATION, чтобы снова сохранять избранное.</p>
      ) : favoriteEvents.length === 0 ? (
        <p>
          Пока пусто. Добавьте события в <Link to="/app/events">афише</Link>.
        </p>
      ) : (
        <div className="event-list">
          {favoriteEvents.map((event) => (
            <EventCard
              key={event.id}
              event={event}
              favorited
              busy={saving}
              onFavorite={(next) =>
                void saveAction({
                  type: next ? 'EVENT_FAVORITED' : 'EVENT_UNFAVORITED',
                  targetId: event.id,
                  successMessage: next ? 'В избранном' : 'Убрано из избранного',
                })
              }
            />
          ))}
        </div>
      )}
    </section>
  )
}
