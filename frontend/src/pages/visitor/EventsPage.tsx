import { useMemo, useState } from 'react'
import { EventCard } from '../../components/EventCard'
import {
  CATEGORY_LABELS,
  EVENT_CATEGORIES,
  type EventCategory,
} from '../../visitor/labels'
import { useVisitor } from '../../visitor/VisitorContext'

export function EventsPage() {
  const { events, favorites, saving, saveAction, canRecord } = useVisitor()
  const [filter, setFilter] = useState<EventCategory | 'ALL'>('ALL')

  const filtered = useMemo(() => {
    if (filter === 'ALL') return events
    return events.filter((event) => event.category === filter)
  }, [events, filter])

  async function onFavorite(eventId: string, favorited: boolean) {
    await saveAction({
      type: favorited ? 'EVENT_FAVORITED' : 'EVENT_UNFAVORITED',
      targetId: eventId,
      successMessage: favorited ? 'Добавлено в избранное' : 'Убрано из избранного',
    })
  }

  return (
    <section className="page">
      <h1>Афиша</h1>
      <p className="muted">
        Демо-каталог событий. Избранное сохраняется после создания портрета. Регистрация и покупка
        в прототипе — пробные, без реальной оплаты.
      </p>

      <div className="filter-row" role="group" aria-label="Фильтр категорий">
        <button
          type="button"
          className={filter === 'ALL' ? 'btn' : 'btn btn-secondary'}
          aria-pressed={filter === 'ALL'}
          onClick={() => setFilter('ALL')}
        >
          Все
        </button>
        {EVENT_CATEGORIES.map((category) => (
          <button
            key={category}
            type="button"
            className={filter === category ? 'btn' : 'btn btn-secondary'}
            aria-pressed={filter === category}
            onClick={() => setFilter(category)}
          >
            {CATEGORY_LABELS[category]}
          </button>
        ))}
      </div>

      {!canRecord ? (
        <p className="demo-banner">
          Афиша открыта без профиля. Избранное и персональные подборки — после «Создать мой портрет».
        </p>
      ) : null}

      <div className="event-list">
        {filtered.map((event) => (
          <EventCard
            key={event.id}
            event={event}
            favorited={favorites.has(event.id)}
            busy={saving}
            onFavorite={(next) => void onFavorite(event.id, next)}
          />
        ))}
      </div>
    </section>
  )
}
