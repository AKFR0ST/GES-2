import { test, expect } from '@playwright/test'
import { activatePortraitIfNeeded } from './helpers/portrait'

/**
 * Stage 11.1 — jury demo check-in without granting browser geolocation.
 * Skips when server capability is off (flag / non-demo profile).
 */
test.describe('Demo check-in (no GPS permission)', () => {
  test('simulate visit without geolocation permission', async ({ browser }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop-chromium', 'Primary desktop audit')

    const ctx = await browser.newContext({
      // Explicitly no geolocation permission — demo path must not need it.
      permissions: [],
    })
    const page = await ctx.newPage()

    // Block any accidental geolocation usage on this flow.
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
    await activatePortraitIfNeeded(page)

    await expect(page.getByRole('button', { name: 'Симулировать посещение ГЭС-2' })).toBeVisible()
    await expect(
      page.getByText(/симуляц|не реальное присутствие|демо|вне ГЭС-2|без геолокации/i).first(),
    ).toBeVisible()

    // Pre-select purpose on the visit flow so confirm is enabled.
    const purposeArt = page.getByRole('group', { name: 'Цель визита' }).getByRole('button', {
      name: 'Искусство',
    })
    if (await purposeArt.isVisible().catch(() => false)) {
      await purposeArt.click()
    } else {
      await page.getByRole('button', { name: 'Искусство' }).first().click()
    }
    await page.waitForTimeout(400)

    await page.getByRole('button', { name: 'Симулировать посещение ГЭС-2' }).click()

    const confirm = page.getByRole('button', {
      name: /Подтвердить демо-симуляцию|Подтвердить отметку/,
    })
    if (await confirm.isVisible({ timeout: 3000 }).catch(() => false)) {
      if (await confirm.isDisabled()) {
        const skip = page.getByRole('button', { name: 'Не хочу указывать' })
        if (await skip.isVisible().catch(() => false)) await skip.click()
        else await page.getByRole('group', { name: 'Цель визита' }).getByRole('button', { name: 'Искусство' }).click()
      }
      await expect(confirm).toBeEnabled({ timeout: 10_000 })
      await confirm.click()
    }

    await expect(page.getByText(/демо-симуляц|не реальное присутствие|DEMO_SIMULATED/i).first()).toBeVisible({
      timeout: 15_000,
    })
    await expect(page.getByText(/Наблюдаемых визитов в профиле:\s*[1-9]/i)).toBeVisible({
      timeout: 10_000,
    })

    // Real geo button still present; we never granted GPS.
    await expect(page.getByRole('button', { name: 'Я в ГЭС-2' })).toBeVisible()

    await ctx.close()
  })
})
