import { test, expect } from '@playwright/test'
import { activatePortraitIfNeeded } from './helpers/portrait'

/**
 * Stage 12 — unified «Отметить посещение» uses demo-check-in when capability is on.
 * No browser geolocation permission.
 */
test.describe('Demo check-in (no GPS permission)', () => {
  test('mark visit without geolocation permission', async ({ browser }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop-chromium', 'Primary desktop audit')

    const ctx = await browser.newContext({
      permissions: [],
    })
    const page = await ctx.newPage()

    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'geolocation', {
        configurable: true,
        value: {
          getCurrentPosition: () => {
            throw new Error('geolocation must not be called on demo check-in path')
          },
          watchPosition: () => 0,
          clearWatch: () => undefined,
        },
      })
    })

    const caps = await page.request.get('/api/capabilities')
    expect(caps.ok()).toBeTruthy()
    const body = (await caps.json()) as { demoCheckInEnabled?: boolean }
    test.skip(
      !body.demoCheckInEnabled,
      'Demo check-in capability off (need demo profile + GES2_DEMO_CHECKIN_ENABLED=true)',
    )

    await page.goto('/app')
    await expect(page.getByTestId('demo-mode-banner')).toHaveText('Демонстрационный режим')
    await activatePortraitIfNeeded(page)

    await expect(page.getByRole('button', { name: 'Симулировать посещение ГЭС-2' })).toHaveCount(0)
    await expect(page.getByTestId('mark-visit-cta')).toBeVisible()
    await expect(page.getByTestId('demo-checkin-note')).toBeVisible()

    const purposeArt = page.getByRole('group', { name: 'Цель визита' }).getByRole('button', {
      name: 'Искусство',
    })
    if (await purposeArt.first().isVisible().catch(() => false)) {
      await purposeArt.first().click()
    } else {
      await page.getByRole('button', { name: 'Искусство' }).first().click()
    }
    await page.waitForTimeout(400)

    await page.getByTestId('mark-visit-cta').click()

    const confirm = page.getByRole('button', { name: 'Подтвердить отметку' })
    if (await confirm.isVisible({ timeout: 3000 }).catch(() => false)) {
      if (await confirm.isDisabled()) {
        const skip = page.getByRole('button', { name: 'Не хочу указывать' })
        if (await skip.first().isVisible().catch(() => false)) await skip.first().click()
        else
          await page
            .getByRole('group', { name: 'Цель визита' })
            .getByRole('button', { name: 'Искусство' })
            .first()
            .click()
      }
      await expect(confirm).toBeEnabled({ timeout: 10_000 })
      await confirm.click()
    }

    await expect(page.getByTestId('visit-status')).toContainText(/Посещение отмечено/i, {
      timeout: 15_000,
    })

    // Repeat same day — still one visit (status stays, no crash)
    await page.getByTestId('mark-visit-cta').click()
    const confirm2 = page.getByRole('button', { name: 'Подтвердить отметку' })
    if (await confirm2.isVisible({ timeout: 2000 }).catch(() => false)) {
      await page.getByRole('button', { name: 'Не хочу указывать' }).first().click()
      await confirm2.click()
    }
    await expect(page.getByTestId('visit-status')).toContainText(/Посещение отмечено/i)

    await ctx.close()
  })
})
