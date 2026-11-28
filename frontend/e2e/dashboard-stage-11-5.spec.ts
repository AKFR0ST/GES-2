import { test, expect, type Page, type Route } from '@playwright/test'
import fs from 'node:fs'
import path from 'node:path'

const STORE_SHOTS =
  process.env.DASHBOARD_SHOT_DIR ??
  '/cursor/stores/bc-d466c53d-63ca-486f-bda0-5f16e61462d5/docs/stage-11-5-dashboard'

function sampleAnalytics() {
  return {
    from: '2026-11-22',
    to: '2026-11-28',
    timezone: 'Europe/Moscow',
    counter: {
      rawEntrances: 4200,
      missedEntryShareP: 0.12,
      correctedEstimate: 4772.7,
      sensitivityLow: 4500,
      sensitivityHigh: 5100,
      correctionApplied: true,
      demoCorrection: true,
      note: 'DEMO correction. BUG-13 start-day attribution.',
      intervalOverlapDetected: false,
      sourceCount: 1,
      multiSourceUnmerged: false,
      intervalsAttributedOutsidePeriod: 0,
    },
    digitalVisits: {
      observedVisits: 48,
      uniqueObservedProfiles: 31,
      repeatProfilesShare: 0.29,
      evidenceBreakdown: {
        DEMO_SIMULATED: 3,
        SELF_REPORTED: 20,
        PROBABLE_PRESENCE: 18,
        TICKET_VALIDATED: 10,
      },
      demoSimulatedVisits: 3,
      note: 'DEMO_SIMULATED excluded from operational KPIs.',
    },
    uniquePhysicalVisitors: {
      estimate: null,
      avgVisitFrequencyUsed: null,
      status: 'Недостаточно данных',
      note: 'Need justified frequency.',
    },
    digitalCoverage: {
      ratio: 0.11,
      status: 'PRELIMINARY',
      anomalyOver100: false,
      note: 'Comparable days only.',
      periodCoverageQuality: 'PARTIAL',
      comparableObservedVisits: 40,
      comparableEstimatedFlow: 3600,
    },
    goals: {
      distributionAmongObservedVisits: {
        ART: 12,
        LEISURE: 14,
        WORK: 4,
        SOCIAL: 6,
        EVENT: 5,
        OTHER: 2,
        UNKNOWN: 5,
      },
      knownGoals: 43,
      unknownGoals: 5,
      shareOfEstimatedFlow: 0.009,
      demoVocabulary: true,
      note: 'Digital sample only.',
      leisureShareAmongObserved: 14 / 48,
      unknownShareAmongObserved: 5 / 48,
      shareDenominatorObservedVisits: 48,
    },
    tickets: [
      {
        eventId: 'evt-1',
        registered: 40,
        purchased: 22,
        validated: 18,
        cancelled: 2,
        note: 'separate from entrances',
      },
    ],
    interest: {
      eventViews: 120,
      artworkScans: 15,
      qrAttributedViews: 28,
      note: 'interest not zone load',
    },
    dwell: {
      averageSeconds: null,
      sampleSize: 2,
      status: 'UNAVAILABLE',
      note: 'small sample',
    },
    dailySeries: [
      { date: '2026-11-22', observedVisits: 5, rawEntrances: 500 },
      { date: '2026-11-23', observedVisits: 7, rawEntrances: 620 },
      { date: '2026-11-24', observedVisits: 6, rawEntrances: null },
      { date: '2026-11-25', observedVisits: 8, rawEntrances: 710 },
      { date: '2026-11-26', observedVisits: 9, rawEntrances: 800 },
      { date: '2026-11-27', observedVisits: 7, rawEntrances: 680 },
      { date: '2026-11-28', observedVisits: 6, rawEntrances: 890 },
    ],
    popularEvents: [
      {
        eventId: 'evt-1',
        title: 'Вечерний перформанс',
        views: 40,
        favorites: 8,
        registrations: 5,
        purchases: 3,
        attended: 2,
        note: 'interest',
      },
    ],
    quality: {
      sources: ['demo-scenario-counter', 'digital-visits'],
      lastSensorImportAt: '2026-11-28T10:00:00Z',
      lastTicketImportAt: '2026-11-28T09:00:00Z',
      daysWithCounterCoverage: 6,
      daysInPeriod: 7,
      knownGoals: 43,
      unknownGoals: 5,
      demoAssumptions: ['Goal vocabulary temporary DEMO.', 'DEMO_SIMULATED jury simulations.'],
      caveats: [
        'Raw counter entrances ≠ unique people.',
        'Partial sensor coverage — PRELIMINARY.',
        'BUG-13 start-day attribution.',
      ],
      periodCoverageQuality: 'PARTIAL',
      attributionRule:
        'BUG-13: whole sensor interval attributed to Moscow calendar day of interval_start.',
    },
    insights: [
      {
        id: 'observed-vs-counter',
        title: 'Посещаемость и цифровой охват',
        observation: '48 наблюдаемых цифровых визитов и 31 уникальный профиль; сырые входы 4200.',
        numericBasis: 'observedVisits=48; uniqueObservedProfiles=31; rawEntrances=4200; demoSimulatedVisits=3',
        dataLimitation: 'Цифровые визиты ≠ физический поток. BUG-13 start-day attribution.',
        proposedAction: 'Сверить покрытие счётчиком; не смешивать DEMO_SIMULATED с operational KPI.',
        hypothesisCheck: 'Растёт ли доля TICKET_VALIDATED при том же покрытии?',
      },
      {
        id: 'leisure-share',
        title: 'Доля досуговых визитов (цифровая выборка)',
        observation: 'Среди наблюдаемых цифровых визитов LEISURE=14 (29.2%).',
        numericBasis: 'LEISURE=14 / observedVisits=48 → leisureShare=29.2%',
        dataLimitation: 'Цифровая выборка, не вся физическая аудитория.',
        proposedAction: 'Отслеживать leisureShare отдельно от физ. потока.',
        hypothesisCheck: 'Сравнить leisureShare с прошлым сопоставимым периодом.',
      },
      {
        id: 'goals-unknown',
        title: 'Цели визита и UNKNOWN',
        observation: 'Known=43, UNKNOWN=5 среди observedVisits=48.',
        numericBasis: 'UNKNOWN=5 / observedVisits=48 → unknownShare=10.4%',
        dataLimitation: 'Словарь целей — временный DEMO.',
        proposedAction: 'Мягко предложить confirmPurpose при чек-ине.',
        hypothesisCheck: 'Снизится ли доля UNKNOWN после confirmPurpose?',
      },
      {
        id: 'coverage-physical',
        title: 'Цифровой охват и уникальные физические',
        observation: 'Цифровой охват PRELIMINARY; уникальные физические: Недостаточно данных. Покрытие PARTIAL (6/7).',
        numericBasis: 'ratio=0.110; status=PRELIMINARY; periodCoverageQuality=PARTIAL',
        dataLimitation: 'Частичное покрытие → PRELIMINARY.',
        proposedAction: 'Дождаться полного покрытия или явно помечать предварительные цифры.',
        hypothesisCheck: 'Улучшится ли coverage после импорта пропусков?',
      },
      {
        id: 'demo-simulated',
        title: 'DEMO_SIMULATED (Stage 11.1)',
        observation: '3 демо-симуляции визита — отдельный контур DEMO.',
        numericBasis: 'demoSimulatedVisits=3; excluded from observedVisits=48',
        dataLimitation: 'Не повышает confidence реального присутствия.',
        proposedAction: 'Показывать демо-аналитику отдельно; произносить DEMO вслух.',
        hypothesisCheck: null,
      },
    ],
    segments: [
      {
        code: 'ART',
        name: 'Искусство / выставки',
        sizeUniqueProfiles: 10,
        crmReachable: 2,
        potentialHypothesis: 'Интерес к искусству.',
        eventTags: ['exhibition', 'installation'],
        proposals: ['Подсветить выставки'],
        note: 'Observed digital size.',
        typicalInterests: ['exhibition', 'installation'],
        marketingAction: 'Предложить медиаторский тур.',
        recommendedEvents: ['Текущие выставки', 'Медиаторский тур'],
        overlapNote: 'Пересечение сегментов возможно.',
      },
      {
        code: 'LEISURE',
        name: 'Досуг',
        sizeUniqueProfiles: 12,
        crmReachable: 3,
        potentialHypothesis: 'Досуговый визит.',
        eventTags: ['evening', 'live'],
        proposals: ['Вечерние события'],
        note: 'Observed digital size.',
        typicalInterests: ['evening', 'live'],
        marketingAction: 'Тест мягких вечерних форматов.',
        recommendedEvents: ['Вечерние события'],
        overlapNote: 'Пересечение сегментов возможно.',
      },
      {
        code: 'UNKNOWN',
        name: 'Цель не указана',
        sizeUniqueProfiles: 4,
        crmReachable: 0,
        potentialHypothesis: 'UNKNOWN.',
        eventTags: [],
        proposals: ['Предложить выбрать сценарий'],
        note: 'No demographics invented.',
        typicalInterests: [],
        marketingAction: 'Не приписывать JTBD без данных.',
        recommendedEvents: [],
        overlapNote: 'Пересечение сегментов возможно.',
      },
    ],
  }
}

