import { test, expect } from '@playwright/test'
import fs from 'node:fs'
import path from 'node:path'
import { attachObservability, summarizeObservability, writeJsonArtifact } from './helpers/observability'
import { activatePortraitIfNeeded } from './helpers/portrait'

test.describe('Two-profile visitor recommendations', () => {
  test('guest vs activated profile produce honest Для вас blocks', async ({ browser }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop-chromium', 'Primary desktop audit')

    const guestCtx = await browser.newContext()
    const profileCtx = await browser.newContext()
    const guest = await guestCtx.newPage()
    const profile = await profileCtx.newPage()
    const obsG = attachObservability(guest)
    const obsP = attachObservability(profile)

    await guest.goto('/app')
    await expect(guest.getByRole('heading', { name: 'Для вас' })).toBeVisible()
    const guestNote = await guest.locator('#foryou-heading + p, section[aria-labelledby="foryou-heading"] p.muted').first().innerText()
    const guestItems = await guest.locator('section[aria-labelledby="foryou-heading"] li').count()

    await profile.goto('/app')
    await activatePortraitIfNeeded(profile)
    // Build a distinct interest trail
    await profile.getByRole('button', { name: 'Искусство' }).first().click()
    await profile.waitForTimeout(500)
    await profile.goto('/app/events')
    const links = profile.locator('a[href*="/app/events/"]')
    const n = Math.min(3, await links.count())
    for (let i = 0; i < n; i++) {
      await profile.goto('/app/events')
      await links.nth(i).click()
      await profile.waitForTimeout(600)
      const fav = profile.getByRole('button', { name: 'В избранное' })
      if (await fav.isVisible().catch(() => false)) {
        await fav.click()
        await profile.waitForTimeout(400)
      }
    }
    await profile.goto('/app')
    await expect(profile.getByRole('heading', { name: 'Для вас' })).toBeVisible()
    await profile.waitForTimeout(1500)
    const profileNote = await profile
      .locator('section[aria-labelledby="foryou-heading"] p.muted')
      .first()
      .innerText()
    const profileItems = await profile.locator('section[aria-labelledby="foryou-heading"] li').count()
    const profileReasons = await profile
      .locator('section[aria-labelledby="foryou-heading"] li p.muted')
      .allInnerTexts()

    const shotDir = path.resolve(process.cwd(), 'qa-results/screenshots/recommendations')
    fs.mkdirSync(shotDir, { recursive: true })
    await guest.screenshot({ path: path.join(shotDir, 'guest-foryou.png'), fullPage: true })
    await profile.screenshot({ path: path.join(shotDir, 'profile-foryou.png'), fullPage: true })

    await writeJsonArtifact('recommendations-two-profiles.json', {
      guest: { note: guestNote, itemCount: guestItems, obs: summarizeObservability(obsG) },
      profile: {
        note: profileNote,
        itemCount: profileItems,
        reasons: profileReasons,
        obs: summarizeObservability(obsP),
      },
      notesDiffer: guestNote !== profileNote,
      // Sparse/general is honest — not a defect
      honestyNote:
        'Guest/sparse may show GENERAL lineup with Russian reasons; personalized only with PERSONALIZATION + trail.',
    })

    // Both UIs should render without crash; ≤3 items typically
    expect(guestItems).toBeLessThanOrEqual(5)
    expect(profileItems).toBeLessThanOrEqual(5)

    await guestCtx.close()
    await profileCtx.close()
  })
})
