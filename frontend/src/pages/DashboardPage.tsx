import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import {
  downloadCrmExport,
  getAnalytics,
  getRecommendations,
  pingAnalytics,
  postAnalyticsInsights,
  type AiInsightsResponse,
} from '../api/client'
import { AttendanceChart, GoalsChart } from '../dashboard/charts'
import type { AnalyticsResponse, RecommendationsResponse } from '../dashboard/types'

function moscowToday(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Moscow',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date())
}

function moscowDaysAgo(days: number): string {
  const now = new Date()
  const moscowOffsetProbe = new Date(
    now.toLocaleString('en-US', { timeZone: 'Europe/Moscow' }),
  )
  moscowOffsetProbe.setDate(moscowOffsetProbe.getDate() - days)
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Moscow',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(moscowOffsetProbe)
}

function fmt(n: number | null | undefined, digits = 1): string {
  if (n == null || Number.isNaN(n)) return 'н/д'
  return n.toLocaleString('ru-RU', { maximumFractionDigits: digits })
}

function fmtShare(n: number | null | undefined): string {
  if (n == null || Number.isNaN(n)) return 'н/д'
  return `${(n * 100).toLocaleString('ru-RU', { maximumFractionDigits: 1 })}%`
}

export function DashboardPage() {
  const [username, setUsername] = useState('marketer')
  const [password, setPassword] = useState('')
  const [authed, setAuthed] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [from, setFrom] = useState(() => moscowDaysAgo(6))
  const [to, setTo] = useState(() => moscowToday())
  const [analytics, setAnalytics] = useState<AnalyticsResponse | null>(null)
  const [recs, setRecs] = useState<RecommendationsResponse | null>(null)
  const [aiInsights, setAiInsights] = useState<AiInsightsResponse | null>(null)

  const load = useCallback(async () => {
    setBusy(true)
    setError(null)
    try {
      const [a, r] = await Promise.all([
        getAnalytics(username, password, from, to),
        getRecommendations(username, password),
      ])
      setAnalytics(a)
      setRecs(r)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ошибка загрузки')
    } finally {
      setBusy(false)
    }
  }, [username, password, from, to])

  useEffect(() => {
    if (authed) {
      void load()
    }
  }, [authed, load])

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await pingAnalytics(username, password)
      setAuthed(true)
    } catch (err) {
      setAuthed(false)
      setError(err instanceof Error ? err.message : 'Auth failed')
    } finally {
      setBusy(false)
    }
  }

  async function onExport() {
    setBusy(true)
    setError(null)
    try {
      await downloadCrmExport(username, password, from, to)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Export failed')
    } finally {
      setBusy(false)
    }
  }

  async function onAiInsights() {
    setBusy(true)
    setError(null)
    try {
      setAiInsights(await postAnalyticsInsights(username, password, from, to))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Insights failed')
    } finally {
      setBusy(false)
    }
  }

  const kpis = useMemo(() => {
    if (!analytics) return []
    const d = analytics.digitalVisits
    const c = analytics.counter
    return [
      {
        label: 'Сырые входы счётчика',
        value: c.rawEntrances == null ? 'н/д' : String(c.rawEntrances),
        hint: '≠ уникальные люди',
      },
      {
        label: 'Оценка с поправкой',
        value: c.correctedEstimate == null ? 'н/д' : fmt(c.correctedEstimate),
        hint: c.demoCorrection ? 'DEMO-поправка' : c.correctionApplied ? 'raw/(1-p)' : 'нет p',
      },
      {
        label: 'Наблюдаемые визиты',
        value: String(d.observedVisits),
        hint: '1 профиль × день МСК (без DEMO_SIMULATED)',
      },
      {
        label: 'Демо-симуляции',
        value: String(d.demoSimulatedVisits ?? 0),
        hint: 'DEMO_SIMULATED ≠ физ. присутствие',
      },
      {
        label: 'Уник. профили',
        value: String(d.uniqueObservedProfiles),
        hint: 'COUNT DISTINCT',
      },
      {
        label: 'Повтор профилей',
        value: fmtShare(d.repeatProfilesShare),
        hint: 'не аудитория ГЭС-2',
      },
      {
        label: 'Уник. физ. посетители',
        value:
          analytics.uniquePhysicalVisitors.estimate == null
            ? analytics.uniquePhysicalVisitors.status
            : fmt(analytics.uniquePhysicalVisitors.estimate),
        hint: 'нужна частота визитов',
      },
      {
        label: 'Цифровое покрытие',
        value: fmtShare(analytics.digitalCoverage.ratio),
        hint: analytics.digitalCoverage.anomalyOver100 ? '>100% аномалия' : analytics.digitalCoverage.status,
      },
      {
        label: 'UNKNOWN цели',
        value: String(analytics.goals.unknownGoals),
        hint: analytics.goals.demoVocabulary ? 'словарь DEMO' : 'пусто → UNKNOWN',
      },
    ]
  }, [analytics])

  if (!authed) {
    return (
      <section className="page dashboard-page">
        <h1>/dashboard</h1>
        <p>
          Доступ маркетолога обязателен до показа данных. Basic auth к{' '}
          <code>/api/analytics/**</code>, <code>/api/recommendations</code>,{' '}
          <code>/api/crm/**</code> (пароль только на сервере).
        </p>
        <form className="panel auth-form" onSubmit={(e) => void onSubmit(e)}>
          <label>
            Пользователь
            <input
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              autoComplete="username"
            />
          </label>
          <label>
            Пароль
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
            />
          </label>
          <button type="submit" className="btn" disabled={busy}>
            Войти
          </button>
          {error ? <p className="flash">{error}</p> : null}
        </form>
      </section>
    )
  }

  return (
    <section className="page dashboard-page">
      <header className="dash-header">
        <h1>/dashboard</h1>
        <p className="muted">
          Аналитика из PostgreSQL · границы периода Europe/Moscow · публичный{' '}
          <code>/api/canvas</code> отдельно
        </p>
        {analytics?.goals.demoVocabulary || analytics?.counter.demoCorrection ? (
          <p className="demo-banner" role="status">
            ARTIFICIAL / DEMO-метки в данных: словарь целей и/или поправка счётчика — не живой
            фид ГЭС-2.
          </p>
        ) : null}
      </header>

      <form
        className="dash-period"
        onSubmit={(e) => {
          e.preventDefault()
          void load()
        }}
      >
        <label>
          С
          <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
        </label>
        <label>
          По
          <input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
        </label>
        <button type="submit" className="btn" disabled={busy}>
          Обновить
        </button>
        <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => void onExport()}>
          CSV CRM
        </button>
      </form>

      {error ? <p className="flash">{error}</p> : null}
      {busy && !analytics ? <p className="muted">Загрузка…</p> : null}

      {analytics ? (
        <>
          <section className="section" aria-labelledby="kpi-heading">
            <h2 id="kpi-heading">KPI</h2>
            {analytics.digitalVisits.observedVisits === 0 &&
            (analytics.counter.rawEntrances == null || analytics.counter.rawEntrances === 0) ? (
              <p className="flash" role="status">
                Пустой период: нет наблюдаемых визитов и сырых входов счётчика. KPI показывают 0 /
                «н/д» из SQL, не заглушки UI.
              </p>
            ) : null}
            <div className="kpi-grid">
              {kpis.map((kpi) => (
                <div key={kpi.label} className="kpi-item">
                  <p className="kpi-label">{kpi.label}</p>
                  <p className="kpi-value">{kpi.value}</p>
                  <p className="kpi-hint">{kpi.hint}</p>
                </div>
              ))}
            </div>
            <p className="muted small">{analytics.counter.note}</p>
            {analytics.counter.sensitivityLow != null && analytics.counter.sensitivityHigh != null ? (
              <p className="muted small">
                Чувствительность (не ДИ): {fmt(analytics.counter.sensitivityLow)} –{' '}
                {fmt(analytics.counter.sensitivityHigh)}
              </p>
            ) : null}
          </section>

          <section className="section" aria-labelledby="dyn-heading">
            <h2 id="dyn-heading">Динамика посещаемости</h2>
            <AttendanceChart series={analytics.dailySeries} />
            <p className="muted small">
              Счётчик и цифровые визиты на одном графике, но не суммируются. Пустые дни счётчика —
              null, не 0%.
            </p>
          </section>

          <section className="section" aria-labelledby="goals-heading">
            <h2 id="goals-heading">Цели / UNKNOWN</h2>
            <GoalsChart distribution={analytics.goals.distributionAmongObservedVisits} />
            <p className="muted small">{analytics.goals.note}</p>
          </section>

          <section className="section" aria-labelledby="seg-heading">
            <h2 id="seg-heading">Сегменты</h2>
            <p className="muted small">
              Размер = уникальные наблюдаемые профили. Пересечение возможно. CRM-reachable отдельно.
              Не смешивать с игровыми архетипами.
            </p>
            <ul className="seg-list">
              {analytics.segments.map((seg) => (
                <li key={seg.code}>
                  <strong>{seg.code}</strong> — {seg.sizeUniqueProfiles} профилей, CRM{' '}
                  {seg.crmReachable}
                  <br />
                  <span className="muted">{seg.potentialHypothesis}</span>
                  <br />
                  Теги: {seg.eventTags.length ? seg.eventTags.join(', ') : '—'} · Предложения:{' '}
                  {seg.proposals.join('; ')}
                </li>
              ))}
            </ul>
          </section>

          <section className="section" aria-labelledby="pop-heading">
            <h2 id="pop-heading">Популярные события</h2>
            <p className="muted small">Интерес/взаимодействия, не загрузка зон.</p>
            {analytics.popularEvents.length === 0 ? (
              <p className="muted">Нет данных за период.</p>
            ) : (
              <ul className="simple-list">
                {analytics.popularEvents.map((ev) => (
                  <li key={ev.eventId}>
                    {ev.title}: просмотры {ev.views}, избранное {ev.favorites}, регистрации{' '}
                    {ev.registrations}, покупки {ev.purchases}, посещения {ev.attended ?? 0}
                  </li>
                ))}
              </ul>
            )}
            {analytics.tickets.length > 0 ? (
              <>
                <h3>Билеты (отдельно от входов)</h3>
                <ul className="simple-list">
                  {analytics.tickets.map((t) => (
                    <li key={t.eventId}>
                      {t.eventId}: REG {t.registered} / BUY {t.purchased} / VAL {t.validated} / CAN{' '}
                      {t.cancelled}
                    </li>
                  ))}
                </ul>
              </>
            ) : null}
          </section>

          <section className="section" aria-labelledby="rec-heading">
            <h2 id="rec-heading">Рекомендации (top-3)</h2>
            {recs?.sparseData ? (
              <p className="demo-banner">{recs.sparseReason ?? 'Мало данных — общие подборки.'}</p>
            ) : null}
            {recs && recs.items.length > 0 ? (
              <ul className="simple-list">
                {recs.items.map((item) => (
                  <li key={item.eventId}>
                    <strong>{item.title}</strong> (score {fmt(item.score, 2)}) — {item.explanation}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="muted">Нет текущих событий.</p>
            )}
          </section>

          <section className="section" aria-labelledby="quality-heading">
            <h2 id="quality-heading">Качество данных</h2>
            <ul className="simple-list">
              <li>Источники: {analytics.quality.sources.join(', ') || '—'}</li>
              <li>Последний сенсор: {analytics.quality.lastSensorImportAt ?? 'н/д'}</li>
              <li>Последний билет: {analytics.quality.lastTicketImportAt ?? 'н/д'}</li>
              <li>
                Покрытие счётчиком: {analytics.quality.daysWithCounterCoverage}/
                {analytics.quality.daysInPeriod} дней
              </li>
              <li>
                Цели known/unknown: {analytics.quality.knownGoals}/{analytics.quality.unknownGoals}
              </li>
              <li>
                Dwell: {analytics.dwell.status}
                {analytics.dwell.averageSeconds != null
                  ? ` (${fmt(analytics.dwell.averageSeconds, 0)} с, n=${analytics.dwell.sampleSize})`
                  : ` (n=${analytics.dwell.sampleSize})`}
              </li>
              <li>
                Интерес: views {analytics.interest.eventViews}, QR {analytics.interest.qrAttributedViews}{' '}
                — не загрузка зон
              </li>
            </ul>
            <h3>DEMO-допущения</h3>
            <ul className="simple-list">
              {analytics.quality.demoAssumptions.map((a) => (
                <li key={a}>{a}</li>
              ))}
            </ul>
            <h3>Оговорки</h3>
            <ul className="simple-list">
              {analytics.quality.caveats.map((c) => (
                <li key={c}>{c}</li>
              ))}
            </ul>
          </section>

          <section className="section" aria-labelledby="insights-heading">
            <h2 id="insights-heading">Инсайты (шаблоны)</h2>
            {analytics.insights.map((insight) => (
              <article key={insight.id} className="insight-block">
                <h3>{insight.title}</h3>
                <p>{insight.body}</p>
                <p className="muted small">Ограничение: {insight.limit}</p>
              </article>
            ))}
            <div className="actions" style={{ marginTop: '1rem' }}>
              <button
                type="button"
                className="btn btn-secondary"
                disabled={busy}
                onClick={() => void onAiInsights()}
              >
                AI-наблюдения (GigaChat / шаблоны)
              </button>
            </div>
            {aiInsights ? (
              <div className="panel" style={{ marginTop: '0.75rem' }}>
                <p className="muted small">
                  Источник: {aiInsights.source}
                  {aiInsights.gigachatConfigured ? '' : ' · ключ не задан'}
                  {aiInsights.error ? ` · ошибка: ${aiInsights.error}` : ''}
                </p>
                {aiInsights.observations.map((obs, idx) => (
                  <article key={`${obs.title}-${idx}`} className="insight-block">
                    <h3>
                      {obs.title}
                      {obs.marketingHypothesis ? ' · гипотеза' : ''}
                    </h3>
                    <p>{obs.body}</p>
                  </article>
                ))}
                <h3>Ограничения</h3>
                <ul className="simple-list">
                  {aiInsights.limits.map((lim) => (
                    <li key={lim}>{lim}</li>
                  ))}
                </ul>
              </div>
            ) : null}
          </section>
        </>
      ) : null}
    </section>
  )
}
