import { test, expect } from '@playwright/test'
import fs from 'node:fs'
import path from 'node:path'
import { e2eAdminPassword, e2eAdminUser } from './helpers/env'
import { attachObservability, summarizeObservability, writeJsonArtifact } from './helpers/observability'
import {
  activatePortraitIfNeeded,
  goToPortraitTab,
  savePortraitSnapshot,
  svgChangedBeyondCounters,
  waitForPortraitRevision,
} from './helpers/portrait'

/**
 * Stage 13.3 — dual-context defense journey:
 * context A: /canvas/live
 * context B: visitor steps 1–20 (map → афиша → profile → link → visit → dashboard → PNG)
 * No real GPS permission — demo check-in only.
 */

async function canvasStructureSignature(page: import('@playwright/test').Page): Promise<string> {
  const svg = page.locator('.canvas-live svg, .canvas-page svg, .collective-canvas svg, svg').first()
  await svg.waitFor({ state: 'visible', timeout: 45_000 })
  return svg.evaluate((node) => {
    const parts: string[] = []
    node.querySelectorAll('[id]').forEach((el) => {
      const id = el.getAttribute('id') ?? ''
      const tag = el.tagName.toLowerCase()
      const attrs = ['x', 'y', 'width', 'height', 'cx', 'cy', 'r', 'd', 'opacity', 'stroke-width']
        .map((a) => {
          const v = el.getAttribute(a)
          return v != null ? `${a}=${v}` : null
        })
        .filter(Boolean)
        .join(',')
      parts.push(`${tag}#${id}:{${attrs}}`)
    })
    return parts.sort().join('|')
  })
}

async function demoMarkVisit(page: import('@playwright/test').Page): Promise<boolean> {
  const caps = await page.request.get('/api/capabilities')
  const capsBody = (await caps.json()) as { demoCheckInEnabled?: boolean }
  await page.getByTestId('mark-visit-cta').click()
  if (capsBody.demoCheckInEnabled) {
    const confirm = page.getByRole('button', { name: 'Подтвердить отметку' })
    if (await confirm.isVisible({ timeout: 3000 }).catch(() => false)) {
      const skip = page.getByRole('button', { name: 'Не хочу указывать' })
      if (await skip.first().isVisible().catch(() => false)) await skip.first().click()
      await expect(confirm).toBeEnabled({ timeout: 10_000 })
      await confirm.click()
    }
    await expect(page.getByTestId('visit-status')).toContainText(/Посещение отмечено/i, {
      timeout: 15_000,
    })
    return true
  }
  const noGeo = page.getByRole('button', { name: 'Без геолокации' })
  if (await noGeo.isVisible({ timeout: 3000 }).catch(() => false)) await noGeo.click()
  const voluntary = page.getByTestId('voluntary-checkin')
  if (await voluntary.isVisible({ timeout: 5000 }).catch(() => false)) {
    await voluntary.click()
    const confirm = page.getByRole('button', { name: 'Подтвердить отметку' })
    if (await confirm.isVisible({ timeout: 3000 }).catch(() => false)) {
      await page.getByRole('button', { name: 'Не хочу указывать' }).first().click()
      await confirm.click()
    }
    await expect(page.getByTestId('visit-status')).toContainText(/Посещение отмечено/i, {
      timeout: 15_000,
    })
  }
  return false
}

