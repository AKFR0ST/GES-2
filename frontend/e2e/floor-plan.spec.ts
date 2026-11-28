import { test, expect } from '@playwright/test'
import fs from 'node:fs'
import path from 'node:path'

const ARTIFACT_DIR =
  process.env.FLOOR_PLAN_SHOT_DIR ??
  '/cursor/stores/bc-d466c53d-63ca-486f-bda0-5f16e61462d5/docs/stage-13-1-floor-plan'

async function saveShot(page: import('@playwright/test').Page, name: string) {
  fs.mkdirSync(ARTIFACT_DIR, { recursive: true })
  await page.screenshot({
    path: path.join(ARTIFACT_DIR, `${name}.png`),
    fullPage: true,
  })
}

test.describe('Stage 13.1 FloorPlan on /app', () => {
  test('loads map section, floors, deep link; geo CTA still present', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop-chromium', 'Primary desktop audit')

    const pageErrors: string[] = []
    page.on('pageerror', (err) => pageErrors.push(String(err)))

    await page.goto('/app')
    await expect(page.getByTestId('mark-visit-cta')).toBeVisible()
    await expect(page.getByTestId('floor-plan')).toBeVisible()
    await expect(page.getByTestId('floor-plan-open-official')).toHaveAttribute(
      'href',
      /ges-2\.org\/floor-plan/,
    )

    await page.getByRole('button', { name: '1 этаж' }).first().click()
    await expect(page.getByTestId('floor-zone-hall')).toBeVisible()
    await page.getByTestId('floor-zone-galleries').click({ trial: true }).catch(() => undefined)
    // galleries may be hidden when filtering to 1 этаж — switch back
    await page.getByRole('button', { name: 'Все зоны' }).click()
    await page.getByTestId('floor-zone-galleries').click()

    const open = page.getByTestId('floor-plan-open-official')
    await expect(open).toHaveAttribute('href', /#galleries/)

    await expect(page.getByTestId('home-collective-portrait')).toBeVisible()
    await expect(page.getByTestId('create-personal-portrait')).toHaveAttribute(
      'href',
      '/app/portrait',
    )

    // iframe or fallback must appear (external site may be slow)
    const frame = page.getByTestId('floor-plan-frame')
    const fallback = page.getByTestId('floor-plan-fallback')
    await expect(frame.or(fallback)).toBeVisible({ timeout: 20_000 })

    await saveShot(page, '01-app-floor-plan-desktop')
    expect(pageErrors, `pageerrors: ${pageErrors.join('; ')}`).toEqual([])
  })

  test('responsive 360 / 390 / 430 without overflow; visit CTA intact', async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop-chromium', 'Width matrix on chromium only')

    for (const width of [360, 390, 430] as const) {
      await page.setViewportSize({ width, height: width === 360 ? 740 : width === 390 ? 844 : 932 })
      await page.goto('/app')
      await expect(page.getByTestId('floor-plan')).toBeVisible()
      await expect(page.getByTestId('mark-visit-cta')).toBeVisible()
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth + 2,
      )
      expect(overflow, `overflow at ${width}`).toBe(false)
      await saveShot(page, `02-app-floor-plan-w${width}`)
    }
  })

  test('external embed failure falls back to deep link', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop-chromium', 'Primary desktop audit')

    await page.route('https://ges-2.org/**', (route) => route.abort('failed'))
    await page.goto('/app')
    await expect(page.getByTestId('floor-plan')).toBeVisible()

    // Force link-only path if iframe stays loading: click «Только ссылка» when present
    const linkOnly = page.getByRole('button', { name: 'Только ссылка' })
    if (await linkOnly.isVisible().catch(() => false)) {
      await linkOnly.click()
    }

    await expect(page.getByTestId('floor-plan-fallback')).toBeVisible({ timeout: 15_000 })
    await expect(page.getByTestId('floor-plan-open-official')).toBeVisible()
    await saveShot(page, '03-app-floor-plan-fallback')
  })

  test('canvas/live still reachable and independent', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop-chromium', 'Primary desktop audit')
    await page.goto('/canvas/live')
    await expect(page.getByTestId('canvas-live')).toBeVisible({ timeout: 15_000 })
    await expect(page.getByRole('heading', { name: /Живой холст/i })).toBeVisible()
  })
})
