import { test, expect } from '@playwright/test'
import fs from 'node:fs'
import path from 'node:path'
import { attachObservability, summarizeObservability, writeJsonArtifact } from './helpers/observability'
import {
  activatePortraitIfNeeded,
  goToPortraitTab,
  portraitStructureSignature,
  savePortraitSnapshot,
  serializePortraitSvg,
  svgChangedBeyondCounters,
  waitForPortraitRevision,
} from './helpers/portrait'

test.describe('Portrait SVG evolution', () => {
  test('empty canvas then actions change SVG; revoke clears client cache', async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop-chromium', 'Primary desktop audit')
    const obs = attachObservability(page)
    const log: Array<Record<string, unknown>> = []

    await page.goto('/app')
    await page.getByTestId('enable-personalization').or(page.getByTestId('mark-visit-cta')).first().waitFor({
      timeout: 45_000,
    })

    await goToPortraitTab(page)
    const guest = await savePortraitSnapshot(page, 'portrait-evolution', '00-guest')
    log.push({ step: 'guest-empty', elementHint: guest.signature.slice(0, 80) })
    // Empty canvas: no artistic element ids
    expect(guest.signature.includes('rect#') || guest.signature.includes('line#') || guest.signature.includes('circle#') || guest.signature.includes('path#')).toBeFalsy()

    await page.goto('/app')
    await activatePortraitIfNeeded(page)
    await goToPortraitTab(page)
    await page.waitForTimeout(800)
    const activated = await savePortraitSnapshot(page, 'portrait-evolution', '01-activated')
    log.push({
      step: 'activated-still-empty',
      ...svgChangedBeyondCounters(guest.svg, activated.svg, guest.signature, activated.signature),
    })
    // Enabling personalization alone must not invent shapes.
    expect(activated.signature).toEqual(guest.signature)

    await page.goto('/app')
    const purposeResp = page.waitForResponse(
      (r) => r.url().includes('/api/activities') && r.request().method() === 'POST',
      { timeout: 30_000 },
    )
    await page.getByRole('button', { name: 'Искусство' }).first().click()
    await purposeResp
    await goToPortraitTab(page)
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

    // Favorite via event detail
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

    await goToPortraitTab(page)
    await waitForPortraitRevision(page, purposeRevision).catch(() => undefined)
    const fav = await savePortraitSnapshot(page, 'portrait-evolution', '04-favorite')
    const favDelta = svgChangedBeyondCounters(
      purpose.svg,
      fav.svg,
      purpose.signature,
      fav.signature,
    )
    log.push({ step: 'favorite', ...favDelta })
    expect(
      favDelta.structureChanged,
      'FAIL if SVG unchanged after EVENT_FAVORITED',
    ).toBeTruthy()

    // Reload stability
    const beforeReload = await portraitStructureSignature(page)
    await page.reload()
    await page.getByRole('heading', { name: 'Мой портрет' }).waitFor({ state: 'visible', timeout: 45_000 })
    await page.waitForTimeout(800)
    const afterReload = await serializePortraitSvg(page)
    const afterReloadSig = await portraitStructureSignature(page)
    const reloadStable = beforeReload === afterReloadSig
    log.push({ step: 'reload', reloadStable })
    expect(reloadStable, 'Portrait should be reload-stable for same stats').toBeTruthy()

    // Revoke personalization — must not keep cached artwork
    await page.getByTestId('revoke-personalization').click()
    await page.waitForTimeout(1200)
    const afterRevoke = await savePortraitSnapshot(page, 'portrait-evolution', '06-revoked')
    log.push({
      step: 'revoked',
      emptyAgain:
        !afterRevoke.signature.includes('rect#') &&
        !afterRevoke.signature.includes('line#') &&
        !afterRevoke.signature.includes('path#'),
    })
    expect(afterRevoke.signature).not.toEqual(beforeReload)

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
