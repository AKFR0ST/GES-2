import { test, expect } from '@playwright/test'
import { activatePortraitIfNeeded, goToPortraitTab } from './helpers/portrait'

test.describe('Stage 13.2 visitor profile', () => {
  test('3-tab nav, profile empty canvas, link form, soft prompt after favorite', async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop-chromium', 'Primary desktop audit')

    await page.goto('/app')
    const nav = page.getByRole('navigation', { name: 'Разделы приложения' })
    await expect(nav.getByRole('link', { name: 'Карта', exact: true })).toBeVisible()
    await expect(nav.getByRole('link', { name: 'Афиша', exact: true })).toBeVisible()
    await expect(nav.getByRole('link', { name: 'Профиль', exact: true })).toBeVisible()

    await expect(page.getByTestId('home-collective-portrait')).toBeVisible()
    await expect(page.getByTestId('create-personal-portrait')).toBeVisible()

    await page.goto('/app/portrait')
    await expect(page).toHaveURL(/\/app\/profile/)

    await page.goto('/app/favorites')
    await expect(page).toHaveURL(/\/app\/profile/)

    await goToPortraitTab(page)
    await expect(page.getByTestId('empty-canvas-hint')).toBeVisible()

    await page.goto('/app')
    await activatePortraitIfNeeded(page)

    await goToPortraitTab(page)
    await expect(page.getByTestId('save-profile-cta')).toBeVisible()
    await page.getByTestId('open-link-profile').click()
    await expect(page.getByTestId('link-profile-modal')).toBeVisible()
    await page.getByTestId('familiarity-FIRST_TIME').click()
    await page.getByTestId('link-profile-email').fill('visitor@example.invalid')
    await page.getByTestId('link-profile-consent').check()
    await page.getByTestId('link-profile-submit').click()
    await expect(page.getByTestId('link-profile-modal')).toHaveCount(0)
    await expect(page.getByTestId('profile-favorites-summary')).toBeVisible()

    // Soft prompt path: new browser context → TEMPORARY favorite
    const context2 = await page.context().browser()?.newContext()
    if (!context2) return
    const page2 = await context2.newPage()
    await page2.goto('/app')
    await activatePortraitIfNeeded(page2)
    await page2.getByRole('link', { name: 'Афиша', exact: true }).click()
    const heart = page2.locator('.btn-heart').first()
    if (await heart.count()) {
      await heart.click()
      await expect(page2.getByTestId('soft-link-prompt')).toBeVisible({ timeout: 15_000 })
    }
    await context2.close()
  })
})
