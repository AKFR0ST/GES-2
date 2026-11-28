import { useCallback, useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react'
import {
  downloadCrmExport,
  getAnalytics,
  getRecommendations,
  pingAnalytics,
  postAnalyticsInsights,
  type AiInsightsResponse,
} from '../api/client'
import { AttendanceChart, GoalsChart } from '../dashboard/charts'
import { fmt, fmtShareWithDenom } from '../dashboard/format'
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

function Kpi({
  label,
  value,
  hint,
  emphasis,
}: {
  label: string
  value: string
  hint: string
  emphasis?: boolean
}) {
  return (
    <div className={emphasis ? 'kpi-item kpi-emphasis' : 'kpi-item'}>
      <p className="kpi-label">{label}</p>
      <p className="kpi-value">{value}</p>
      <p className="kpi-hint">{hint}</p>
    </div>
  )
}

function DashBlock({
  id,
  title,
  lead,
  children,
}: {
  id: string
  title: string
  lead: string
  children: ReactNode
}) {
  return (
    <section className="dash-block" aria-labelledby={id}>
      <header className="dash-block-head">
        <h2 id={id}>{title}</h2>
        <p className="muted small">{lead}</p>
      </header>
      {children}
    </section>
  )
}

function Expandable({ summary, children }: { summary: string; children: ReactNode }) {
  return (
    <details className="dash-details">
      <summary>{summary}</summary>
      <div className="dash-details-body">{children}</div>
    </details>
  )
}

function InsightCard({
  title,
  observation,
  numericBasis,
  dataLimitation,
  proposedAction,
  hypothesisCheck,
  badge,
}: {
  title: string
  observation: string
  numericBasis: string
  dataLimitation: string
  proposedAction: string
  hypothesisCheck: string | null
  badge?: string
}) {
  return (
    <article className="insight-card">
      <h3>
        {title}
        {badge ? <span className="insight-badge">{badge}</span> : null}
      </h3>
      <p>{observation}</p>
      <p className="muted small">
        <strong>База:</strong> {numericBasis}
      </p>
      <p className="muted small">
        <strong>Ограничение:</strong> {dataLimitation}
      </p>
      <p className="small">
        <strong>Действие:</strong> {proposedAction}
      </p>
      {hypothesisCheck ? (
        <p className="small insight-hyp">
          <strong>Гипотеза:</strong> {hypothesisCheck}
        </p>
      ) : null}
    </article>
  )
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
      setAiInsights(null)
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

  const attendanceKpis = useMemo(() => {
    if (!analytics) return []
    const d = analytics.digitalVisits
    const c = analytics.counter
    const g = analytics.goals
    const leisureN = g.distributionAmongObservedVisits.LEISURE ?? 0
    const unknownN = g.unknownGoals
    const denom = g.shareDenominatorObservedVisits
    const repeatsN =
      d.uniqueObservedProfiles > 0 && d.repeatProfilesShare != null
        ? Math.round(d.repeatProfilesShare * d.uniqueObservedProfiles)
        : 0
    return [
      {
        label: 'Оценка посещаемости',
        value: c.correctedEstimate == null ? (c.rawEntrances == null ? 'н/д' : String(c.rawEntrances)) : fmt(c.correctedEstimate),
        hint: c.demoCorrection
          ? 'DEMO-поправка · ≠ уник. люди'
          : c.correctionApplied
            ? 'raw/(1-p) · ≠ уник. люди'
            : 'сырые входы / оценка · ≠ уник. люди',
      },
      {
        label: 'Уник. физ. посетители',
        value:
          analytics.uniquePhysicalVisitors.estimate == null
            ? analytics.uniquePhysicalVisitors.status
            : fmt(analytics.uniquePhysicalVisitors.estimate),
        hint: 'только при обоснованной частоте визитов',
      },
      {
        label: 'Уник. наблюдаемые профили',
        value: String(d.uniqueObservedProfiles),
        hint: 'COUNT DISTINCT · без DEMO_SIMULATED',
      },
      {
        label: 'Цифровой охват',
        value:
          analytics.digitalCoverage.ratio == null
            ? 'н/д'
            : fmtShareWithDenom(
                analytics.digitalCoverage.ratio,
                analytics.digitalCoverage.comparableObservedVisits ?? 0,
                Math.round(analytics.digitalCoverage.comparableEstimatedFlow ?? 0),
                'сопост. дни',
              ),
        hint: `${analytics.digitalCoverage.status} · покрытие ${analytics.digitalCoverage.periodCoverageQuality}`,
        emphasis: true,
      },
      {
        label: 'Повтор цифровых визитов',
        value: fmtShareWithDenom(
          d.repeatProfilesShare,
          repeatsN,
          d.uniqueObservedProfiles,
          'профилей',
        ),
        hint: 'профили с ≥2 днями / уник. профили',
      },
      {
        label: 'Доля LEISURE',
        value: fmtShareWithDenom(g.leisureShareAmongObserved, leisureN, denom, 'визитов'),
        hint: 'цифровая выборка · не вся физ. аудитория',
        emphasis: true,
      },
      {
        label: 'Доля UNKNOWN',
        value: fmtShareWithDenom(g.unknownShareAmongObserved, unknownN, denom, 'визитов'),
        hint: 'пусто → UNKNOWN · знаменатель = observedVisits',
      },
      {
        label: 'Наблюдаемые визиты',
        value: String(d.observedVisits),
        hint: '1 профиль × день МСК (без DEMO_SIMULATED)',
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

  const demoVisits = analytics?.digitalVisits.demoSimulatedVisits ?? 0
  const showDemoBanner =
    Boolean(analytics?.goals.demoVocabulary) ||
    Boolean(analytics?.counter.demoCorrection) ||
    demoVisits > 0

  return (
    <section className="page dashboard-page">
      <header className="dash-header">
        <h1>Маркетинговая аналитика ГЭС-2</h1>
        <p className="muted">
          SQL-агрегаты · Europe/Moscow · Basic Auth · публичный <code>/api/canvas</code> отдельно
        </p>
        {showDemoBanner ? (
          <p className="demo-banner" role="status">
            DEMO / ARTIFICIAL: словарь целей и/или поправка счётчика и/или Stage 11.1{' '}
            <code>DEMO_SIMULATED</code> ({demoVisits}) — не смешивать с operational KPI реальной
            аудитории.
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
        <div className="dash-layout">
          {analytics.digitalVisits.observedVisits === 0 &&
          (analytics.counter.rawEntrances == null || analytics.counter.rawEntrances === 0) ? (
            <p className="flash" role="status">
              Пустой период: нет наблюдаемых визитов и сырых входов счётчика. KPI показывают 0 /
              «н/д» из SQL, не заглушки UI.
            </p>
          ) : null}

          <DashBlock
            id="block-attendance"
            title="1. Посещаемость и цифровой охват"
            lead="Ключевые KPI без длинного скролла. Доли — только с явным знаменателем."
          >
            <div className="kpi-grid">
              {attendanceKpis.map((kpi) => (
                <Kpi
                  key={kpi.label}
                  label={kpi.label}
                  value={kpi.value}
                  hint={kpi.hint}
                  emphasis={kpi.emphasis}
                />
              ))}
            </div>
            {demoVisits > 0 ? (
              <div className="demo-kpi-strip" role="status">
                <strong>DEMO_SIMULATED:</strong> {demoVisits} · отдельный контур демо-аналитики · ≠
                физ. присутствие · не в operational KPI
              </div>
            ) : null}
            <AttendanceChart series={analytics.dailySeries} />
            <p className="muted small">
              Счётчик и цифровые визиты на одном графике, но не суммируются. Пустые дни счётчика —
              null, не 0. Атрибуция интервала — день start (BUG-13).
            </p>
            <Expandable summary="Методика счётчика и чувствительность">
              <p className="muted small">{analytics.counter.note}</p>
              {analytics.counter.sensitivityLow != null &&
              analytics.counter.sensitivityHigh != null ? (
                <p className="muted small">
                  Чувствительность (не ДИ): {fmt(analytics.counter.sensitivityLow)} –{' '}
                  {fmt(analytics.counter.sensitivityHigh)}
                </p>
              ) : null}
              <p className="muted small">
                Источников счётчика: {analytics.counter.sourceCount}
                {analytics.counter.multiSourceUnmerged
                  ? ' · без авто-merge alternate measures'
                  : ''}
                {analytics.counter.intervalsAttributedOutsidePeriod > 0
                  ? ` · вне периода по start-day: ${analytics.counter.intervalsAttributedOutsidePeriod}`
                  : ''}
              </p>
            </Expandable>
          </DashBlock>

          <DashBlock
            id="block-insights"
            title="2. Инсайты и рекомендации"
            lead="Наблюдение · числовая база · ограничение данных · действие · опциональная гипотеза."
          >
            <div className="insight-grid">
              {analytics.insights.map((insight) => (
                <InsightCard key={insight.id} {...insight} />
              ))}
            </div>
            <div className="actions" style={{ marginTop: '0.75rem' }}>
              <button
                type="button"
                className="btn btn-secondary"
                disabled={busy}
                onClick={() => void onAiInsights()}
              >
                AI-полировка формулировок (GigaChat / шаблоны)
              </button>
            </div>
            {aiInsights ? (
              <div className="panel" style={{ marginTop: '0.75rem' }}>
                <p className="muted small">
                  Источник: {aiInsights.source}
                  {aiInsights.gigachatConfigured ? '' : ' · ключ не задан'}
                  {aiInsights.error ? ` · ошибка: ${aiInsights.error}` : ''} · числа из SQL, не из
                  модели
                </p>
                <div className="insight-grid">
                  {aiInsights.observations.map((obs, idx) => (
                    <InsightCard
                      key={`${obs.title}-${idx}`}
                      title={obs.title}
                      observation={obs.observation}
                      numericBasis={obs.numericBasis}
                      dataLimitation={obs.dataLimitation}
                      proposedAction={obs.proposedAction}
                      hypothesisCheck={obs.hypothesisCheck}
                      badge={obs.marketingHypothesis ? 'гипотеза' : undefined}
                    />
                  ))}
                </div>
                <Expandable summary="Ограничения AI-контура">
                  <ul className="simple-list">
                    {aiInsights.limits.map((lim) => (
                      <li key={lim}>{lim}</li>
                    ))}
                  </ul>
                </Expandable>
              </div>
            ) : null}
            <h3 className="dash-subhead">Рекомендации (top)</h3>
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
          </DashBlock>

          <DashBlock
            id="block-audience"
            title="3. Аудитория, цели, сегменты"
            lead="Размер сегмента = уник. наблюдаемые профили. Пересечения прозрачны. Без выдуманной демографии."
          >
            <div className="audience-grid">
              <div>
                <h3 className="dash-subhead">Цели / UNKNOWN</h3>
                <GoalsChart distribution={analytics.goals.distributionAmongObservedVisits} />
                <p className="muted small">{analytics.goals.note}</p>
                <p className="small">
                  LEISURE:{' '}
                  {fmtShareWithDenom(
                    analytics.goals.leisureShareAmongObserved,
                    analytics.goals.distributionAmongObservedVisits.LEISURE ?? 0,
                    analytics.goals.shareDenominatorObservedVisits,
                    'визитов',
                  )}{' '}
                  · UNKNOWN:{' '}
                  {fmtShareWithDenom(
                    analytics.goals.unknownShareAmongObserved,
                    analytics.goals.unknownGoals,
                    analytics.goals.shareDenominatorObservedVisits,
                    'визитов',
                  )}
                </p>
              </div>
              <div>
                <h3 className="dash-subhead">Сегменты</h3>
                <ul className="seg-list">
                  {analytics.segments.map((seg) => (
                    <li key={seg.code}>
                      <strong>{seg.name || seg.code}</strong> — наблюдаемая аудитория{' '}
                      {seg.sizeUniqueProfiles}, CRM {seg.crmReachable}
                      <br />
                      <span className="muted">
                        Интересы:{' '}
                        {seg.typicalInterests?.length
                          ? seg.typicalInterests.join(', ')
                          : 'нет данных'}
                      </span>
                      <br />
                      Действие: {seg.marketingAction || seg.proposals.join('; ') || '—'}
                      <br />
                      События:{' '}
                      {seg.recommendedEvents?.length
                        ? seg.recommendedEvents.join('; ')
                        : seg.proposals.join('; ') || '—'}
                      <br />
                      <span className="muted small">{seg.overlapNote || seg.note}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
            <Expandable summary="Популярные события и билеты">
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
                  <h3 className="dash-subhead">Билеты (отдельно от входов)</h3>
                  <ul className="simple-list">
                    {analytics.tickets.map((t) => (
                      <li key={t.eventId}>
                        {t.eventId}: REG {t.registered} / BUY {t.purchased} / VAL {t.validated} /
                        CAN {t.cancelled}
                      </li>
                    ))}
                  </ul>
                </>
              ) : null}
            </Expandable>
          </DashBlock>

          {analytics.familiarity || analytics.linkFunnel ? (
            <DashBlock
              id="block-profile-link"
              title="Профили: знакомство и воронка LINKED"
              lead="P1 Stage 13.2 — cookie-профили, не физическая аудитория. Demo-presence KPIs отдельно."
            >
              {analytics.familiarity ? (
                <>
                  <h3 className="dash-subhead">Знакомство (LINKED)</h3>
                  <p className="small">
                    Профилей: {analytics.familiarity.linkedProfiles}
                  </p>
                  <ul className="simple-list" data-testid="familiarity-distribution">
                    {Object.entries(analytics.familiarity.amongLinked).map(([key, value]) => (
                      <li key={key}>
                        {key}: {value}
                      </li>
                    ))}
                  </ul>
                  <p className="muted small">{analytics.familiarity.note}</p>
                </>
              ) : null}
              {analytics.linkFunnel ? (
                <>
                  <h3 className="dash-subhead">Воронка TEMPORARY → LINKED</h3>
                  <ul className="simple-list" data-testid="link-funnel">
                    <li>TEMPORARY сейчас: {analytics.linkFunnel.temporaryProfiles}</li>
                    <li>LINKED сейчас: {analytics.linkFunnel.linkedProfiles}</li>
                    <li>Активировано в периоде: {analytics.linkFunnel.activatedInPeriod}</li>
                    <li>Связано в периоде: {analytics.linkFunnel.linkedInPeriod}</li>
                    <li>
                      Доля link в периоде:{' '}
                      {analytics.linkFunnel.linkRateAmongActivatedInPeriod == null
                        ? 'н/д'
                        : `${(analytics.linkFunnel.linkRateAmongActivatedInPeriod * 100).toFixed(1)}%`}
                    </li>
                  </ul>
                  <p className="muted small">{analytics.linkFunnel.note}</p>
                </>
              ) : null}
            </DashBlock>
          ) : null}

          <DashBlock
            id="block-quality"
            title="4. Источники, качество данных, CRM"
            lead="Ограничения источников на виду. CSV только при активном MARKETING consent. Контакты не на защите."
          >
            <div className="quality-grid">
              <ul className="simple-list">
                <li>
                  Покрытие периода: <strong>{analytics.quality.periodCoverageQuality}</strong> (
                  {analytics.quality.daysWithCounterCoverage}/{analytics.quality.daysInPeriod} дней)
                </li>
                <li>Источники: {analytics.quality.sources.join(', ') || '—'}</li>
                <li>Последний сенсор: {analytics.quality.lastSensorImportAt ?? 'н/д'}</li>
                <li>Последний билет: {analytics.quality.lastTicketImportAt ?? 'н/д'}</li>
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
                  Интерес: views {analytics.interest.eventViews}, QR{' '}
                  {analytics.interest.qrAttributedViews} — не загрузка зон
                </li>
              </ul>
              <div>
                <p className="muted small">{analytics.quality.attributionRule}</p>
                <p className="small">
                  CRM CSV: только voluntary email + активный MARKETING. Персональные контакты не
                  показываются на этом экране.
                </p>
                <button
                  type="button"
                  className="btn btn-secondary"
                  disabled={busy}
                  onClick={() => void onExport()}
                >
                  Скачать CSV CRM
                </button>
              </div>
            </div>
            <Expandable summary="DEMO-допущения и оговорки">
              <h3 className="dash-subhead">DEMO-допущения</h3>
              <ul className="simple-list">
                {analytics.quality.demoAssumptions.map((a) => (
                  <li key={a}>{a}</li>
                ))}
              </ul>
              <h3 className="dash-subhead">Оговорки</h3>
              <ul className="simple-list">
                {analytics.quality.caveats.map((c) => (
                  <li key={c}>{c}</li>
                ))}
              </ul>
            </Expandable>
          </DashBlock>
        </div>
      ) : null}
    </section>
  )
}
