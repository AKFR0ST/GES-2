import { test, expect } from '@playwright/test'
import fs from 'node:fs'
import path from 'node:path'
import { attachObservability, summarizeObservability, writeJsonArtifact } from './helpers/observability'
import { activatePortraitIfNeeded, goToPortraitTab } from './helpers/portrait'

/**
 * Stage 13.3 — negative / edge cases for defense QA.
 * Runs on desktop-chromium (+ mobile-390 for layout) against local or live baseURL.
 */

async function openLinkModal(page: import('@playwright/test').Page) {
  await goToPortraitTab(page)
  const open = page.getByTestId('open-link-profile')
  if (!(await open.isVisible().catch(() => false))) {
    // Already linked — clear contact to return to TEMPORARY when possible
    const del = page.getByTestId('delete-contact')
    if (await del.isVisible().catch(() => false)) {
      await del.click()
      await page.waitForTimeout(800)
      await expect(page.getByTestId('open-link-profile')).toBeVisible({ timeout: 15_000 })
    }
  }
  await page.getByTestId('open-link-profile').click()
  await expect(page.getByTestId('link-profile-modal')).toBeVisible()
}

test.describe('Defense edge cases (Stage 13.3)', () => {
  test('decline save profile (Позже)', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop-chromium', 'Primary desktop audit')
    await page.goto('/app')
    await activatePortraitIfNeeded(page)
    await openLinkModal(page)
    await page.getByTestId('link-profile-later').click()
    await expect(page.getByTestId('link-profile-modal')).toHaveCount(0)
    const me = await page.request.get('/api/visitor')
    const body = (await me.json()) as { status?: string }
    expect(body.status).toBe('TEMPORARY')
  })

  test('invalid email blocked in link modal', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop-chromium', 'Primary desktop audit')
    await page.goto('/app')
    await activatePortraitIfNeeded(page)
    await openLinkModal(page)
    await page.getByTestId('familiarity-RETURNING').click()
    await page.getByTestId('link-profile-email').fill('not-an-email')
    await page.getByTestId('link-profile-consent').check()
    await page.getByTestId('link-profile-submit').click()
    await expect(page.getByRole('alert')).toContainText(/корректн|email/i)
    await expect(page.getByTestId('link-profile-modal')).toBeVisible()
  })

  test('decline personal-data consent blocks submit', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop-chromium', 'Primary desktop audit')
    await page.goto('/app')
    await activatePortraitIfNeeded(page)
    await openLinkModal(page)
    await page.getByTestId('familiarity-FIRST_TIME').click()
    await page.getByTestId('link-profile-email').fill('no-consent@example.invalid')
    // leave consent unchecked
    await page.getByTestId('link-profile-submit').click()
    await expect(page.getByRole('alert')).toContainText(/согласи/i)
    await expect(page.getByTestId('link-profile-modal')).toBeVisible()
  })

  test('geolocation refusal / demo path without GPS', async ({ browser }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop-chromium', 'Primary desktop audit')
    const ctx = await browser.newContext({ permissions: [] })
    const page = await ctx.newPage()
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'geolocation', {
        configurable: true,
        value: {
          getCurrentPosition: (_s: unknown, err?: (e: GeolocationPositionError) => void) => {
            err?.({
              code: 1,
              PERMISSION_DENIED: 1,
              POSITION_UNAVAILABLE: 2,
              TIMEOUT: 3,
              message: 'User denied Geolocation',
            } as GeolocationPositionError)
          },
          watchPosition: () => 0,
          clearWatch: () => undefined,
        },
      })
    })
    await page.goto('/app')
    await activatePortraitIfNeeded(page)
    const caps = await page.request.get('/api/capabilities')
    const body = (await caps.json()) as { demoCheckInEnabled?: boolean }
    await page.getByTestId('mark-visit-cta').click()
    if (body.demoCheckInEnabled) {
      const confirm = page.getByRole('button', { name: 'Подтвердить отметку' })
      if (await confirm.isVisible({ timeout: 3000 }).catch(() => false)) {
        await page.getByRole('button', { name: 'Не хочу указывать' }).first().click()
        await confirm.click()
      }
      await expect(page.getByTestId('visit-status')).toContainText(/Посещение отмечено/i, {
        timeout: 15_000,
      })
    } else {
      const voluntary = page.getByTestId('voluntary-checkin').or(page.getByTestId('voluntary-checkin-alternate'))
      await expect(voluntary.first()).toBeVisible({ timeout: 10_000 })
    }
    await ctx.close()
  })

  test('repeat profile save and history isolation by cookie', async ({ browser }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop-chromium', 'Primary desktop audit')
    const shotRoot = path.resolve(process.cwd(), 'qa-results/screenshots/defense-edges')
    fs.mkdirSync(shotRoot, { recursive: true })

    const ctxA = await browser.newContext()
    const pageA = await ctxA.newPage()
    await pageA.goto('/app')
    await activatePortraitIfNeeded(pageA)
    await goToPortraitTab(pageA)
    await pageA.getByTestId('open-link-profile').click()
    await pageA.getByTestId('familiarity-FIRST_TIME').click()
    await pageA.getByTestId('link-profile-email').fill('owner-a@example.invalid')
    await pageA.getByTestId('link-profile-consent').check()
    await pageA.getByTestId('link-profile-submit').click()
    await expect(pageA.getByTestId('link-profile-modal')).toHaveCount(0)
    const a = (await (await pageA.request.get('/api/visitor')).json()) as {
      id?: string
      email?: string
    }

    // Repeat save attempt: open settings / delete+relink or soft re-open — email stays same UUID
    await pageA.reload()
    await goToPortraitTab(pageA)
    await expect(pageA.getByTestId('existing-contact-settings')).toBeVisible()
    const a2 = (await (await pageA.request.get('/api/visitor')).json()) as { id?: string }
    expect(a2.id).toBe(a.id)

    // Context B: cannot pull A's history via email alone (no email lookup API)
    const ctxB = await browser.newContext()
    const pageB = await ctxB.newPage()
    await pageB.goto('/app')
    await activatePortraitIfNeeded(pageB)
    const b = (await (await pageB.request.get('/api/visitor')).json()) as {
      id?: string
      email?: string | null
    }
    expect(b.id).not.toBe(a.id)
    expect(b.email).toBeFalsy()
    const hist = await pageB.request.get('/api/visitor/history')
    // Guest/TEMPORARY history may 401/403 or empty — must not return A's email-bound data
    if (hist.ok()) {
      const histBody = (await hist.json()) as { visits?: unknown[]; attendedEvents?: unknown[] }
      // New TEMPORARY profile should not suddenly show foreign visits
      expect(Array.isArray(histBody.visits) ? histBody.visits.length : 0).toBe(0)
    } else {
      expect([401, 403, 404]).toContain(hist.status())
    }

    // Attempt link with same email on B — must not steal A's UUID
    await goToPortraitTab(pageB)
    await pageB.getByTestId('open-link-profile').click()
    await pageB.getByTestId('familiarity-RETURNING').click()
    await pageB.getByTestId('link-profile-email').fill('owner-a@example.invalid')
    await pageB.getByTestId('link-profile-consent').check()
    const linkResp = pageB.waitForResponse(
      (r) => r.url().includes('/api/visitor/link-profile') && r.request().method() === 'POST',
      { timeout: 30_000 },
    )
    await pageB.getByTestId('link-profile-submit').click()
    const lr = await linkResp
    const bAfter = (await (await pageB.request.get('/api/visitor')).json()) as { id?: string }
    // Either rejected or linked as separate cookie identity — never becomes A's id
    expect(bAfter.id).not.toBe(a.id)
    await pageB.screenshot({ path: path.join(shotRoot, 'email-isolation.png'), fullPage: true })
    await writeJsonArtifact('defense-email-isolation.json', {
      aId: a.id,
      bId: bAfter.id,
      linkStatus: lr.status(),
      sameUuidStolen: bAfter.id === a.id,
    })

    await ctxA.close()
    await ctxB.close()
  })

  test('official map unavailable → fallback', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop-chromium', 'Primary desktop audit')
    await page.route('https://ges-2.org/**', (route) => route.abort('failed'))
    await page.goto('/app')
    await expect(page.getByTestId('floor-plan')).toBeVisible()
    const linkOnly = page.getByRole('button', { name: 'Только ссылка' })
    if (await linkOnly.isVisible({ timeout: 5000 }).catch(() => false)) {
      await linkOnly.click()
    }
    await expect(page.getByTestId('floor-plan-fallback')).toBeVisible({ timeout: 15_000 })
    await expect(page.getByTestId('floor-plan-open-official')).toBeVisible()
  })

  test('reload preserves session; revoke consents; empty history copy', async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop-chromium', 'Primary desktop audit')
    const obs = attachObservability(page)
    await page.goto('/app')
    await activatePortraitIfNeeded(page)
    const before = (await (await page.request.get('/api/visitor')).json()) as { id?: string }
    await page.reload()
    await expect(page.getByTestId('mark-visit-cta')).toBeVisible({ timeout: 30_000 })
    const after = (await (await page.request.get('/api/visitor')).json()) as { id?: string }
    expect(after.id).toBe(before.id)

    await goToPortraitTab(page)
    // Link then check empty attended/visits messaging when no visits yet
    if (await page.getByTestId('open-link-profile').isVisible().catch(() => false)) {
      await page.getByTestId('open-link-profile').click()
      await page.getByTestId('familiarity-UNKNOWN').click()
      await page.getByTestId('link-profile-email').fill('empty-hist@example.invalid')
      await page.getByTestId('link-profile-consent').check()
      await page.getByTestId('link-profile-submit').click()
      await expect(page.getByTestId('link-profile-modal')).toHaveCount(0)
      await page.getByText('Мои посещения').click()
      await expect(page.getByText(/Пока нет отмеченных посещений/i)).toBeVisible({
        timeout: 10_000,
      })
      await page.getByText('Посещённые мероприятия').click()
      await expect(page.getByText(/Пока нет подтверждённых посещений/i)).toBeVisible()
    }

    await page.getByTestId('revoke-personalization').click()
    await expect(page.getByTestId('enable-personalization').first()).toBeVisible({
      timeout: 15_000,
    })

    // No false purchase / auth copy
    await expect(page.getByText(/покупка подтверждена|билет куплен|вы вошли в аккаунт/i)).toHaveCount(
      0,
    )
    await writeJsonArtifact('defense-reload-revoke.json', summarizeObservability(obs))
  })

  test('repeat demo visit same day stays stable', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop-chromium', 'Primary desktop audit')
    const caps = await page.request.get('/api/capabilities')
    const body = (await caps.json()) as { demoCheckInEnabled?: boolean }
    test.skip(!body.demoCheckInEnabled, 'Demo check-in capability off')

    await page.goto('/app')
    await activatePortraitIfNeeded(page)
    for (let i = 0; i < 2; i++) {
      await page.getByTestId('mark-visit-cta').click()
      const confirm = page.getByRole('button', { name: 'Подтвердить отметку' })
      if (await confirm.isVisible({ timeout: 2500 }).catch(() => false)) {
        await page.getByRole('button', { name: 'Не хочу указывать' }).first().click()
        await confirm.click()
      }
      await expect(page.getByTestId('visit-status')).toContainText(/Посещение отмечено/i, {
        timeout: 15_000,
      })
    }
  })

  test('mobile 390 layout: no horizontal overflow on key screens', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'mobile-390', 'Mobile-only layout check')
    for (const pathName of ['/app', '/app/events', '/app/profile'] as const) {
      await page.goto(pathName)
      await page.waitForTimeout(500)
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth + 2,
      )
      expect(overflow, `overflow at ${pathName}`).toBe(false)
    }
  })
})
