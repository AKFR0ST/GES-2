import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { features } from '../../features'
import { Portrait } from '../../portrait/Portrait'
import { generatePortrait } from '../../portrait/portraitGenerator'
import { PosterShareButton } from '../../poster/PosterShareButton'
import { moscowTodayIso } from '../../poster/posterMeta'
import { CATEGORY_LABELS, consentLabel } from '../../visitor/labels'
import { useVisitor } from '../../visitor/VisitorContext'

export function PortraitPage() {
  const {
    visitor,
    stats,
    portraitInput,
    saving,
    activate,
    saveAction,
    canRecord,
    updateContact,
  } = useVisitor()

  const posterScene = useMemo(() => generatePortrait(portraitInput), [portraitInput])
  const posterDate = moscowTodayIso()

  const [email, setEmail] = useState('')
  const [marketing, setMarketing] = useState(false)
  const [formHydrated, setFormHydrated] = useState(false)
  /** When true, background profile refresh must not overwrite in-progress edits. */
  const [dirty, setDirty] = useState(false)
  const hydratedVisitorIdRef = useRef<string | null>(null)

  useEffect(() => {
    if (!visitor?.activated) {
      hydratedVisitorIdRef.current = null
      setFormHydrated(false)
      setDirty(false)
      setEmail('')
      setMarketing(false)
      return
    }

    const visitorKey = visitor.id ?? 'activated'
    const sameVisitor = hydratedVisitorIdRef.current === visitorKey
    if (!sameVisitor) {
      // First async profile load (or visitor identity change): init form once.
      hydratedVisitorIdRef.current = visitorKey
      setEmail(visitor.email ?? '')
      setMarketing(Boolean(visitor.consents.MARKETING))
      setDirty(false)
      setFormHydrated(true)
      return
    }

    if (dirty) {
      // Keep local edits while a background refresh updates visitor.
      return
    }

    setEmail(visitor.email ?? '')
    setMarketing(Boolean(visitor.consents.MARKETING))
    setFormHydrated(true)
  }, [visitor, dirty])

  async function saveContact(opts?: { revokeMarketing?: boolean }) {
    const ok = await updateContact({
      email: email.trim(),
      marketingConsent: opts?.revokeMarketing ? false : marketing,
    })
    if (ok) setDirty(false)
  }

  async function clearContact() {
    setEmail('')
    setMarketing(false)
    setDirty(false)
    await updateContact({ clearContact: true })
  }

  const hasContact = Boolean(visitor?.email)
  const marketingGranted = Boolean(visitor?.consents.MARKETING)

  return (
    <section className="page">
      <h1>Портрет</h1>
      <p className="lead">
        Чёрно-белая композиция, которая меняется от ваших интересов и визитов.
      </p>

      <Portrait
        input={portraitInput}
        label={
          visitor?.activated
            ? 'Персональный портрет из сохранённых действий'
            : 'Превью портрета гостя'
        }
      />

      {features.poster ? (
        <div className="actions" style={{ marginTop: '0.75rem' }}>
          <PosterShareButton
            scene={posterScene}
            kind="personal"
            isoDate={posterDate}
            label="Постер PNG"
          />
        </div>
      ) : null}

      {!visitor?.activated ? (
        <div className="panel">
          <p>Создайте портрет, чтобы действия начали влиять на композицию на сервере.</p>
          <button
            type="button"
            className="btn btn-large"
            disabled={saving}
            onClick={() => void activate()}
          >
            Создать мой портрет
          </button>
        </div>
      ) : null}

      {visitor?.activated ? (
        <div className="panel">
          <h2>Не пропустите интересное</h2>
          <p className="muted">
            Демо-форма: письма не отправляются. Для тестов удобны адреса вида{' '}
            <code>name@example.invalid</code>. Email не показывается на публичном холсте.
          </p>
          {!formHydrated ? (
            <p className="muted">Загрузка контакта…</p>
          ) : (
            <form
              className="contact-form"
              onSubmit={(e) => {
                e.preventDefault()
                void saveContact()
              }}
            >
              <label>
                Email
                <input
                  type="email"
                  name="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => {
                    setDirty(true)
                    setEmail(e.target.value)
                  }}
                  placeholder="you@example.invalid"
                  required={!hasContact}
                />
              </label>
              <label className="check-row">
                <input
                  type="checkbox"
                  checked={marketing}
                  onChange={(e) => {
                    setDirty(true)
                    setMarketing(e.target.checked)
                  }}
                />
                {consentLabel('MARKETING')} (по умолчанию выкл.)
              </label>
              <p className="muted" data-testid="marketing-consent-status">
                Согласие на маркетинг:{' '}
                <strong>{marketingGranted ? 'включено' : 'выключено'}</strong>
                {hasContact ? ` · контакт: ${visitor.email}` : ' · контакт не сохранён'}
              </p>
              <div className="actions">
                <button type="submit" className="btn" disabled={saving || !email.trim()}>
                  {hasContact ? 'Сохранить контакт' : 'Подписаться'}
                </button>
                {hasContact && marketingGranted ? (
                  <button
                    type="button"
                    className="btn btn-secondary"
                    disabled={saving}
                    onClick={() => {
                      setDirty(true)
                      setMarketing(false)
                      void saveContact({ revokeMarketing: true })
                    }}
                  >
                    Отозвать маркетинг
                  </button>
                ) : null}
                {hasContact ? (
                  <button
                    type="button"
                    className="btn btn-secondary"
                    disabled={saving}
                    onClick={() => void clearContact()}
                  >
                    Удалить контакт
                  </button>
                ) : null}
              </div>
            </form>
          )}
        </div>
      ) : null}

      {stats && canRecord ? (
        <div className="panel">
          <h2>Статистика</h2>
          <p>
            Действий: {stats.interactions} · наблюдаемых визитов: {stats.visits} (не сумма со
            счётчиками)
          </p>
          <ul className="simple-list">
            {Object.entries(stats.countsByCategory).map(([category, count]) => (
              <li key={category}>
                {CATEGORY_LABELS[category] ?? category}: {count}
              </li>
            ))}
          </ul>
          <div className="actions">
            {features.poster ? (
              <PosterShareButton
                scene={posterScene}
                kind="personal"
                isoDate={posterDate}
                label="Поделиться постером"
                disabled={saving}
              />
            ) : null}
            <button
              type="button"
              className="btn btn-secondary"
              disabled={saving}
              onClick={() =>
                void saveAction({
                  type: 'PORTRAIT_SHARED',
                  properties: { demo: true, channel: 'local' },
                  successMessage: 'Демо-шаринг портрета записан',
                })
              }
            >
              Демо-поделиться
            </button>
            <Link className="btn btn-secondary" to="/app/events">
              К афише
            </Link>
          </div>
        </div>
      ) : (
        <p className="muted">
          Без портрета и согласия на персонализацию следы не сохраняются — показан базовый превью.
        </p>
      )}
    </section>
  )
}
