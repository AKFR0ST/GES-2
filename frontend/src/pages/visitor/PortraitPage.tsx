import { useMemo, useState } from 'react'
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

  const [email, setEmail] = useState(visitor?.email ?? '')
  const [marketing, setMarketing] = useState(Boolean(visitor?.consents.MARKETING))

  const emailValue = visitor?.email && email === '' ? visitor.email : email

  return (
    <section className="page">
      <h1>Портрет</h1>
      <p className="lead">
        Временная чёрно-белая композиция из SVG. Правила можно заменить без изменения API.
      </p>

      <Portrait
        input={portraitInput}
        label={
          visitor?.activated
            ? 'Персональный портрет из сохранённых действий'
            : 'Локальный базовый портрет гостя'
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
          <form
            className="contact-form"
            onSubmit={(e) => {
              e.preventDefault()
              void updateContact({
                email: emailValue.trim(),
                marketingConsent: marketing,
              })
            }}
          >
            <label>
              Email
              <input
                type="email"
                name="email"
                autoComplete="email"
                value={emailValue}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.invalid"
                required
              />
            </label>
            <label className="check-row">
              <input
                type="checkbox"
                checked={marketing}
                onChange={(e) => setMarketing(e.target.checked)}
              />
              {consentLabel('MARKETING')} (по умолчанию выкл.)
            </label>
            <div className="actions">
              <button type="submit" className="btn" disabled={saving}>
                Подписаться
              </button>
              {visitor.email ? (
                <button
                  type="button"
                  className="btn btn-secondary"
                  disabled={saving}
                  onClick={() => {
                    setEmail('')
                    setMarketing(false)
                    void updateContact({ clearContact: true })
                  }}
                >
                  Удалить контакт
                </button>
              ) : null}
            </div>
          </form>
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
          Без портрета и согласия на персонализацию персональная аналитика не ведётся — портрет
          остаётся локальным базовым.
        </p>
      )}
    </section>
  )
}