async function mockDashboardApis(page: Page) {
  await page.route('**/api/analytics**', async (route: Route) => {
    const url = route.request().url()
    if (route.request().method() === 'POST' && url.includes('/insights')) {
      const a = sampleAnalytics()
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          source: 'TEMPLATE',
          from: a.from,
          to: a.to,
          timezone: a.timezone,
          observations: a.insights.map((t) => ({
            title: t.title,
            observation: t.observation,
            numericBasis: t.numericBasis,
            dataLimitation: t.dataLimitation,
            proposedAction: t.proposedAction,
            hypothesisCheck: t.hypothesisCheck,
            marketingHypothesis: Boolean(t.hypothesisCheck),
          })),
          limits: a.quality.caveats,
          error: null,
          gigachatConfigured: false,
        }),
      })
      return
    }
    if (route.request().method() !== 'GET') {
      await route.fallback()
      return
    }
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(sampleAnalytics()),
    })
  })
  await page.route('**/api/recommendations**', async (route: Route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        generatedAt: '2026-11-28T12:00:00Z',
        requested: 3,
        returned: 2,
        sparseData: false,
        sparseReason: null,
        items: [
          {
            eventId: 'evt-1',
            title: 'Вечерний перформанс',
            startsAt: '2026-11-29T18:00:00Z',
            tags: ['live'],
            score: 4.2,
            explanation: 'Высокий интерес в цифровой выборке.',
          },
          {
            eventId: 'evt-2',
            title: 'Медиаторский тур',
            startsAt: '2026-11-30T12:00:00Z',
            tags: ['exhibition'],
            score: 3.1,
            explanation: 'Совпадает с ART-сегментом.',
          },
        ],
      }),
    })
  })
}

