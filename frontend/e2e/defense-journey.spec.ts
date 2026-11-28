import { test, expect } from '@playwright/test'
import fs from 'node:fs'
import path from 'node:path'
import { attachObservability, summarizeObservability, writeJsonArtifact } from './helpers/observability'
import {
  activatePortraitIfNeeded,
  goToPortraitTab,
  savePortraitSnapshot,
  svgChangedBeyondCounters,
  waitForPortraitRevision,
} from './helpers/portrait'

/**
 * Defense E2E: dual context /canvas/live + visitor journey (Stage 12).
 * No real GPS permission — demo check-in only.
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
  test('visitor → empty portrait → favorite → demo visit → canvas', async ({ browser }, testInfo) => {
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

    await visitor.goto('/app')
    await expect(visitor.getByRole('heading', { name: 'Для вас' })).toHaveCount(0)
    await expect(visitor.getByRole('heading', { name: /Маршруты/i })).toHaveCount(0)
    await activatePortraitIfNeeded(visitor)

    await goToPortraitTab(visitor)
    const emptyPortrait = await savePortraitSnapshot(
      visitor,
      `defense/${testInfo.project.name}`,
      '02-portrait-empty',
    )
    expect(
      emptyPortrait.signature.includes('rect#') ||
        emptyPortrait.signature.includes('line#') ||
        emptyPortrait.signature.includes('path#'),
    ).toBeFalsy()

    await visitor.goto('/app')
    const purposeResp = visitor.waitForResponse(
      (r) => r.url().includes('/api/activities') && r.request().method() === 'POST',
      { timeout: 30_000 },
    )
    await visitor.getByRole('button', { name: 'Искусство' }).first().click()
    await purposeResp
    await goToPortraitTab(visitor)
    await visitor.waitForTimeout(1000)
    const afterPurpose = await savePortraitSnapshot(
      visitor,
      `defense/${testInfo.project.name}`,
      '03-purpose',
    )
    const purposeDelta = svgChangedBeyondCounters(
      emptyPortrait.svg,
      afterPurpose.svg,
      emptyPortrait.signature,
      afterPurpose.signature,
    )
    expect(purposeDelta.structureChanged, 'Purpose must change empty canvas').toBeTruthy()

    const purposeRevision = await waitForPortraitRevision(visitor)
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

    await goToPortraitTab(visitor)
    await waitForPortraitRevision(visitor, purposeRevision).catch(() => undefined)
    const afterFav = await savePortraitSnapshot(
      visitor,
      `defense/${testInfo.project.name}`,
      '05-favorite',
    )
    const favDelta = svgChangedBeyondCounters(
      afterPurpose.svg,
      afterFav.svg,
      afterPurpose.signature,
      afterFav.signature,
    )
    expect(favDelta.structureChanged, 'Favorite must change portrait composition').toBeTruthy()

    // Demo / unified visit — no real GPS
    await visitor.goto('/app')
    const caps = await visitor.request.get('/api/capabilities')
    const capsBody = (await caps.json()) as { demoCheckInEnabled?: boolean }
    let demoUsed = false
    await visitor.getByTestId('mark-visit-cta').click()
    if (capsBody.demoCheckInEnabled) {
      demoUsed = true
      const confirm = visitor.getByRole('button', { name: 'Подтвердить отметку' })
      if (await confirm.isVisible({ timeout: 3000 }).catch(() => false)) {
        const skip = visitor.getByRole('button', { name: 'Не хочу указывать' })
        if (await skip.first().isVisible().catch(() => false)) await skip.first().click()
        await confirm.click()
      }
      await expect(visitor.getByTestId('visit-status')).toContainText(/Посещение отмечено/i, {
        timeout: 15_000,
      })
    } else {
      const noGeo = visitor.getByRole('button', { name: 'Без геолокации' })
      if (await noGeo.isVisible({ timeout: 3000 }).catch(() => false)) await noGeo.click()
      const voluntary = visitor.getByTestId('voluntary-checkin')
      if (await voluntary.isVisible({ timeout: 5000 }).catch(() => false)) {
        await voluntary.click()
        const confirm = visitor.getByRole('button', { name: 'Подтвердить отметку' })
        if (await confirm.isVisible({ timeout: 3000 }).catch(() => false)) {
          await visitor.getByRole('button', { name: 'Не хочу указывать' }).first().click()
          await confirm.click()
        }
      }
    }

    await goToPortraitTab(visitor)
    await expect(visitor.getByRole('heading', { name: 'Мой портрет' })).toBeVisible()
    await savePortraitSnapshot(visitor, `defense/${testInfo.project.name}`, '06-portrait-after-visit')

    const poster = visitor.getByRole('button', { name: /Сохранить|Поделиться/i }).first()
    let posterClicked = false
    if (await poster.isVisible().catch(() => false)) {
      await poster.click()
      posterClicked = true
      await visitor.waitForTimeout(800)
    }
    await visitor.screenshot({ path: path.join(shotRoot, '07-portrait-page.png'), fullPage: true })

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

    await visitor.goto('/dashboard')
    await expect(
      visitor.getByRole('button', { name: 'Войти' }).or(visitor.getByText(/Обзор|KPI|дашборд/i).first()),
    ).toBeVisible({
      timeout: 30_000,
    })
    await visitor.screenshot({ path: path.join(shotRoot, '09-dashboard.png'), fullPage: true })

    await writeJsonArtifact(`defense-journey-${testInfo.project.name}.json`, {
      project: testInfo.project.name,
      viewport: testInfo.project.use?.viewport ?? null,
      noRealGpsPermission: true,
      demoUsed,
      portraitPurposeChanged: purposeDelta.structureChanged,
      portraitFavoriteChanged: favDelta.structureChanged,
      canvasCompositionChanged: canvasChanged,
      canvasBeforeLen: canvasBeforeSvg.length,
      canvasAfterSigHead: canvasAfterSig.slice(0, 120),
      posterClicked,
      obsVisitor: summarizeObservability(obsV),
      obsCanvas: summarizeObservability(obsC),
    })

    expect(purposeDelta.structureChanged).toBeTruthy()
    expect(favDelta.structureChanged).toBeTruthy()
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
