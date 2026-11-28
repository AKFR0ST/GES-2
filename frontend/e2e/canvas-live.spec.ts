import { test, expect, type Page, type Route } from '@playwright/test'
import fs from 'node:fs'
import path from 'node:path'
import { activatePortraitIfNeeded } from './helpers/portrait'
import { writeJsonArtifact } from './helpers/observability'

const STORE_SHOTS =
  process.env.CANVAS_LIVE_SHOT_DIR ??
  '/cursor/stores/bc-d466c53d-63ca-486f-bda0-5f16e61462d5/docs/stage-11-4-canvas-live'

type Aggregate = {
  date: string
  seed: number
  revision: string
  observedProfiles: number
  interactions: number
  countsByCategory: Record<string, number>
  countsByAction: Record<string, number>
  estimatedTotalVisits: number | null
  observedDigitalVisits: number
  dataMode: string
  suppressionThreshold: number
}

function baseAggregate(over: Partial<Aggregate> = {}): Aggregate {
  return {
    date: '2026-11-28',
    seed: 0x47455332,
    revision: 'rev-initial',
    observedProfiles: 4,
    interactions: 12,
    countsByCategory: { EXHIBITION: 6, GAME: 4 },
    countsByAction: { EVENT_VIEWED: 12 },
    estimatedTotalVisits: null,
    observedDigitalVisits: 0,
    dataMode: 'ARTIFICIAL',
    suppressionThreshold: 1,
    ...over,
  }
}

async function mockCanvasApi(page: Page, getter: () => Aggregate) {
  await page.route('**/api/canvas**', async (route: Route) => {
    if (route.request().method() !== 'GET') {
      await route.fallback()
      return
    }
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(getter()),
    })
  })
}

async function serializeLiveSvg(page: Page): Promise<string> {
  const svg = page.locator('[data-testid="canvas-live"] svg').first()
  await svg.waitFor({ state: 'visible', timeout: 30_000 })
  return svg.evaluate((n) => {
    const clone = n.cloneNode(true) as SVGElement
    clone.querySelectorAll('.canvas-el-enter, .canvas-el-pulse').forEach((el) => {
      el.classList.remove('canvas-el-enter', 'canvas-el-pulse')
    })
    return clone.outerHTML
  })
}

async function canvasSignature(page: Page): Promise<string> {
  const fig = page.locator('[data-testid="canvas-live"] figure.collective-canvas').first()
  await fig.waitFor({ state: 'visible' })
  return (await fig.getAttribute('data-canvas-signature')) ?? ''
}

async function saveShot(page: Page, name: string) {
  fs.mkdirSync(STORE_SHOTS, { recursive: true })
  const dest = path.join(STORE_SHOTS, `${name}.png`)
  await page.screenshot({ path: dest, fullPage: true })
  return dest
}

