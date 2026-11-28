import { test, expect } from '@playwright/test'
import fs from 'node:fs'
import path from 'node:path'
import { e2eAdminPassword, e2eAdminUser } from './helpers/env'
import { attachObservability, summarizeObservability, writeJsonArtifact } from './helpers/observability'

test.describe('Marketer dashboard', () => {
  test('unauthenticated gate does not leak KPIs', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop-chromium', 'Primary desktop audit')
    const obs = attachObservability(page)
    await page.goto('/dashboard')
    await expect(page.getByRole('heading', { name: '/dashboard' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Войти' })).toBeVisible()
    await expect(page.getByText('Сырые входы счётчика')).toHaveCount(0)
    await expect(page.getByRole('heading', { name: 'KPI' })).toHaveCount(0)

    const shot = path.resolve(process.cwd(), 'qa-results/screenshots/dashboard', 'login-gate.png')
    fs.mkdirSync(path.dirname(shot), { recursive: true })
    await page.screenshot({ path: shot, fullPage: true })
    await writeJsonArtifact('dashboard-gate.json', summarizeObservability(obs))
  })

  test('wrong password stays gated', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop-chromium', 'Primary desktop audit')
    await page.goto('/dashboard')
    await page.getByLabel('Пользователь').fill(e2eAdminUser())
    await page.getByLabel('Пароль').fill('definitely-wrong-password-for-e2e')
    await page.getByRole('button', { name: 'Войти' }).click()
    await expect(page.getByRole('heading', { name: 'KPI' })).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Войти' })).toBeVisible()
  })

  test('auth + KPIs for recent period', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop-chromium', 'Primary desktop audit')
    const obs = attachObservability(page)
    await page.goto('/dashboard')
    await page.getByLabel('Пользователь').fill(e2eAdminUser())
    await page.getByLabel('Пароль').fill(e2eAdminPassword())
    await page.getByRole('button', { name: 'Войти' }).click()

    await expect(page.getByRole('heading', { name: 'KPI' })).toBeVisible({ timeout: 45_000 })
    await expect(page.locator('.kpi-label', { hasText: 'Сырые входы счётчика' })).toBeVisible()
    await expect(page.locator('.kpi-label', { hasText: 'Наблюдаемые визиты' })).toBeVisible()
    await expect(page.locator('.kpi-label', { hasText: 'Уник. профили' })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Цели / UNKNOWN' })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Рекомендации (top-3)' })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Качество данных' })).toBeVisible()

    const kpiValues = await page.locator('.kpi-value').allInnerTexts()
    expect(kpiValues.length).toBeGreaterThanOrEqual(6)

    const shot = path.resolve(process.cwd(), 'qa-results/screenshots/dashboard', 'kpis.png')
    fs.mkdirSync(path.dirname(shot), { recursive: true })
    await page.screenshot({ path: shot, fullPage: true })
    await writeJsonArtifact('dashboard-kpis.json', {
      kpiLabels: await page.locator('.kpi-label').allInnerTexts(),
      kpiValues,
      obs: summarizeObservability(obs),
    })
  })

  test('empty period shows 0 / н/д banner from SQL', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop-chromium', 'Primary desktop audit')
    const obs = attachObservability(page)
    await page.goto('/dashboard')
    await page.getByLabel('Пользователь').fill(e2eAdminUser())
    await page.getByLabel('Пароль').fill(e2eAdminPassword())
    await page.getByRole('button', { name: 'Войти' }).click()
    await expect(page.getByRole('heading', { name: 'KPI' })).toBeVisible({ timeout: 45_000 })

    // Far-future empty window unlikely to have data
    await page.locator('.dash-period input[type="date"]').nth(0).fill('2099-01-01')
    await page.locator('.dash-period input[type="date"]').nth(1).fill('2099-01-07')
    await page.getByRole('button', { name: 'Обновить' }).click()
    await expect(page.getByText(/Пустой период/i)).toBeVisible({ timeout: 30_000 })
    await expect(page.getByText('н/д').first()).toBeVisible()

    const shot = path.resolve(process.cwd(), 'qa-results/screenshots/dashboard', 'empty-period.png')
    fs.mkdirSync(path.dirname(shot), { recursive: true })
    await page.screenshot({ path: shot, fullPage: true })
    await writeJsonArtifact('dashboard-empty.json', summarizeObservability(obs))
  })
})