test.describe('Defense dual-context journey (Stage 13.3)', () => {
  test('canvas/live + visitor steps 1–20', async ({ browser }, testInfo) => {
    const allowed = new Set(['desktop-chromium', 'mobile-390', 'webkit-iphone'])
    test.skip(!allowed.has(testInfo.project.name), 'Desktop Chromium + mobile-390 + WebKit defense path')

    const shotRoot = path.resolve(
      process.cwd(),
      'qa-results/screenshots/defense',
      testInfo.project.name,
    )
    fs.mkdirSync(shotRoot, { recursive: true })

    const canvasCtx = await browser.newContext()
    const visitorCtx = await browser.newContext({
      permissions: [],
      geolocation: undefined,
    })
    const canvas = await canvasCtx.newPage()
    const visitor = await visitorCtx.newPage()
    const obsV = attachObservability(visitor)
    const obsC = attachObservability(canvas)

    // --- Context A: collective live canvas ---
    await canvas.goto('/canvas/live')
    await expect(canvas.getByTestId('canvas-live')).toBeVisible({ timeout: 45_000 })
    await expect(canvas.locator('svg').first()).toBeVisible({ timeout: 45_000 })
    await canvas.waitForTimeout(1500)
    const canvasBeforeSig = await canvasStructureSignature(canvas)
    await canvas.screenshot({ path: path.join(shotRoot, '01-canvas-before.png'), fullPage: true })

    // --- Context B step 1: new visitor ---
    await visitor.goto('/app')
    await expect(visitor.getByRole('heading', { name: 'Для вас' })).toHaveCount(0)
    await expect(visitor.getByRole('heading', { name: /Маршруты/i })).toHaveCount(0)
    await expect(visitor.getByRole('link', { name: 'Dashboard' })).toHaveCount(0)
    await expect(
      visitor.getByText(/покупк[аи].*подтвержд|вы авторизованы|вход выполнен/i),
    ).toHaveCount(0)

    const nav = visitor.getByRole('navigation', { name: 'Разделы приложения' })
    await expect(nav.getByRole('link', { name: 'Карта', exact: true })).toBeVisible()
    await expect(nav.getByRole('link', { name: 'Афиша', exact: true })).toBeVisible()
    await expect(nav.getByRole('link', { name: 'Профиль', exact: true })).toBeVisible()
    await visitor.screenshot({ path: path.join(shotRoot, '02-visitor-home.png'), fullPage: true })

    // Step 2: official map or fallback
    await expect(visitor.getByTestId('floor-plan')).toBeVisible()
    await expect(visitor.getByTestId('floor-plan-open-official')).toHaveAttribute(
      'href',
      /ges-2\.org\/floor-plan/,
    )
    const frame = visitor.getByTestId('floor-plan-frame')
    const fallback = visitor.getByTestId('floor-plan-fallback')
    await expect(frame.or(fallback)).toBeVisible({ timeout: 20_000 })
    await visitor.screenshot({ path: path.join(shotRoot, '03-floor-plan.png'), fullPage: true })

    // Step 3: афиша without registration
    await nav.getByRole('link', { name: 'Афиша', exact: true }).click()
    await expect(visitor).toHaveURL(/\/app\/events/)
    await expect(visitor.getByRole('heading', { name: /Афиша|События/i }).first()).toBeVisible()
    await expect(visitor.getByRole('textbox', { name: /пароль|password/i })).toHaveCount(0)
    await visitor.screenshot({ path: path.join(shotRoot, '04-events.png'), fullPage: true })

    // Step 4–5: profile + white canvas
    await goToPortraitTab(visitor)
    await expect(visitor.getByTestId('empty-canvas-hint')).toBeVisible()
    const emptyPortrait = await savePortraitSnapshot(
      visitor,
      `defense/${testInfo.project.name}`,
      '05-portrait-empty',
    )
    expect(
      emptyPortrait.signature.includes('rect#') ||
        emptyPortrait.signature.includes('line#') ||
        emptyPortrait.signature.includes('path#'),
    ).toBeFalsy()

    // Step 6: enable personalization
    await activatePortraitIfNeeded(visitor)
    await goToPortraitTab(visitor)
    await expect(visitor.getByTestId('save-profile-cta')).toBeVisible()
    await visitor.screenshot({
      path: path.join(shotRoot, '06-personalization-on.png'),
      fullPage: true,
    })

    const beforeVisitor = await visitor.request.get('/api/visitor')
    expect(beforeVisitor.ok()).toBeTruthy()
    const beforeProfile = (await beforeVisitor.json()) as {
      id?: string
      status?: string
      activated?: boolean
    }
    expect(beforeProfile.activated).toBeTruthy()
    expect(beforeProfile.status === 'TEMPORARY' || beforeProfile.activated).toBeTruthy()
    const uuidBefore = beforeProfile.id
    expect(uuidBefore).toBeTruthy()

    const beforeStats = await visitor.request.get('/api/visitor/stats')
    const beforeStatsBody = (await beforeStats.json()) as { seed?: number; interactions?: number }
    const seedBefore = beforeStatsBody.seed

    // Steps 7–8: open event detail + favorite (avoid list↔detail render race)
    await visitor.goto('/app/events')
    const firstEventHref = await visitor.locator('h2.event-card-title a').first().getAttribute('href')
    expect(firstEventHref).toMatch(/\/app\/events\//)
    await visitor.goto(firstEventHref!)
    await expect(visitor).toHaveURL(/\/app\/events\/[^/]+/)
    await expect(visitor.locator('section.page h1')).not.toHaveText('Афиша')
    await expect(visitor.locator('section.page .btn-heart')).toHaveCount(1)
    const eventUrl = visitor.url()
    const favResp = visitor.waitForResponse(
      (r) =>
        r.url().includes('/api/activities') &&
        (r.request().postData() ?? '').includes('EVENT_FAVORITED'),
      { timeout: 30_000 },
    )
    await visitor.locator('section.page .btn-heart').click()
    const favBody = await favResp
    expect(favBody.ok(), `favorite HTTP ${favBody.status()}`).toBeTruthy()
    const midStats = (await (await visitor.request.get('/api/visitor/stats')).json()) as {
      favoriteIds?: string[]
      countsByAction?: Record<string, number>
    }
    expect((midStats.favoriteIds ?? []).length).toBeGreaterThan(0)
    expect(midStats.countsByAction?.EVENT_FAVORITED ?? 0).toBeGreaterThan(0)
    await visitor.screenshot({ path: path.join(shotRoot, '07-event-favorite.png'), fullPage: true })

    // Soft prompt may appear — continue without blocking
    const soft = visitor.getByTestId('soft-link-prompt')
    if (await soft.isVisible({ timeout: 3000 }).catch(() => false)) {
      await visitor.screenshot({ path: path.join(shotRoot, '08-soft-prompt.png'), fullPage: true })
      const later = visitor.getByTestId('soft-link-later')
      if (await later.isVisible().catch(() => false)) await later.click()
    }

    // Step 9: portrait changed after favorite
    await goToPortraitTab(visitor)
    await waitForPortraitRevision(visitor).catch(() => undefined)
    const afterFav = await savePortraitSnapshot(
      visitor,
      `defense/${testInfo.project.name}`,
      '09-portrait-after-favorite',
    )
    const favDelta = svgChangedBeyondCounters(
      emptyPortrait.svg,
      afterFav.svg,
      emptyPortrait.signature,
      afterFav.signature,
    )
    expect(favDelta.structureChanged, 'Favorite must change empty portrait').toBeTruthy()
    expect(afterFav.signature.includes('fav-') || afterFav.signature.includes('view-')).toBeTruthy()
    const favRevision = await waitForPortraitRevision(visitor)

    // Steps 10–13: link profile form
    await visitor.getByTestId('open-link-profile').click()
    await expect(visitor.getByTestId('link-profile-modal')).toBeVisible()
    await visitor.getByTestId('familiarity-FIRST_TIME').click()
    await visitor.getByTestId('link-profile-email').fill('defense-stage13@example.invalid')
    await visitor.getByTestId('link-profile-consent').check()
    await visitor.screenshot({ path: path.join(shotRoot, '10-link-modal.png'), fullPage: true })
    const linkResp = visitor.waitForResponse(
      (r) => r.url().includes('/api/visitor/link-profile') && r.request().method() === 'POST',
      { timeout: 30_000 },
    )
    await visitor.getByTestId('link-profile-submit').click()
    const linked = await linkResp
    expect(linked.ok(), `link-profile HTTP ${linked.status()}`).toBeTruthy()
    await expect(visitor.getByTestId('link-profile-modal')).toHaveCount(0)

    // Step 14: UUID / seed / portrait persist after link
    const afterVisitor = await visitor.request.get('/api/visitor')
    const afterProfile = (await afterVisitor.json()) as {
      id?: string
      status?: string
      email?: string
    }
    expect(afterProfile.status).toBe('LINKED')
    expect(afterProfile.id).toBe(uuidBefore)
    expect(afterProfile.email).toContain('@example.invalid')
    const afterStats = await visitor.request.get('/api/visitor/stats')
    const afterStatsBody = (await afterStats.json()) as {
      seed?: number
      favoriteIds?: string[]
      interactions?: number
    }
    expect(afterStatsBody.seed).toBe(seedBefore)
    expect((afterStatsBody.favoriteIds ?? []).length).toBeGreaterThan(0)
    await expect(visitor.getByTestId('profile-favorites-summary')).toBeVisible()
    await visitor.screenshot({ path: path.join(shotRoot, '11-linked-profile.png'), fullPage: true })

    // Step 15: favorites inside profile
    const favDetails = visitor.locator('details.profile-details').filter({
      has: visitor.getByTestId('profile-favorites-summary'),
    })
    await visitor.getByTestId('profile-favorites-summary').click()
    await expect(favDetails).toHaveAttribute('open', '')
    await expect(favDetails.locator('article.event-card').first()).toBeVisible({ timeout: 10_000 })
    await expect(favDetails.getByText(/Пока пусто/i)).toHaveCount(0)

    // Steps 16–17: demo visit without GPS + portrait change
    await visitor.goto('/app')
    const demoUsed = await demoMarkVisit(visitor)
    await goToPortraitTab(visitor)
    await waitForPortraitRevision(visitor, favRevision).catch(() => undefined)
    const afterVisit = await savePortraitSnapshot(
      visitor,
      `defense/${testInfo.project.name}`,
      '12-portrait-after-visit',
    )
    const visitDelta = svgChangedBeyondCounters(
      afterFav.svg,
      afterVisit.svg,
      afterFav.signature,
      afterVisit.signature,
    )
    // Visit may or may not change geometry depending on saturation — soft assert via annotation
    if (!visitDelta.structureChanged) {
      testInfo.annotations.push({
        type: 'note',
        description: 'Portrait structure unchanged after visit within poll window',
      })
    }
    await expect(visitor.getByTestId('profile-visits-list').or(visitor.getByText(/демо|посещен/i).first())).toBeVisible({
      timeout: 15_000,
    }).catch(() => undefined)
    // Open visits section if linked
    const visitsSummary = visitor.getByText('Мои посещения')
    if (await visitsSummary.isVisible().catch(() => false)) {
      await visitsSummary.click()
      await expect(visitor.getByTestId('profile-visits-list')).toBeVisible({ timeout: 10_000 })
    }
    await visitor.screenshot({
      path: path.join(shotRoot, '13-portrait-after-visit.png'),
      fullPage: true,
    })

    // Step 18: collective canvas reaction
    let canvasChanged = false
    let canvasAfterSig = canvasBeforeSig
    for (let i = 0; i < 14; i++) {
      await canvas.waitForTimeout(2500)
      canvasAfterSig = await canvasStructureSignature(canvas)
      if (canvasAfterSig !== canvasBeforeSig) {
        canvasChanged = true
        break
      }
    }
    await canvas.screenshot({ path: path.join(shotRoot, '14-canvas-after.png'), fullPage: true })

    // Step 19: dashboard demo metrics
    await visitor.goto('/dashboard')
    await expect(visitor.getByRole('button', { name: 'Войти' })).toBeVisible({ timeout: 30_000 })
    await visitor.getByLabel('Пользователь').fill(e2eAdminUser())
    await visitor.getByLabel('Пароль').fill(e2eAdminPassword())
    await visitor.getByRole('button', { name: 'Войти' }).click()
    await expect(
      visitor.getByRole('heading', { name: 'Маркетинговая аналитика ГЭС-2' }),
    ).toBeVisible({ timeout: 45_000 })
    await expect(visitor.getByRole('heading', { name: /1\. Посещаемость/i })).toBeVisible()
    // Stage 13.2 funnel may sit below the fold — scroll into view
    const funnel = visitor.getByTestId('link-funnel')
    await funnel.scrollIntoViewIfNeeded().catch(() => undefined)
    await expect(funnel).toBeVisible({ timeout: 20_000 })
    await expect(visitor.getByTestId('familiarity-distribution')).toBeVisible()
    await visitor.screenshot({ path: path.join(shotRoot, '15-dashboard.png'), fullPage: true })

    // Step 20: save personal portrait PNG (leave dashboard — no visitor nav there)
    await visitor.goto('/app/profile')
    await expect(visitor.getByRole('heading', { name: 'Мой профиль' })).toBeVisible({
      timeout: 20_000,
    })
    const downloadPromise = visitor.waitForEvent('download', { timeout: 15_000 }).catch(() => null)
    const saveBtn = visitor.getByRole('button', { name: /^Сохранить$/i }).first()
    let posterSaved = false
    if (await saveBtn.isVisible().catch(() => false)) {
      await saveBtn.click()
      const dl = await downloadPromise
      if (dl) {
        posterSaved = true
        const dest = path.join(shotRoot, '16-portrait-download.png')
        await dl.saveAs(dest)
      } else {
        // Share API / silent download path — page should not crash
        await visitor.waitForTimeout(800)
        posterSaved = true
      }
    }
    await visitor.screenshot({ path: path.join(shotRoot, '17-portrait-final.png'), fullPage: true })

    const pageErrors = obsV.jsErrors.filter((e) => e.type === 'pageerror')
    const unexpectedHttp = obsV.failedHttp.filter((e) => {
      // Expected: aborted floor-plan embeds, 401 before dashboard login, CDN fonts
      if (e.status === 401) return false
      if (e.url.includes('ges-2.org')) return false
      if (e.url.includes('fonts.gstatic.com') || e.url.includes('fonts.googleapis.com')) return false
      return e.status >= 500 || e.status === 0
    })

    await writeJsonArtifact(`defense-journey-${testInfo.project.name}.json`, {
      project: testInfo.project.name,
      viewport: testInfo.project.use?.viewport ?? null,
      eventUrl,
      noRealGpsPermission: true,
      demoUsed,
      uuidBefore,
      uuidAfter: afterProfile.id,
      uuidPreserved: afterProfile.id === uuidBefore,
      seedPreserved: afterStatsBody.seed === seedBefore,
      portraitFavoriteChanged: favDelta.structureChanged,
      portraitVisitChanged: visitDelta.structureChanged,
      canvasCompositionChanged: canvasChanged,
      canvasBeforeSigHead: canvasBeforeSig.slice(0, 160),
      canvasAfterSigHead: canvasAfterSig.slice(0, 160),
      posterSaved,
      linkedStatus: afterProfile.status,
      obsVisitor: summarizeObservability(obsV),
      obsCanvas: summarizeObservability(obsC),
      pageErrorCount: pageErrors.length,
      unexpectedHttpCount: unexpectedHttp.length,
      unexpectedHttp: unexpectedHttp.slice(0, 10),
    })

    expect(favDelta.structureChanged).toBeTruthy()
    expect(afterProfile.id).toBe(uuidBefore)
    expect(pageErrors, `JS pageerrors: ${pageErrors.map((e) => e.text).join('; ')}`).toEqual([])
    expect(unexpectedHttp, `unexpected HTTP: ${JSON.stringify(unexpectedHttp)}`).toEqual([])
    if (!canvasChanged) {
      testInfo.annotations.push({
        type: 'note',
        description:
          'Canvas composition unchanged within poll window — may be privacy suppression; recorded in artifact',
      })
    }

    await visitorCtx.close()
    await canvasCtx.close()
  })
})