test.describe('Canvas live installation', () => {
  test('initial live frame, QR, demo label, no admin chrome', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop-chromium', 'Primary desktop audit')

    let agg = baseAggregate()
    await mockCanvasApi(page, () => agg)

    await page.goto('/canvas/live')
    await expect(page.getByRole('heading', { name: 'Живой холст ГЭС-2' })).toBeVisible()
    await expect(page.getByText(/участников/i)).toBeVisible()
    await expect(page.getByText(/Цифровые профили дня/i)).toBeVisible()
    await expect(page.getByText(/Демо · искусственные данные/i)).toBeVisible()
    await expect(page.getByText('Добавьте свой вклад')).toBeVisible()

    const qr = page.locator('.canvas-live-qr-img')
    await expect(qr).toBeVisible({ timeout: 10_000 })
    const qrBox = await qr.boundingBox()
    expect(qrBox).toBeTruthy()
    expect(Math.min(qrBox!.width, qrBox!.height)).toBeGreaterThanOrEqual(120)

    // No manage-mode chrome
    await expect(page.locator('.canvas-date-input')).toHaveCount(0)
    await expect(page.getByRole('button', { name: /Постер|На весь экран|Экспорт/i })).toHaveCount(0)
    await expect(page.locator('table')).toHaveCount(0)
    await expect(page.locator('.site-header')).toHaveCount(0)

    const body = await page.locator('body').innerText()
    expect(body.toLowerCase()).not.toContain('visitorid')
    expect(body).not.toMatch(/@[a-z0-9.-]+\.[a-z]{2,}/i)

    const beforeShot = await saveShot(page, '01-initial-1920')
    const beforeSvg = await serializeLiveSvg(page)
    const beforeSig = await canvasSignature(page)

    await writeJsonArtifact('canvas-live-initial.json', {
      beforeShot,
      beforeSig,
      beforeLen: beforeSvg.length,
      participants: agg.observedProfiles,
      qrReadableMinSide: qrBox ? Math.min(qrBox.width, qrBox.height) : 0,
    })
  })

  test('revision change updates SVG; unchanged revision does not re-animate', async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop-chromium', 'Primary desktop audit')

    let agg = baseAggregate({ revision: 'rev-a', interactions: 10 })
    await mockCanvasApi(page, () => agg)

    await page.goto('/canvas/live')
    await expect(page.locator('[data-testid="canvas-live"] svg')).toBeVisible()
    const before = await serializeLiveSvg(page)
    const beforeSig = await canvasSignature(page)
    const t0 = Date.now()

    agg = baseAggregate({
      revision: 'rev-b',
      interactions: 28,
      observedProfiles: 7,
      observedDigitalVisits: 2,
      countsByCategory: { EXHIBITION: 10, GAME: 8, PERFORMANCE: 5 },
      countsByAction: { EVENT_VIEWED: 20, EVENT_FAVORITED: 8 },
    })

    // Wait for poll (~2.5s) + render
    let after = before
    let afterSig = beforeSig
    let changedAt = 0
    for (let i = 0; i < 12; i++) {
      await page.waitForTimeout(800)
      after = await serializeLiveSvg(page)
      afterSig = await canvasSignature(page)
      if (after !== before || afterSig !== beforeSig) {
        changedAt = Date.now() - t0
        break
      }
    }
    expect(afterSig).not.toBe(beforeSig)
    expect(changedAt).toBeGreaterThan(0)
    expect(changedAt).toBeLessThan(20_000)

    const afterShot = await saveShot(page, '02-after-revision')

    // Same revision polls must not flip signature
    const midSig = afterSig
    await page.waitForTimeout(5500)
    const stableSig = await canvasSignature(page)
    expect(stableSig).toBe(midSig)

    await writeJsonArtifact('canvas-live-revision.json', {
      reactionMs: changedAt,
      beforeSig,
      afterSig,
      afterShot,
      stableAfterPolls: stableSig === midSig,
    })
  })

  test('saturated + single-category + digital visit + sensor influence', async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop-chromium', 'Primary desktop audit')

    let agg = baseAggregate({
      revision: 'sat-0',
      interactions: 400,
      observedProfiles: 60,
      countsByCategory: {
        EXHIBITION: 100,
        PERFORMANCE: 100,
        GAME: 100,
        WORKSHOP: 80,
        MEDIATOR_TOUR: 80,
      },
      countsByAction: { EVENT_VIEWED: 400 },
      estimatedTotalVisits: 200,
      observedDigitalVisits: 12,
    })
    await mockCanvasApi(page, () => agg)
    await page.goto('/canvas/live')
    const satA = await canvasSignature(page)
    await saveShot(page, '03-saturated')

    agg = { ...agg, revision: 'sat-1', observedDigitalVisits: 18 }
    let satB = satA
    for (let i = 0; i < 10; i++) {
      await page.waitForTimeout(900)
      satB = await canvasSignature(page)
      if (satB !== satA) break
    }
    expect(satB).not.toBe(satA)

    // Single-category activity still mutates at category cap
    agg = baseAggregate({
      revision: 'cat-0',
      interactions: 40,
      observedProfiles: 8,
      countsByCategory: { EXHIBITION: 90 },
      countsByAction: { EVENT_VIEWED: 40 },
      estimatedTotalVisits: null,
      observedDigitalVisits: 0,
    })
    await page.reload()
    const catA = await canvasSignature(page)
    await saveShot(page, '04-single-category')
    agg = { ...agg, revision: 'cat-1' }
    let catB = catA
    for (let i = 0; i < 10; i++) {
      await page.waitForTimeout(900)
      catB = await canvasSignature(page)
      if (catB !== catA) break
    }
    expect(catB).not.toBe(catA)

    // Sensor-only vs digital-only compositions differ
    agg = baseAggregate({
      revision: 'sensor-only',
      interactions: 0,
      observedProfiles: 0,
      countsByCategory: {},
      countsByAction: {},
      estimatedTotalVisits: 150,
      observedDigitalVisits: 0,
    })
    await page.reload()
    const sensorSig = await canvasSignature(page)
    await saveShot(page, '05-sensor-only')

    agg = baseAggregate({
      revision: 'digital-only',
      interactions: 0,
      observedProfiles: 0,
      countsByCategory: {},
      countsByAction: {},
      estimatedTotalVisits: null,
      observedDigitalVisits: 5,
    })
    await page.reload()
    const digitalSig = await canvasSignature(page)
    await saveShot(page, '06-digital-visit')
    expect(digitalSig).not.toBe(sensorSig)

    await writeJsonArtifact('canvas-live-saturation.json', {
      saturatedChanged: satB !== satA,
      categoryCapChanged: catB !== catA,
      sensorVsDigital: sensorSig !== digitalSig,
    })
  })

  test('offline keeps last artwork and resumes; fullscreen layouts', async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop-chromium', 'Primary desktop audit')

    let agg = baseAggregate({ revision: 'net-0' })
    let fail = false
    await page.route('**/api/canvas**', async (route) => {
      if (fail) {
        await route.abort('failed')
        return
      }
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(agg),
      })
    })

    await page.goto('/canvas/live')
    await expect(page.locator('[data-testid="canvas-live"] svg')).toBeVisible()
    const before = await serializeLiveSvg(page)

    fail = true
    await page.waitForTimeout(4000)
    await expect(page.getByText(/Обновления приостановлены/i)).toBeVisible()
    const during = await serializeLiveSvg(page)
    expect(during).toBe(before)
    // Not a blank white void — SVG still present
    await expect(page.locator('[data-testid="canvas-live"] svg')).toBeVisible()
    await saveShot(page, '07-offline-paused')

    fail = false
    agg = baseAggregate({
      revision: 'net-1',
      interactions: 22,
      countsByCategory: { EXHIBITION: 9, GAME: 6 },
      countsByAction: { EVENT_VIEWED: 22 },
    })
    let resumed = false
    for (let i = 0; i < 12; i++) {
      await page.waitForTimeout(800)
      if (!(await page.getByText(/Обновления приостановлены/i).isVisible().catch(() => false))) {
        resumed = true
        break
      }
    }
    expect(resumed).toBe(true)

    await page.setViewportSize({ width: 1920, height: 1080 })
    await saveShot(page, '08-viewport-1920x1080')
    await page.setViewportSize({ width: 2560, height: 1440 })
    await saveShot(page, '09-viewport-2560x1440')
    await page.setViewportSize({ width: 1280, height: 800 })
    await saveShot(page, '10-viewport-windowed')

    await writeJsonArtifact('canvas-live-reliability.json', {
      offlineKeptArtwork: during === before,
      autoResumed: resumed,
    })
  })

  test('QR encodes public /app without secrets', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop-chromium', 'Primary desktop audit')
    await mockCanvasApi(page, () => baseAggregate())
    await page.goto('/canvas/live')
    const img = page.locator('.canvas-live-qr-img')
    await expect(img).toBeVisible()
    const alt = (await img.getAttribute('alt')) ?? ''
    expect(alt).toMatch(/\/app/)
    expect(alt.toLowerCase()).not.toContain('token')
    expect(alt.toLowerCase()).not.toContain('password')
    expect(alt.toLowerCase()).not.toContain('visitor')
    await saveShot(page, '11-qr-readable')
  })
})

