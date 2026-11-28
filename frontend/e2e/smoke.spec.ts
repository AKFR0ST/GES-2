import { test, expect } from '@playwright/test'
import { attachObservability, summarizeObservability, writeJsonArtifact } from './helpers/observability'

/** Runs on every project (desktop + mobile + webkit) for basic live reachability. */
test.describe('Live smoke (all projects)', () => {
  test('app, canvas, dashboard respond over TLS', async ({ page }, testInfo) => {
    const obs = attachObservability(page)

    await page.goto('/app')
    await expect(page.getByText('GES-2').first()).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Каждый визит оставляет след' })).toBeVisible()

    await page.goto('/canvas')
    await expect(page.getByRole('heading', { name: /Живой холст/i })).toBeVisible()

    await page.goto('/dashboard')
    await expect(page.getByRole('button', { name: 'Войти' })).toBeVisible()

    await writeJsonArtifact(`smoke-${testInfo.project.name}.json`, {
      project: testInfo.project.name,
      viewport: testInfo.project.use?.viewport ?? null,
      obs: summarizeObservability(obs),
    })
  })
})