async function saveShot(page: Page, name: string, fullPage = false) {
  fs.mkdirSync(STORE_SHOTS, { recursive: true })
  const dest = path.join(STORE_SHOTS, `${name}.png`)
  await page.screenshot({ path: dest, fullPage })
  return dest
}

test.describe('Stage 11.5 marketing dashboard', () => {
  test('four blocks, leisure share, DEMO label, wide layout', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop-chromium', 'Primary desktop audit')

    await mockDashboardApis(page)
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto('/dashboard')
    await expect(page.getByRole('heading', { name: '/dashboard' })).toBeVisible()
    await page.getByLabel('Пароль').fill('changeme')
    await page.getByRole('button', { name: 'Войти' }).click()

    await expect(page.getByRole('heading', { name: /Маркетинговая аналитика/i })).toBeVisible({
      timeout: 15_000,
    })
    await expect(page.getByRole('heading', { name: /1\. Посещаемость/i })).toBeVisible()
    await expect(page.getByRole('heading', { name: /2\. Инсайты/i })).toBeVisible()
    await expect(page.getByText(/Доля LEISURE/i).first()).toBeVisible()
    await expect(page.getByText(/DEMO_SIMULATED/i).first()).toBeVisible()
    await expect(page.getByText(/14\/48/).first()).toBeVisible()

    await saveShot(page, '01-overview-1440', true)

    await page.getByRole('heading', { name: /2\. Инсайты/i }).scrollIntoViewIfNeeded()
    await saveShot(page, '02-insights')

    await page.getByRole('heading', { name: /3\. Аудитория/i }).scrollIntoViewIfNeeded()
    await expect(page.getByText(/Искусство \/ выставки/i)).toBeVisible()
    await saveShot(page, '03-audience-segments')

    await page.getByRole('heading', { name: /4\. Источники/i }).scrollIntoViewIfNeeded()
    await expect(page.getByText(/PARTIAL/i).first()).toBeVisible()
    await page.getByText(/DEMO-допущения и оговорки/i).click()
    await expect(page.getByText(/BUG-13/i).first()).toBeVisible()
    await saveShot(page, '04-quality-crm')

    await page.setViewportSize({ width: 1920, height: 1080 })
    await page.evaluate(() => window.scrollTo(0, 0))
    await saveShot(page, '05-wide-1920', true)
  })
})
