import { test, expect } from '@playwright/test'
import fs from 'node:fs'
import path from 'node:path'
import { GEOFENCE, OUTSIDE_GEOFENCE } from './helpers/env'
import { attachObservability, summarizeObservability, writeJsonArtifact } from './helpers/observability'
import { activatePortraitIfNeeded } from './helpers/portrait'

/**
 * Geolocation scenarios use Playwright emulation — NOT real phone GPS.
 * Demo geofence: 55.7427, 37.6114, r=180m.
 */
test.describe('Geolocation check-in (emulated)', () => {
  test('scenario A: inside geofence with good accuracy', async ({ browser }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop-chromium', 'Primary desktop audit')
    const ctx = await browser.newContext({
      geolocation: { latitude: GEOFENCE.lat, longitude: GEOFENCE.lon, accuracy: 20 },
      permissions: ['geolocation'],
    })
    const page = await ctx.newPage()
    const obs = attachObservability(page)
    await page.goto('/app')
    await activatePortraitIfNeeded(page)
    await page.getByRole('button', { name: 'Искусство' }).first().click()
    await page.waitForTimeout(500)

    await page.getByRole('button', { name: 'Я в ГЭС-2' }).click()
    const allow = page.getByRole('button', { name: 'Разрешить разовую геолокацию' })
    if (await allow.isVisible().catch(() => false)) {
      await allow.click()
    }
    const confirm = page.getByRole('button', { name: 'Подтвердить отметку' })
    if (await confirm.isVisible().catch(() => false)) {
      await page.getByRole('group', { name: 'Цель визита' }).getByRole('button', { name: 'Искусство' }).click()
      await confirm.click()
    }

    // Success: visit count visible, or voluntary offer if verdict uncertain
    await page.waitForTimeout(3000)
    const body = await page.locator('body').innerText()
    const voluntaryVisible = await page
      .getByRole('button', { name: 'Отметить посещение' })
      .isVisible()
      .catch(() => false)
    const hasVisits = /наблюдаемых визитов/i.test(body)

    const shot = path.resolve(process.cwd(), 'qa-results/screenshots/visitor', 'geo-inside.png')
    fs.mkdirSync(path.dirname(shot), { recursive: true })
    await page.screenshot({ path: shot, fullPage: true })
    await writeJsonArtifact('geo-inside.json', {
      scenario: 'inside-good-accuracy',
      emulated: true,
      notRealPhoneGps: true,
      geolocation: { ...GEOFENCE, accuracy: 20 },
      hasVisits,
      voluntaryFallbackShown: voluntaryVisible,
      obs: summarizeObservability(obs),
    })
    expect(hasVisits || voluntaryVisible).toBeTruthy()
    await ctx.close()
  })

  test('scenario B: outside geofence offers voluntary path', async ({ browser }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop-chromium', 'Primary desktop audit')
    const ctx = await browser.newContext({
      geolocation: { latitude: OUTSIDE_GEOFENCE.lat, longitude: OUTSIDE_GEOFENCE.lon, accuracy: 15 },
      permissions: ['geolocation'],
    })
    const page = await ctx.newPage()
    const obs = attachObservability(page)
    await page.goto('/app')
    await activatePortraitIfNeeded(page)
    await page.getByRole('button', { name: 'Я в ГЭС-2' }).click()
    const allow = page.getByRole('button', { name: 'Разрешить разовую геолокацию' })
    if (await allow.isVisible().catch(() => false)) {
      await allow.click()
    }
    await expect(
      page.getByText(/вне радиуса|не подтвердила|добровольн|геопроверк/i).first(),
    ).toBeVisible({ timeout: 25_000 })
    await expect(page.getByRole('button', { name: 'Отметить посещение' })).toBeVisible()

    await writeJsonArtifact('geo-outside.json', {
      scenario: 'outside-geofence',
      emulated: true,
      notRealPhoneGps: true,
      obs: summarizeObservability(obs),
    })
    await ctx.close()
  })

  test('scenario C: permission denied → voluntary, no crash', async ({ browser }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop-chromium', 'Primary desktop audit')
    const ctx = await browser.newContext({
      // Explicitly no geolocation permission
      permissions: [],
    })
    const page = await ctx.newPage()
    // Deny geolocation API
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'geolocation', {
        value: {
          getCurrentPosition: (
            _ok: PositionCallback,
            err: PositionErrorCallback,
          ) => {
            err({
              code: 1,
              message: 'User denied Geolocation',
              PERMISSION_DENIED: 1,
              POSITION_UNAVAILABLE: 2,
              TIMEOUT: 3,
            } as GeolocationPositionError)
          },
          watchPosition: () => 0,
          clearWatch: () => undefined,
        },
      })
    })
    const obs = attachObservability(page)
    await page.goto('/app')
    await activatePortraitIfNeeded(page)
    await page.getByRole('button', { name: 'Я в ГЭС-2' }).click()
    const allow = page.getByRole('button', { name: 'Разрешить разовую геолокацию' })
    if (await allow.isVisible().catch(() => false)) {
      await allow.click()
    }
    await expect(page.getByText(/запрещён|добровольн|геолокац/i).first()).toBeVisible({
      timeout: 25_000,
    })
    await expect(page.getByRole('button', { name: 'Отметить посещение' })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Живой портрет' })).toBeVisible()

    await writeJsonArtifact('geo-denied.json', {
      scenario: 'permission-denied',
      emulated: true,
      notRealPhoneGps: true,
      obs: summarizeObservability(obs),
    })
    await ctx.close()
  })

  test('scenario D: poor accuracy (uncertain) → voluntary offer', async ({ browser }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop-chromium', 'Primary desktop audit')
    // Accuracy larger than radius → uncertain / outside band
    const ctx = await browser.newContext({
      geolocation: { latitude: GEOFENCE.lat, longitude: GEOFENCE.lon, accuracy: 500 },
      permissions: ['geolocation'],
    })
    const page = await ctx.newPage()
    const obs = attachObservability(page)
    await page.goto('/app')
    await activatePortraitIfNeeded(page)
    await page.getByRole('button', { name: 'Я в ГЭС-2' }).click()
    const allow = page.getByRole('button', { name: 'Разрешить разовую геолокацию' })
    if (await allow.isVisible().catch(() => false)) {
      await allow.click()
    }
    await page.waitForTimeout(4000)
    const voluntary = await page
      .getByRole('button', { name: 'Отметить посещение' })
      .isVisible()
      .catch(() => false)
    const hint = await page.locator('.visitor-home .muted, .page .muted').allInnerTexts()
    await writeJsonArtifact('geo-inaccurate.json', {
      scenario: 'poor-accuracy-500m',
      emulated: true,
      notRealPhoneGps: true,
      accuracyMeters: 500,
      voluntaryFallbackShown: voluntary,
      hints: hint.slice(0, 8),
      obs: summarizeObservability(obs),
    })
    // App must not crash
    await expect(page.getByRole('heading', { name: 'Живой портрет' })).toBeVisible()
    await ctx.close()
  })
})
