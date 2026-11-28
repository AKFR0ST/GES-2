import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  getVisitorHistory,
  updateConsent,
  type VisitorHistory,
} from '../../api/client'
import { EventCard } from '../../components/EventCard'
import { features } from '../../features'
import { Portrait } from '../../portrait/Portrait'
import { generatePortrait } from '../../portrait/portraitGenerator'
import { PosterShareButton } from '../../poster/PosterShareButton'
import { moscowTodayIso } from '../../poster/posterMeta'
import { formatEventDate, purposeLabel } from '../../visitor/labels'
import { useVisitor } from '../../visitor/VisitorContext'

type Section = 'portrait' | 'favorites' | 'visits' | 'attended' | 'stats' | 'settings'

export function ProfilePage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const {
    visitor,
    identityStatus,
    events,
    stats,
    portraitInput,
    saving,
    activate,
    setPersonalization,
    setGeolocationConsent,
    updateContact,
    saveAction,
    canRecord,
    favorites,
    openLinkModal,
    refresh,
  } = useVisitor()

  const posterScene = useMemo(() => generatePortrait(portraitInput), [portraitInput])
  const posterDate = moscowTodayIso()
  const canvasEmpty = posterScene.elements.length === 0
  const personalizationOn = Boolean(visitor?.consents.PERSONALIZATION)
  const hasContact = Boolean(visitor?.email)
  const marketingGranted = Boolean(visitor?.consents.MARKETING)
  const personalDataGranted = Boolean(visitor?.consents.PERSONAL_DATA)
  const linked = identityStatus === 'LINKED'

  const sectionParam = searchParams.get('section') as Section | null
  const [openSection, setOpenSection] = useState<Section | null>(
    sectionParam && ['favorites', 'visits', 'attended', 'stats', 'settings'].includes(sectionParam)
      ? sectionParam
      : 'portrait',
  )

  useEffect(() => {
    if (sectionParam && sectionParam !== openSection) {
      setOpenSection(sectionParam)
    }
  }, [sectionParam, openSection])

  const [history, setHistory] = useState<VisitorHistory | null>(null)
  const [historyError, setHistoryError] = useState<string | null>(null)

  useEffect(() => {
    if (!linked || !canRecord) {
      setHistory(null)
      return
    }
    let cancelled = false
    void getVisitorHistory()
      .then((data) => {
        if (!cancelled) {
          setHistory(data)
          setHistoryError(null)
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setHistoryError(err instanceof Error ? err.message : 'Не удалось загрузить историю')
        }
      })
    return () => {
      cancelled = true
    }
  }, [linked, canRecord, stats?.visits, stats?.interactions])

  const favoriteEvents = events.filter((event) => favorites.has(event.id))

  function toggleSection(section: Section) {
    setOpenSection((prev) => (prev === section ? null : section))
    setSearchParams(section === 'portrait' ? {} : { section }, { replace: true })
  }

  async function clearContact() {
    await updateContact({ clearContact: true })
  }

  async function revokePersonalData() {
    await updateConsent('PERSONAL_DATA', false)
    await refresh()
  }

  async function onSharedSuccessfully() {
    if (!canRecord) return
    await saveAction({ type: 'PORTRAIT_SHARED', properties: { channel: 'share-or-download' } })
  }

  return (
    <section className="page profile-page">
      <h1>Мой профиль</h1>
      <p className="lead muted">
        {identityStatus === 'GUEST'
          ? 'Портрет и история появятся после включения персонализации. Пока холст пуст.'
          : linked
            ? 'Профиль сохранён в этом браузере. Полноценный вход с других устройств — в полной версии.'
            : 'Временный профиль привязан к этому браузеру. Сохраните его, чтобы не потерять портрет и историю.'}
      </p>

      <section className="section" aria-labelledby="profile-portrait-heading">
        <h2 id="profile-portrait-heading">Портрет</h2>
        <Portrait
          input={portraitInput}
          label={
            visitor?.activated
              ? 'Персональный портрет из сохранённых действий'
              : 'Превью портрета гостя'
          }
        />

        {canvasEmpty ? (
          <p className="muted" data-testid="empty-canvas-hint">
            Холст пока пуст — отметьте посещение или добавьте событие в избранное.
          </p>
        ) : (
          <div className="actions" style={{ marginTop: '0.75rem' }}>
            {features.poster ? (
              <>
                <PosterShareButton
                  scene={posterScene}
                  kind="personal"
                  isoDate={posterDate}
                  label="Сохранить"
                  disabled={saving}
                  onSuccess={() => void onSharedSuccessfully()}
                />
                <PosterShareButton
                  scene={posterScene}
                  kind="personal"
                  isoDate={posterDate}
                  label="Поделиться"
                  disabled={saving}
                  onSuccess={() => void onSharedSuccessfully()}
                />
              </>
            ) : null}
          </div>
        )}
      </section>

      {identityStatus === 'GUEST' ? (
        <div className="panel">
          <p className="muted">Сохраняйте впечатления в личном портрете.</p>
          <button
            type="button"
            className="btn"
            disabled={saving}
            data-testid="enable-personalization"
            onClick={() => void activate()}
          >
            Включить персонализацию
          </button>
        </div>
      ) : null}

      {identityStatus === 'TEMPORARY' ? (
        <div className="panel" data-testid="save-profile-cta">
          <p className="muted">
            Сохраните профиль, чтобы закрепить портрет и историю за этим браузером.
          </p>
          <button
            type="button"
            className="btn"
            disabled={saving}
            data-testid="open-link-profile"
            onClick={openLinkModal}
          >
            Сохранить профиль
          </button>
        </div>
      ) : null}

      {linked ? (
        <>
          <details
            className="profile-details"
            open={openSection === 'favorites'}
            onToggle={(e) => {
              if ((e.target as HTMLDetailsElement).open) toggleSection('favorites')
            }}
          >
            <summary data-testid="profile-favorites-summary">Избранное</summary>
            {!canRecord ? (
              <p className="muted">Включите персонализацию, чтобы видеть избранное.</p>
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
                      })
                    }
                  />
                ))}
              </div>
            )}
          </details>

          <details
            className="profile-details"
            open={openSection === 'visits'}
            onToggle={(e) => {
              if ((e.target as HTMLDetailsElement).open) toggleSection('visits')
            }}
          >
            <summary>Мои посещения</summary>
            {historyError ? <p role="alert">{historyError}</p> : null}
            {!history ? (
              <p className="muted">Загрузка…</p>
            ) : history.visits.length === 0 ? (
              <p className="muted">Пока нет отмеченных посещений.</p>
            ) : (
              <ul className="simple-list" data-testid="profile-visits-list">
                {history.visits.map((visit) => (
                  <li key={`${visit.visitDate}-${visit.startedAt}`}>
                    <strong>{visit.visitDate}</strong>
                    {' · '}
                    {purposeLabel(visit.purpose)}
                    {' · '}
                    {visit.demoSimulated ? 'демо' : visit.evidence}
                  </li>
                ))}
              </ul>
            )}
          </details>

          <details
            className="profile-details"
            open={openSection === 'attended'}
            onToggle={(e) => {
              if ((e.target as HTMLDetailsElement).open) toggleSection('attended')
            }}
          >
            <summary>Посещённые мероприятия</summary>
            {!history ? (
              <p className="muted">Загрузка…</p>
            ) : history.attendedEvents.length === 0 ? (
              <p className="muted">Пока нет подтверждённых посещений мероприятий (EVENT_ATTENDED).</p>
            ) : (
              <ul className="simple-list" data-testid="profile-attended-list">
                {history.attendedEvents.map((item) => (
                  <li key={item.eventId}>
                    <Link to={`/app/events/${item.eventId}`}>{item.title}</Link>
                    <span className="muted"> — {formatEventDate(item.attendedAt)}</span>
                  </li>
                ))}
              </ul>
            )}
          </details>

          <details
            className="profile-details"
            open={openSection === 'stats'}
            onToggle={(e) => {
              if ((e.target as HTMLDetailsElement).open) toggleSection('stats')
            }}
          >
            <summary>Моя статистика</summary>
            {!stats ? (
              <p className="muted">Нет данных.</p>
            ) : (
              <ul className="simple-list" data-testid="profile-stats">
                <li>Взаимодействий: {stats.interactions}</li>
                <li>Посещений (цифровых): {stats.visits}</li>
                <li>В избранном: {stats.favoriteIds.length}</li>
              </ul>
            )}
          </details>
        </>
      ) : null}

      {visitor?.activated ? (
        <section className="section portrait-settings" aria-labelledby="profile-settings-heading">
          <h2 id="profile-settings-heading">Настройки</h2>

          {personalizationOn ? (
            <div className="panel compact-settings">
              <p className="muted">
                Отзыв персонализации останавливает сохранение новых следов и очищает персональную
                историю действий в соответствии с текущей реализацией сервера.
              </p>
              <button
                type="button"
                className="btn btn-secondary"
                disabled={saving}
                data-testid="revoke-personalization"
                onClick={() => void setPersonalization(false)}
              >
                Отключить персонализацию
              </button>
            </div>
          ) : (
            <div className="panel compact-settings">
              <p className="muted">Сохраняйте впечатления в личном портрете.</p>
              <button
                type="button"
                className="btn"
                disabled={saving}
                data-testid="enable-personalization"
                onClick={() => void setPersonalization(true)}
              >
                Включить персонализацию
              </button>
            </div>
          )}

          <div className="panel compact-settings">
            <p className="muted">
              Геолокация:{' '}
              <strong>{visitor.consents.GEOLOCATION ? 'включена' : 'выключена'}</strong>
            </p>
            <button
              type="button"
              className="btn btn-secondary"
              disabled={saving}
              onClick={() => void setGeolocationConsent(!visitor.consents.GEOLOCATION)}
            >
              {visitor.consents.GEOLOCATION ? 'Отключить геолокацию' : 'Включить геолокацию'}
            </button>
          </div>

          {linked || hasContact ? (
            <div className="panel compact-settings" data-testid="existing-contact-settings">
              <p className="muted">
                Контакт{hasContact ? ` · ${visitor.email}` : ''}
                {personalDataGranted ? ' · ПДн' : ''}
                {marketingGranted ? ' · маркетинг' : ''}
              </p>
              <div className="actions">
                {marketingGranted ? (
                  <button
                    type="button"
                    className="btn btn-secondary"
                    disabled={saving}
                    onClick={() =>
                      void updateContact({
                        email: visitor.email ?? undefined,
                        marketingConsent: false,
                      })
                    }
                  >
                    Отозвать маркетинг
                  </button>
                ) : null}
                <button
                  type="button"
                  className="btn btn-secondary"
                  disabled={saving}
                  data-testid="delete-contact"
                  onClick={() => void clearContact()}
                >
                  Удалить контакт
                </button>
                {personalDataGranted ? (
                  <button
                    type="button"
                    className="btn btn-secondary"
                    disabled={saving}
                    onClick={() => void revokePersonalData()}
                  >
                    Отозвать согласие на ПДн
                  </button>
                ) : null}
              </div>
            </div>
          ) : null}
        </section>
      ) : null}

    </section>
  )
}
