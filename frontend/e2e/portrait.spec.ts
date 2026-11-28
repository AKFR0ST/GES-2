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
} from './helpers/portrait'

test.describe('Portrait SVG evolution', () => {
  test('actions change SVG structure (not counter-only)', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop-chromium', 'Primary desktop audit')
    const obs = attachObservability(page)
    const log: Array<Record<string, unknown>> = []

    await page.goto('/app')
    const guest = await savePortraitSnapshot(page, 'portrait-evolution', '00-guest')
    log.push({ step: 'guest', signature: guest.signature.slice(0, 120) })

    await activatePortraitIfNeeded(page)
    await page.waitForTimeout(800)
    const activated = await savePortraitSnapshot(page, 'portrait-evolution', '01-activated')
    log.push({
      step: 'activated',
      ...svgChangedBeyondCounters(guest.svg, activated.svg, guest.signature, activated.signature),
    })

    await page.getByRole('button', { name: 'Искусство' }).first().click()
    await page.waitForTimeout(1200)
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
      'PURPOSE_SELECTED should change portrait structure (BUG-02)',
    ).toBeTruthy()

    await page.getByRole('button', { name: 'Выбрать маршрут' }).first().click()
    await page.waitForTimeout(1200)
    const route = await savePortraitSnapshot(page, 'portrait-evolution', '03-route')
    const routeDelta = svgChangedBeyondCounters(
      purpose.svg,
      route.svg,
      purpose.signature,
      route.signature,
    )
    log.push({ step: 'route', ...routeDelta })
    expect(routeDelta.structureChanged, 'ROUTE_SELECTED should change portrait structure').toBeTruthy()

    // Favorite via first catalog event
    await page.goto('/app/events')
    await page.locator('a[href*="/app/events/"]').first().click()
    await page.getByRole('button', { name: /В избранное|Убрать из избранного/ }).waitFor()
    if (await page.getByRole('button', { name: 'В избранное' }).isVisible().catch(() => false)) {
      await page.getByRole('button', { name: 'В избранное' }).click()
      await page.waitForTimeout(1000)
    }
    await page.goto('/app')
    await page.waitForTimeout(1000)
    const fav = await savePortraitSnapshot(page, 'portrait-evolution', '04-favorite')
    const favDelta = svgChangedBeyondCounters(route.svg, fav.svg, route.signature, fav.signature)
    log.push({ step: 'favorite', ...favDelta })

    // Reload stability: same structure after reload
    const beforeReload = await portraitStructureSignature(page)
    await page.reload()
    await page.getByText(/Профиль активен|Ваш персональный портрет/i).first().waitFor({
      timeout: 30_000,
    })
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
