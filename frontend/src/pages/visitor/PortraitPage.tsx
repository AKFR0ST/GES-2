import { useEffect, useMemo, useRef, useState } from 'react'
import { features } from '../../features'
import { Portrait } from '../../portrait/Portrait'
import { generatePortrait } from '../../portrait/portraitGenerator'
import { PosterShareButton } from '../../poster/PosterShareButton'
import { moscowTodayIso } from '../../poster/posterMeta'
import { useVisitor } from '../../visitor/VisitorContext'

export function PortraitPage() {
  const {
    visitor,
    portraitInput,
    saving,
    activate,
    setPersonalization,
    saveAction,
    canRecord,
    updateContact,
  } = useVisitor()

  const posterScene = useMemo(() => generatePortrait(portraitInput), [portraitInput])
  const posterDate = moscowTodayIso()
  const canvasEmpty = posterScene.elements.length === 0

  const [formHydrated, setFormHydrated] = useState(false)
  const hydratedVisitorIdRef = useRef<string | null>(null)

  const hasContact = Boolean(visitor?.email)
  const marketingGranted = Boolean(visitor?.consents.MARKETING)
  const personalizationOn = Boolean(visitor?.consents.PERSONALIZATION)

  useEffect(() => {
    if (!visitor?.activated) {
      hydratedVisitorIdRef.current = null
      setFormHydrated(false)
      return
    }
    const visitorKey = visitor.id ?? 'activated'
    hydratedVisitorIdRef.current = visitorKey
    setFormHydrated(true)
  }, [visitor])

  async function clearContact() {
    await updateContact({ clearContact: true })
  }

  async function revokeMarketing() {
    await updateContact({
      email: visitor?.email ?? undefined,
      marketingConsent: false,
    })
  }

  async function onSharedSuccessfully() {
    if (!canRecord) return
    await saveAction({ type: 'PORTRAIT_SHARED', properties: { channel: 'share-or-download' } })
  }

  return (
    <section className="page portrait-page">
      <h1>Мой портрет</h1>
      <p className="lead">Ваши впечатления становятся произведением искусства.</p>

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

      {!visitor?.activated ? (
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

      {visitor?.activated ? (
        <section className="section portrait-settings" aria-labelledby="portrait-settings-heading">
          <h2 id="portrait-settings-heading">Настройки</h2>

          {personalizationOn ? (
            <div className="panel compact-settings">
              <p className="muted">
                Отзыв персонализации останавливает сохранение новых следов и очищает персональную
                историю действий в соответствии с текущей реализацией сервера. Это не обещание
                полного удаления всех технических записей.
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

          {hasContact && formHydrated ? (
            <div className="panel compact-settings" data-testid="existing-contact-settings">
              <p className="muted">
                Ранее сохранённый контакт
                {marketingGranted ? ' · маркетинг включён' : ' · маркетинг выключен'}
              </p>
              <p className="muted" data-testid="marketing-consent-status">
                Согласие на маркетинг:{' '}
                <strong>{marketingGranted ? 'включено' : 'выключено'}</strong>
              </p>
              <div className="actions">
                {marketingGranted ? (
                  <button
                    type="button"
                    className="btn btn-secondary"
                    disabled={saving}
                    onClick={() => void revokeMarketing()}
                  >
                    Отозвать маркетинг
                  </button>
                ) : null}
                <button
                  type="button"
                  className="btn btn-secondary"
                  disabled={saving}
                  onClick={() => void clearContact()}
                >
                  Удалить контакт
                </button>
              </div>
            </div>
          ) : null}
        </section>
      ) : null}
    </section>
  )
}
