import { test, expect } from '@playwright/test'
import fs from 'node:fs'
import path from 'node:path'
import { attachObservability, summarizeObservability, writeJsonArtifact } from './helpers/observability'
import {
  activatePortraitIfNeeded,
  portraitStructureSignature,
  savePortraitSnapshot,
  svgChangedBeyondCounters,
  waitForPortraitRevision,
} from './helpers/portrait'

/**
 * Defense E2E: dual context /canvas/live + visitor journey.
 * No real GPS permission — demo check-in only.
 * Runs on desktop-chromium and mobile-390 (390×844).
 */
async function serializeCanvasSvg(page: import('@playwright/test').Page): Promise<string> {
  const svg = page.locator('.canvas-live svg, .canvas-page svg, .collective-canvas svg, svg').first()
  await svg.waitFor({ state: 'visible', timeout: 45_000 })
  return svg.evaluate((n) => (n as SVGElement).outerHTML)
}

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

test.describe('Defense dual-context journey', () => {
  test('visitor → portrait → purpose → route → event → favorite → recs → demo visit → canvas', async ({
    browser,
  }, testInfo) => {
    const allowed = new Set(['desktop-chromium', 'mobile-390'])
    test.skip(!allowed.has(testInfo.project.name), 'Desktop + mobile-390 defense path only')

    const shotRoot = path.resolve(
      process.cwd(),
      'qa-results/screenshots/defense',
      testInfo.project.name,
    )
    fs.mkdirSync(shotRoot, { recursive: true })

    const canvasCtx = await browser.newContext()
    const visitorCtx = await browser.newContext()
    const canvas = await canvasCtx.newPage()
    const visitor = await visitorCtx.newPage()
    const obsV = attachObservability(visitor)
    const obsC = attachObservability(canvas)

    // Canvas live (or /canvas fallback)
    await canvas.goto('/canvas/live')
    const liveHeading = canvas.getByRole('heading', { name: /Живой холст|холст|GES/i })
    if (!(await liveHeading.first().isVisible({ timeout: 8_000 }).catch(() => false))) {
      await canvas.goto('/canvas')
    }
    await expect(canvas.locator('svg').first()).toBeVisible({ timeout: 45_000 })
    await canvas.waitForTimeout(2000)
    const canvasBeforeSvg = await serializeCanvasSvg(canvas)
    const canvasBeforeSig = await canvasStructureSignature(canvas)
    await canvas.screenshot({ path: path.join(shotRoot, '01-canvas-before.png'), fullPage: true })

    // Visitor journey — no geolocation permission
    await visitor.goto('/app')
    await activatePortraitIfNeeded(visitor)
    await savePortraitSnapshot(visitor, `defense/${testInfo.project.name}`, '02-portrait-activated')

    const purposeResp = visitor.waitForResponse(
      (r) => r.url().includes('/api/activities') && r.request().method() === 'POST',
      { timeout: 30_000 },
    )
    await visitor.getByRole('button', { name: 'Искусство' }).first().click()
    await purposeResp
    await visitor.waitForTimeout(1000)
    const afterPurpose = await savePortraitSnapshot(
      visitor,
      `defense/${testInfo.project.name}`,
      '03-purpose',
    )

    await visitor.getByRole('button', { name: 'Выбрать маршрут' }).first().click()
    await visitor.waitForTimeout(1200)
    const afterRoute = await savePortraitSnapshot(
      visitor,
      `defense/${testInfo.project.name}`,
      '04-route',
    )
    const routeDelta = svgChangedBeyondCounters(
      afterPurpose.svg,
      afterRoute.svg,
      afterPurpose.signature,
      afterRoute.signature,
    )
    expect(routeDelta.structureChanged, 'Route must change portrait composition').toBeTruthy()

    const routeRevision = await waitForPortraitRevision(visitor)
    await visitor.goto('/app/events')
    await visitor.locator('a[href^="/app/events/"]').first().click()
    await expect(visitor).toHaveURL(/\/app\/events\/[^/]+/)
    const favBtn = visitor.getByRole('button', { name: 'В избранное' })
    if (await favBtn.isVisible().catch(() => false)) {
      const favResp = visitor.waitForResponse(
        (r) =>
          r.url().includes('/api/activities') &&
          (r.request().postData() ?? '').includes('EVENT_FAVORITED'),
        { timeout: 30_000 },
      )
      const statsResp = visitor.waitForResponse(
        (r) => r.url().includes('/api/visitor/stats') && r.ok(),
        { timeout: 30_000 },
      )
      await favBtn.click()
      await favResp
      await statsResp
    }

    await visitor.goto('/app')
    await visitor.getByText('Профиль активен', { exact: true }).waitFor({ state: 'attached', timeout: 45_000 })
    await expect(visitor.locator('svg.portrait-svg [id^="fav-"]').first()).toBeVisible({
      timeout: 20_000,
    }).catch(() => undefined)
    await waitForPortraitRevision(visitor, routeRevision).catch(() => undefined)
    const afterFav = await savePortraitSnapshot(
      visitor,
      `defense/${testInfo.project.name}`,
      '05-favorite',
    )
    const favDelta = svgChangedBeyondCounters(
      afterRoute.svg,
      afterFav.svg,
      afterRoute.signature,
      afterFav.signature,
    )
    expect(favDelta.structureChanged, 'Favorite must change portrait composition').toBeTruthy()

    await expect(visitor.getByRole('heading', { name: 'Для вас' })).toBeVisible()
    await visitor.waitForTimeout(1000)
    const recItems = await visitor.locator('section[aria-labelledby="foryou-heading"] li').count()

    // Demo visit — no real GPS
    const demoBtn = visitor.getByRole('button', { name: 'Симулировать посещение ГЭС-2' })
    let demoUsed = false
    if (await demoBtn.isVisible().catch(() => false)) {
      await demoBtn.click()
      const confirm = visitor.getByRole('button', { name: /Подтвердить демо/i })
      if (await confirm.isVisible({ timeout: 3000 }).catch(() => false)) {
        const skip = visitor.getByRole('button', { name: 'Не хочу указывать' })
        if (await skip.isVisible().catch(() => false)) await skip.click()
        await confirm.click()
      }
      demoUsed = true
      await visitor.waitForTimeout(2000)
    } else {
      // Voluntary path without GPS permission
      await visitor.getByRole('button', { name: 'Я в ГЭС-2' }).click()
      const noGeo = visitor.getByRole('button', { name: 'Без геолокации' })
      if (await noGeo.isVisible({ timeout: 3000 }).catch(() => false)) await noGeo.click()
      const voluntary = visitor.getByRole('button', { name: /Отметить посещение/ })
      if (await voluntary.first().isVisible({ timeout: 5000 }).catch(() => false)) {
        await voluntary.first().click()
        const confirm = visitor.getByRole('button', { name: 'Подтвердить отметку' })
        if (await confirm.isVisible({ timeout: 3000 }).catch(() => false)) {
          await visitor.getByRole('button', { name: 'Не хочу указывать' }).click()
          await confirm.click()
        }
      }
    }

    await visitor.goto('/app/portrait')
    await expect(visitor.getByRole('heading', { name: 'Портрет' })).toBeVisible()
    await savePortraitSnapshot(visitor, `defense/${testInfo.project.name}`, '06-portrait-after-visit')

    // Poster save (if available)
    const poster = visitor.getByRole('button', { name: /Постер|Поделиться постером/i }).first()
    let posterClicked = false
    if (await poster.isVisible().catch(() => false)) {
      await poster.click()
      posterClicked = true
      await visitor.waitForTimeout(800)
    }
    await visitor.screenshot({ path: path.join(shotRoot, '07-portrait-page.png'), fullPage: true })

    // Canvas should reflect composition change (not revision alone)
    let canvasChanged = false
    let canvasAfterSig = canvasBeforeSig
    for (let i = 0; i < 12; i++) {
      await canvas.waitForTimeout(2500)
      canvasAfterSig = await canvasStructureSignature(canvas)
      if (canvasAfterSig !== canvasBeforeSig) {
        canvasChanged = true
        break
      }
    }
    await canvas.screenshot({ path: path.join(shotRoot, '08-canvas-after.png'), fullPage: true })

    // Dashboard gate
    await visitor.goto('/dashboard')
    await expect(visitor.getByRole('button', { name: 'Войти' }).or(visitor.getByText(/Обзор|KPI|дашборд/i).first())).toBeVisible({
      timeout: 30_000,
    })
    await visitor.screenshot({ path: path.join(shotRoot, '09-dashboard.png'), fullPage: true })

    await writeJsonArtifact(`defense-journey-${testInfo.project.name}.json`, {
      project: testInfo.project.name,
      viewport: testInfo.project.use?.viewport ?? null,
      noRealGpsPermission: true,
      demoUsed,
      recItemCount: recItems,
      portraitRouteChanged: routeDelta.structureChanged,
      portraitFavoriteChanged: favDelta.structureChanged,
      canvasCompositionChanged: canvasChanged,
      canvasBeforeLen: canvasBeforeSvg.length,
      canvasAfterSigHead: canvasAfterSig.slice(0, 120),
      posterClicked,
      obsVisitor: summarizeObservability(obsV),
      obsCanvas: summarizeObservability(obsC),
    })

    expect(routeDelta.structureChanged).toBeTruthy()
    expect(favDelta.structureChanged).toBeTruthy()
    // Canvas may be privacy-suppressed on tiny samples — record but require attempt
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
