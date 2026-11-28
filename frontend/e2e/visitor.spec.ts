import { test, expect } from '@playwright/test'
import fs from 'node:fs'
import path from 'node:path'
import { attachObservability, summarizeObservability, writeJsonArtifact } from './helpers/observability'
import { activatePortraitIfNeeded } from './helpers/portrait'

test.describe('Visitor flows (/app)', () => {
  test('guest can browse catalog without profile', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop-chromium', 'Primary desktop audit')
    const obs = attachObservability(page)
    await page.goto('/app')
    await expect(page.getByRole('heading', { name: 'Каждый визит оставляет след' })).toBeVisible()
    await expect(page.getByTestId('hero-primary-cta')).toHaveText('Создать мой портрет')
    await expect(page.getByRole('heading', { name: 'Сегодня в ГЭС-2' })).toBeVisible()
    await expect(page.getByRole('link', { name: 'Вся афиша' })).toBeVisible()
    await expect(page.getByRole('navigation', { name: 'Разделы приложения' })).toBeVisible()
    await expect(page.getByRole('link', { name: 'Dashboard' })).toHaveCount(0)
    await expect(page.getByRole('link', { name: 'Дашборд' })).toHaveCount(0)

    await page.getByRole('link', { name: 'Вся афиша' }).click()
    await expect(page).toHaveURL(/\/app\/events/)
    await expect(page.getByRole('heading', { name: /Афиша|События/i }).first()).toBeVisible()

    const shot = path.resolve(process.cwd(), 'qa-results/screenshots/visitor', 'guest-catalog.png')
    fs.mkdirSync(path.dirname(shot), { recursive: true })
    await page.screenshot({ path: shot, fullPage: true })
    await writeJsonArtifact('observability/visitor-guest.json', {
      ...summarizeObservability(obs),
      project: testInfo.project.name,
    })
  })

  test('create portrait grants PERSONALIZATION and restores on reload', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop-chromium', 'Primary desktop audit')
    const obs = attachObservability(page)
    await page.goto('/app')
    await activatePortraitIfNeeded(page)
    await expect(page.getByText('Профиль активен', { exact: true })).toBeAttached()
    await expect(page.getByRole('link', { name: /Мой портрет|Продолжить портрет/ })).toBeVisible()

    await page.reload()
    await expect(page.getByText('Профиль активен', { exact: true })).toBeAttached({
      timeout: 30_000,
    })

    const shot = path.resolve(process.cwd(), 'qa-results/screenshots/visitor', 'activated-reload.png')
    fs.mkdirSync(path.dirname(shot), { recursive: true })
    await page.screenshot({ path: shot, fullPage: true })
    await writeJsonArtifact('observability/visitor-activate.json', summarizeObservability(obs))
  })

  test('purpose, route, favorite, and check-in voluntary path', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop-chromium', 'Primary desktop audit')
    const obs = attachObservability(page)
    await page.goto('/app')
    await activatePortraitIfNeeded(page)

    await page.getByRole('button', { name: 'Искусство' }).first().click()
    await expect(page.getByText(/Сценарий визита|Искусство/i).first()).toBeVisible({ timeout: 20_000 })

    const routeBtn = page.getByRole('button', { name: 'Выбрать маршрут' }).first()
    await routeBtn.click()
    await expect(page.getByText(/Выбран демо-маршрут/i)).toBeVisible({ timeout: 20_000 })

    // Open a single event detail (avoid listing page with many favorite buttons)
    const eventLink = page.locator('section[aria-labelledby="today-heading"] a').first()
    if (await eventLink.count()) {
      await eventLink.click()
    } else {
      await page.goto('/app/events')
      await page.locator('a[href*="/app/events/"]').first().click()
    }
    await expect(page).toHaveURL(/\/app\/events\/[^/]+/)
    const fav = page.getByRole('button', { name: 'В избранное' })
    const unfav = page.getByRole('button', { name: 'Убрать из избранного' })
    await expect(fav.or(unfav)).toBeVisible({ timeout: 15_000 })
    if (await fav.isVisible()) {
      const favResp = page.waitForResponse(
        (r) => r.url().includes('/api/activities') && r.request().method() === 'POST',
        { timeout: 30_000 },
      )
      await fav.click()
      const res = await favResp
      expect(res.ok(), `favorite activity HTTP ${res.status()}`).toBeTruthy()
      await expect(unfav).toBeVisible({ timeout: 20_000 })
    }

    await page.goto('/app')
    await page.getByRole('button', { name: 'Я в ГЭС-2' }).click()
    // Consent or voluntary offer
    const allowGeo = page.getByRole('button', { name: 'Разрешить разовую геолокацию' })
    const noGeo = page.getByRole('button', { name: 'Без геолокации' })
    if (await allowGeo.isVisible().catch(() => false)) {
      await noGeo.click()
    }
    const voluntary = page.getByRole('button', { name: 'Отметить посещение' })
    if (await voluntary.isVisible().catch(() => false)) {
      await voluntary.click()
    }
    // May need purpose confirm
    const confirm = page.getByRole('button', { name: 'Подтвердить отметку' })
    if (await confirm.isVisible().catch(() => false)) {
      await page.getByRole('button', { name: 'Искусство' }).first().click()
      await confirm.click()
    }

    await expect(page.getByText(/наблюдаемых визитов/i).first()).toBeVisible({ timeout: 30_000 })

    const shot = path.resolve(process.cwd(), 'qa-results/screenshots/visitor', 'actions-checkin.png')
    fs.mkdirSync(path.dirname(shot), { recursive: true })
    await page.screenshot({ path: shot, fullPage: true })
    await writeJsonArtifact('observability/visitor-actions.json', summarizeObservability(obs))
  })
})
