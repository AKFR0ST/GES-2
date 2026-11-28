import { test, expect } from '@playwright/test'
import fs from 'node:fs'
import path from 'node:path'
import { attachObservability, summarizeObservability, writeJsonArtifact } from './helpers/observability'
import { activatePortraitIfNeeded, goToPortraitTab } from './helpers/portrait'

test.describe('Visitor flows (/app)', () => {
  test('guest can browse catalog without profile; home has no portrait/routes/recs/canvas', async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop-chromium', 'Primary desktop audit')
    const obs = attachObservability(page)
    await page.goto('/app')
    await expect(page.getByRole('heading', { name: 'Сегодня в ГЭС-2' })).toBeVisible()
    await expect(page.getByTestId('enable-personalization')).toBeVisible()
    await expect(page.getByRole('link', { name: 'Вся афиша' })).toBeVisible()
    await expect(page.getByRole('navigation', { name: 'Разделы приложения' })).toBeVisible()
    const nav = page.getByRole('navigation', { name: 'Разделы приложения' })
    await expect(nav.getByRole('link', { name: 'Карта', exact: true })).toBeVisible()
    await expect(nav.getByRole('link', { name: 'Афиша', exact: true })).toBeVisible()
    await expect(nav.getByRole('link', { name: 'Профиль', exact: true })).toBeVisible()
    await expect(nav.getByRole('link', { name: 'Портрет', exact: true })).toHaveCount(0)
    await expect(nav.getByRole('link', { name: 'Избранное', exact: true })).toHaveCount(0)
    await expect(page.getByRole('link', { name: 'Dashboard' })).toHaveCount(0)
    await expect(page.getByRole('link', { name: 'Дашборд' })).toHaveCount(0)

    // Stage 12 removals from home
    await expect(page.locator('svg.portrait-svg')).toHaveCount(0)
    await expect(page.getByRole('heading', { name: /Маршруты/i })).toHaveCount(0)
    await expect(page.getByRole('heading', { name: 'Для вас' })).toHaveCount(0)
    await expect(page.getByRole('link', { name: /Общий холст/i })).toHaveCount(0)
    await expect(page.getByText(/Добавлено в избранное|Персонализация включена|Портрет сохранён/i)).toHaveCount(0)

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

  test('enable personalization and restore on reload; revoke lives on portrait settings', async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop-chromium', 'Primary desktop audit')
    const obs = attachObservability(page)
    await page.goto('/app')
    await activatePortraitIfNeeded(page)
    await expect(page.getByTestId('enable-personalization')).toHaveCount(0)

    await page.reload()
    await expect(page.getByTestId('mark-visit-cta')).toBeVisible({ timeout: 30_000 })
    await expect(page.getByTestId('enable-personalization')).toHaveCount(0)

    await goToPortraitTab(page)
    await expect(page.getByTestId('revoke-personalization')).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Не пропустите интересное' })).toHaveCount(0)

    const shot = path.resolve(process.cwd(), 'qa-results/screenshots/visitor', 'activated-reload.png')
    fs.mkdirSync(path.dirname(shot), { recursive: true })
    await page.screenshot({ path: shot, fullPage: true })
    await writeJsonArtifact('observability/visitor-activate.json', summarizeObservability(obs))
  })

  test('purpose, favorite heart, and check-in path', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop-chromium', 'Primary desktop audit')
    const obs = attachObservability(page)
    await page.goto('/app')
    await activatePortraitIfNeeded(page)

    await page.getByRole('button', { name: 'Искусство' }).first().click()
    await page.waitForTimeout(600)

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
      // No global success flash
      await expect(page.getByText('Добавлено в избранное')).toHaveCount(0)
    }

    await page.goto('/app')
    const caps = await page.request.get('/api/capabilities')
    const body = (await caps.json()) as { demoCheckInEnabled?: boolean }
    await page.getByTestId('mark-visit-cta').click()

    if (body.demoCheckInEnabled) {
      const confirm = page.getByRole('button', { name: 'Подтвердить отметку' })
      if (await confirm.isVisible().catch(() => false)) {
        await page.getByRole('button', { name: 'Искусство' }).first().click()
        await confirm.click()
      }
    } else {
      const allowGeo = page.getByRole('button', { name: 'Разрешить и продолжить' })
      const noGeo = page.getByRole('button', { name: 'Без геолокации' })
      if (await allowGeo.isVisible().catch(() => false)) {
        await noGeo.click()
      }
      const voluntary = page.getByTestId('voluntary-checkin')
      if (await voluntary.isVisible().catch(() => false)) {
        await voluntary.click()
      }
      const confirm = page.getByRole('button', { name: 'Подтвердить отметку' })
      if (await confirm.isVisible().catch(() => false)) {
        await page.getByRole('button', { name: 'Искусство' }).first().click()
        await confirm.click()
      }
    }

    await expect(page.getByTestId('visit-status')).toContainText(/Посещение отмечено/i, {
      timeout: 30_000,
    })

    const shot = path.resolve(process.cwd(), 'qa-results/screenshots/visitor', 'actions-checkin.png')
    fs.mkdirSync(path.dirname(shot), { recursive: true })
    await page.screenshot({ path: shot, fullPage: true })
    await writeJsonArtifact('observability/visitor-actions.json', summarizeObservability(obs))
  })
})
