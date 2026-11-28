import { test, expect } from '@playwright/test'
import fs from 'node:fs'
import path from 'node:path'
import { attachObservability, summarizeObservability, writeJsonArtifact } from './helpers/observability'
import {
  activatePortraitIfNeeded,
  portraitStructureSignature,
  savePortraitSnapshot,
  serializePortraitSvg,
  svgChangedBeyondCounters,
  waitForPortraitRevision,
} from './helpers/portrait'

test.describe('Portrait SVG evolution', () => {
  test('actions change SVG structure (not counter-only)', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop-chromium', 'Primary desktop audit')
    const obs = attachObservability(page)
    const log: Array<Record<string, unknown>> = []

    await page.goto('/app')
    await page
      .getByRole('button', { name: 'Создать мой портрет' })
      .or(page.getByText('Профиль активен', { exact: true }))
      .first()
      .waitFor({ timeout: 45_000 })
    const guest = await savePortraitSnapshot(page, 'portrait-evolution', '00-guest')
    log.push({ step: 'guest', signature: guest.signature.slice(0, 120) })

    await activatePortraitIfNeeded(page)
    await expect(page.getByText('Профиль активен', { exact: true })).toBeAttached()
    await page.waitForTimeout(800)
    const activated = await savePortraitSnapshot(page, 'portrait-evolution', '01-activated')
    log.push({
      step: 'activated',
      ...svgChangedBeyondCounters(guest.svg, activated.svg, guest.signature, activated.signature),
    })

    const purposeResp = page.waitForResponse(
      (r) => r.url().includes('/api/activities') && r.request().method() === 'POST',
      { timeout: 30_000 },
    )
    await page.getByRole('button', { name: 'Искусство' }).first().click()
    await purposeResp
    await page.waitForTimeout(1500)
    const purpose = await savePortraitSnapshot(page, 'portrait-evolution', '02-purpose-art')
    const purposeDelta = svgChangedBeyondCounters(
      activated.svg,
      purpose.svg,
      activated.signature,
      purpose.signature,
    )
    log.push({ step: 'purpose-ART', ...purposeDelta })
    expect(
      purposeDelta.structureChanged,
      'FAIL if SVG unchanged after PURPOSE_SELECTED',
    ).toBeTruthy()

    const purposeRevision = await waitForPortraitRevision(page)
    const routeResp = page.waitForResponse(
      (r) =>
        r.url().includes('/api/activities') &&
        r.request().method() === 'POST' &&
        (r.request().postData() ?? '').includes('ROUTE_SELECTED'),
      { timeout: 30_000 },
    )
    const routeStats = page.waitForResponse(
      (r) => r.url().includes('/api/visitor/stats') && r.ok(),
      { timeout: 30_000 },
    )
    await page.getByRole('button', { name: 'Выбрать маршрут' }).first().click()
    await routeResp
    await routeStats
    await waitForPortraitRevision(page, purposeRevision)
    const route = await savePortraitSnapshot(page, 'portrait-evolution', '03-route')
    const routeDelta = svgChangedBeyondCounters(
      purpose.svg,
      route.svg,
      purpose.signature,
      route.signature,
    )
    log.push({ step: 'route', ...routeDelta })
    expect(
      routeDelta.structureChanged,
      'FAIL if SVG unchanged after ROUTE_SELECTED (waited save+stats)',
    ).toBeTruthy()

    // Favorite via event detail (listing has many identical buttons)
    const routeRevision = await waitForPortraitRevision(page)
    await page.goto('/app/events')
    await page.locator('a[href^="/app/events/"]').first().click()
    await expect(page).toHaveURL(/\/app\/events\/[^/]+/)
    const favBtn = page.getByRole('button', { name: 'В избранное' })
    if (await favBtn.isVisible().catch(() => false)) {
      const favResp = page.waitForResponse(
        (r) =>
          r.url().includes('/api/activities') &&
          r.request().method() === 'POST' &&
          (r.request().postData() ?? '').includes('EVENT_FAVORITED'),
        { timeout: 30_000 },
      )
      const statsResp = page.waitForResponse(
        (r) => r.url().includes('/api/visitor/stats') && r.request().method() === 'GET' && r.ok(),
        { timeout: 30_000 },
      )
      await favBtn.click()
      await favResp
      await statsResp
      await expect(page.getByRole('button', { name: 'Убрать из избранного' })).toBeVisible({
        timeout: 20_000,
      })
    }
    const statsOnHome = page.waitForResponse(
      (r) => r.url().includes('/api/visitor/stats') && r.request().method() === 'GET' && r.ok(),
      { timeout: 45_000 },
    )
    await page.goto('/app')
    await page.getByText('Профиль активен', { exact: true }).waitFor({ state: 'attached' })
    await statsOnHome
    // Prefer fav-* layer; fall back to composition signature change after save+stats.
    const favLayer = page.locator('svg.portrait-svg [id^="fav-"]').first()
    const favVisible = await favLayer.isVisible({ timeout: 12_000 }).catch(() => false)
    if (!favVisible) {
      await waitForPortraitRevision(page, routeRevision).catch(() => undefined)
    } else {
      await waitForPortraitRevision(page, routeRevision).catch(() => undefined)
    }
    const fav = await savePortraitSnapshot(page, 'portrait-evolution', '04-favorite')
    const favDelta = svgChangedBeyondCounters(route.svg, fav.svg, route.signature, fav.signature)
    log.push({ step: 'favorite', favLayerVisible: favVisible, ...favDelta })
    expect(
      favDelta.structureChanged || favVisible,
      'FAIL if SVG unchanged after EVENT_FAVORITED (waited save+stats)',
    ).toBeTruthy()

    // Reload stability: same structure after reload
    const beforeReload = await portraitStructureSignature(page)
    await page.reload()
    // Prefer visible status text — SVG <title> matches getByText but stays hidden
    await page.getByText('Профиль активен', { exact: true }).waitFor({ state: 'attached', timeout: 45_000 })
    await page.waitForTimeout(800)
    const afterReload = await serializePortraitSvg(page)
    const afterReloadSig = await portraitStructureSignature(page)
    const reloadStable = beforeReload === afterReloadSig
    log.push({ step: 'reload', reloadStable, note: reloadStable ? 'stable' : 'changed after reload' })
    expect(reloadStable, 'Portrait should be reload-stable for same stats').toBeTruthy()

    await savePortraitSnapshot(page, 'portrait-evolution', '05-after-reload')
    await writeJsonArtifact('portrait-evolution-log.json', {
      steps: log,
      observability: summarizeObservability(obs),
      afterReloadLen: afterReload.length,
    })

    const summaryPath = path.resolve(
      process.cwd(),
      'qa-results/screenshots/portrait-evolution/SUMMARY.md',
    )
    fs.writeFileSync(
      summaryPath,
      log.map((row) => `- ${JSON.stringify(row)}`).join('\n'),
      'utf8',
    )
  })
})
