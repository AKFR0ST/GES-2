import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { features } from '../../features'
import { Portrait } from '../../portrait/Portrait'
import { generatePortrait } from '../../portrait/portraitGenerator'
import { PosterShareButton } from '../../poster/PosterShareButton'
import { moscowTodayIso } from '../../poster/posterMeta'
import { CATEGORY_LABELS } from '../../visitor/labels'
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
  } = useVisitor()

  const posterScene = useMemo(() => generatePortrait(portraitInput), [portraitInput])
  const posterDate = moscowTodayIso()

  return (
    <section className="page">
      <h1>Портрет</h1>
      <p className="lead">
        Временная чёрно-белая композиция из SVG. Правила в{' '}
        <code>portraitRules.ts</code> можно заменить без изменения API.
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
          <p>Сохраните портрет, чтобы действия начали влиять на композицию на сервере.</p>
          <button
            type="button"
            className="btn btn-large"
            disabled={saving}
            onClick={() => void activate()}
          >
            Сохранить мой портрет
          </button>
        </div>
      ) : null}

      {stats && canRecord ? (
        <div className="panel">
          <h2>Статистика</h2>
          <p>
            seed={stats.seed} · interactions={stats.interactions} · visits={stats.visits}{' '}
            (наблюдаемые визиты профиля; не сумма со счётчиками)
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
          Без активации и PERSONALIZATION персональная аналитика не ведётся — портрет остаётся
          локальным базовым.
        </p>
      )}
    </section>
  )
}
