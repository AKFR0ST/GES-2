import { test, expect } from '@playwright/test'
import fs from 'node:fs'
import path from 'node:path'
import { attachObservability, summarizeObservability, writeJsonArtifact } from './helpers/observability'
import { activatePortraitIfNeeded } from './helpers/portrait'

async function buildInterestTrail(
  page: import('@playwright/test').Page,
  purposeLabel: string,
  preferOddLinks: boolean,
) {
  await activatePortraitIfNeeded(page)
  await page.getByRole('button', { name: purposeLabel }).first().click()
  await page.waitForTimeout(600)
  await page.goto('/app/events')
  const links = page.locator('a[href^="/app/events/"]')
  const total = await links.count()
  const indexes: number[] = []
  for (let i = 0; i < total; i++) {
    if (preferOddLinks ? i % 2 === 1 : i % 2 === 0) indexes.push(i)
  }
  const pick = indexes.slice(0, 3)
  for (const i of pick) {
    await page.goto('/app/events')
    const href = await links.nth(i).getAttribute('href')
    if (!href) continue
    await page.goto(href)
    await page.waitForTimeout(500)
    const fav = page.getByRole('button', { name: 'В избранное' })
    if (await fav.isVisible().catch(() => false)) {
      await fav.click()
      await page.waitForTimeout(400)
    }
  }
  await page.goto('/app')
  await expect(page.getByRole('heading', { name: 'Для вас' })).toBeVisible()
  await page.waitForTimeout(1500)
}

test.describe('Two-profile visitor recommendations', () => {
  test('two activated profiles with different interests differ honestly', async ({
    browser,
  }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop-chromium', 'Primary desktop audit')

    const artCtx = await browser.newContext()
    const leisureCtx = await browser.newContext()
    const art = await artCtx.newPage()
    const leisure = await leisureCtx.newPage()
    const obsA = attachObservability(art)
    const obsB = attachObservability(leisure)

    await art.goto('/app')
    await buildInterestTrail(art, 'Искусство', false)
    await leisure.goto('/app')
    await buildInterestTrail(leisure, 'Досуг', true)

    const artNote = await art
      .locator('section[aria-labelledby="foryou-heading"] p.muted')
      .first()
      .innerText()
    const leisureNote = await leisure
      .locator('section[aria-labelledby="foryou-heading"] p.muted')
      .first()
      .innerText()
    const artItems = await art.locator('section[aria-labelledby="foryou-heading"] li').count()
    const leisureItems = await leisure.locator('section[aria-labelledby="foryou-heading"] li').count()
    const artTitles = await art.locator('section[aria-labelledby="foryou-heading"] li a').allInnerTexts()
    const leisureTitles = await leisure
      .locator('section[aria-labelledby="foryou-heading"] li a')
      .allInnerTexts()
    const artReasons = await art
      .locator('section[aria-labelledby="foryou-heading"] .rec-reason')
      .allInnerTexts()
    const leisureReasons = await leisure
      .locator('section[aria-labelledby="foryou-heading"] .rec-reason')
      .allInnerTexts()

    const shotDir = path.resolve(process.cwd(), 'qa-results/screenshots/recommendations')
    fs.mkdirSync(shotDir, { recursive: true })
    await art.screenshot({ path: path.join(shotDir, 'profile-art-foryou.png'), fullPage: true })
    await leisure.screenshot({
      path: path.join(shotDir, 'profile-leisure-foryou.png'),
      fullPage: true,
    })

    const titleSetsDiffer =
      artTitles.join('|') !== leisureTitles.join('|') ||
      artReasons.join('|') !== leisureReasons.join('|')

    await writeJsonArtifact('recommendations-two-profiles.json', {
      profileArt: {
        purpose: 'ART',
        note: artNote,
        itemCount: artItems,
        titles: artTitles,
        reasons: artReasons,
        obs: summarizeObservability(obsA),
      },
      profileLeisure: {
        purpose: 'LEISURE',
        note: leisureNote,
        itemCount: leisureItems,
        titles: leisureTitles,
        reasons: leisureReasons,
        obs: summarizeObservability(obsB),
      },
      bothActivated: true,
      titleSetsDiffer,
      notes:
        'Two independent activated profiles with different interests — not guest vs activated.',
    })

    expect(artItems, 'ART profile should show ≤3 recs').toBeLessThanOrEqual(3)
    expect(leisureItems, 'LEISURE profile should show ≤3 recs').toBeLessThanOrEqual(3)
    expect(artItems + leisureItems, 'At least one profile should have rec cards').toBeGreaterThan(0)
    // Soft differentiation: notes/titles/reasons should not be byte-identical when both have items
    if (artItems > 0 && leisureItems > 0) {
      expect(
        titleSetsDiffer || artNote !== leisureNote,
        'Different interest trails should produce different rec sets or notes',
      ).toBeTruthy()
    }

    await artCtx.close()
    await leisureCtx.close()
  })

  test('guest Для вас shows general lineup or empty-catalog copy', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop-chromium', 'Primary desktop audit')
    await page.goto('/app')
    await expect(page.getByRole('heading', { name: 'Для вас' })).toBeVisible()
    await page.waitForTimeout(1200)
    const section = page.locator('section[aria-labelledby="foryou-heading"]')
    const items = await section.locator('li').count()
    const emptyCopy = await section.getByText(/нет событий в афише|каталог/i).isVisible().catch(() => false)
    const note = await section.locator('p.muted').first().innerText()
    expect(items > 0 || emptyCopy, 'Guest recs: cards or clear empty-catalog message').toBeTruthy()
    expect(note.length).toBeGreaterThan(0)
  })
})