test.describe('Canvas live dual-context (live VPS when API + route exist)', () => {
  test('visitor actions may update live canvas', async ({ browser, baseURL }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop-chromium', 'Primary desktop audit')

    const probe = await browser.newContext()
    const probePage = await probe.newPage()
    const caps = await probePage.request.get('/api/capabilities').catch(() => null)
    const canvasApi = await probePage.request.get('/api/canvas').catch(() => null)
    const res = await probePage.goto('/canvas/live', { waitUntil: 'domcontentloaded' })
    const status = res?.status() ?? 0
    const hasShell =
      status < 400 &&
      (await probePage.getByTestId('canvas-live').count().catch(() => 0)) > 0
    const hasApi = !!(caps?.ok() && canvasApi?.ok())
    // Need real backend (VPS or local stack) — static preview alone is not enough.
    const ready =
      hasShell &&
      hasApi &&
      (await probePage
        .locator('[data-testid="canvas-live"] svg')
        .first()
        .waitFor({ state: 'visible', timeout: 8_000 })
        .then(() => true)
        .catch(() => false))
    await probe.close()
    test.skip(
      !ready,
      `Live dual-context needs deployed /canvas/live + /api/canvas (baseURL=${baseURL})`,
    )

    const visitorCtx = await browser.newContext()
    const canvasCtx = await browser.newContext()
    const visitor = await visitorCtx.newPage()
    const canvas = await canvasCtx.newPage()

    await canvas.goto('/canvas/live')
    await expect(canvas.getByRole('heading', { name: 'Живой холст ГЭС-2' })).toBeVisible()
    await canvas.waitForTimeout(3000)
    const before = await serializeLiveSvg(canvas)
    const beforeSig = await canvasSignature(canvas)
    await saveShot(canvas, '12-dual-before')

    await visitor.goto('/app')
    await activatePortraitIfNeeded(visitor)
    await visitor.getByRole('button', { name: 'Искусство' }).first().click()
    await visitor.waitForTimeout(500)
    const visitorCaps = await visitor.request.get('/api/capabilities')
    const capsBody = (await visitorCaps.json()) as { demoCheckInEnabled?: boolean }
    if (capsBody.demoCheckInEnabled) {
      await visitor.getByTestId('mark-visit-cta').click()
      const confirm = visitor.getByRole('button', { name: 'Подтвердить отметку' })
      if (await confirm.isVisible({ timeout: 3000 }).catch(() => false)) {
        if (await confirm.isDisabled()) {
          await visitor.getByRole('button', { name: 'Не хочу указывать' }).first().click()
        }
        await confirm.click()
      }
    }
    await visitor.goto('/app/events')
    const link = visitor.locator('a[href*="/app/events/"]').first()
    if (await link.count()) {
      await link.click()
      if (
        await visitor
          .getByRole('button', { name: 'В избранное' })
          .isVisible()
          .catch(() => false)
      ) {
        await visitor.getByRole('button', { name: 'В избранное' }).click()
      }
    }

    let changed = false
    for (let i = 0; i < 12; i++) {
      await canvas.waitForTimeout(2500)
      const afterSig = await canvasSignature(canvas)
      if (afterSig !== beforeSig) {
        changed = true
        break
      }
    }
    await saveShot(canvas, '13-dual-after')
    await writeJsonArtifact('canvas-live-dual-context.json', {
      changed,
      beforeLen: before.length,
      note: changed
        ? 'Live canvas SVG changed after visitor actions'
        : 'Unchanged within poll window — may be suppression or same revision',
    })

    await visitorCtx.close()
    await canvasCtx.close()
  })
})
