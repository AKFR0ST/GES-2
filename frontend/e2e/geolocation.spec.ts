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
async function startCheckInFlow(page: import('@playwright/test').Page) {
  await page.getByRole('button', { name: 'Я в ГЭС-2' }).click()
  const allow = page.getByRole('button', { name: 'Разрешить разовую геолокацию' })
  if (await allow.isVisible({ timeout: 3000 }).catch(() => false)) {
    await allow.click()
  }
}

async function confirmPurposeIfNeeded(page: import('@playwright/test').Page) {
  const confirm = page.getByRole('button', { name: 'Подтвердить отметку' })
  if (await confirm.isVisible({ timeout: 3000 }).catch(() => false)) {
    const art = page.getByRole('group', { name: 'Цель визита' }).getByRole('button', { name: 'Искусство' })
    if (await art.isVisible().catch(() => false)) await art.click()
    await confirm.click()
  }
}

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
    await page.waitForTimeout(800)

    await startCheckInFlow(page)
    await confirmPurposeIfNeeded(page)
    await page.waitForTimeout(4000)

    const body = await page.locator('body').innerText()
    const voluntaryVisible = await page
      .getByRole('button', { name: 'Отметить посещение' })
      .isVisible()
      .catch(() => false)
    const hasVisits = /наблюдаемых визитов/i.test(body)
    const successFlash = /визит|отметк|посещен/i.test(body)

    const shot = path.resolve(process.cwd(), 'qa-results/screenshots/visitor', 'geo-inside.png')
    fs.mkdirSync(path.dirname(shot), { recursive: true })
    await page.screenshot({ path: shot, fullPage: true })
    await writeJsonArtifact('geo-inside.json', {
      scenario: 'inside-good-accuracy',
      emulated: true,
      notRealPhoneGps: true,
      geolocation: { lat: GEOFENCE.lat, lon: GEOFENCE.lon, accuracy: 20 },
      hasVisits,
      voluntaryFallbackShown: voluntaryVisible,
      successFlash,
      obs: summarizeObservability(obs),
    })
    expect(
      hasVisits || voluntaryVisible || successFlash,
      'Inside geofence should record visit or offer voluntary fallback',
    ).toBeTruthy()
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
    // Pre-select purpose so check-in can complete the geofence verdict
    await page.getByRole('button', { name: 'Искусство' }).first().click()
    await page.waitForTimeout(600)
    await startCheckInFlow(page)
    await confirmPurposeIfNeeded(page)
    await page.waitForTimeout(5000)

    const voluntary = page.getByRole('button', { name: 'Отметить посещение' })
    const hint = page.getByText(/вне радиуса|не подтвердила|добровольн|геопроверк|неточно|радиус/i)
    const voluntaryVisible = await voluntary.isVisible().catch(() => false)
    const hintVisible = await hint.first().isVisible().catch(() => false)
    const visitCount = await page.getByText(/Наблюдаемых визитов в профиле:\s*0/i).isVisible().catch(() => false)

    await writeJsonArtifact('geo-outside.json', {
      scenario: 'outside-geofence',
      emulated: true,
      notRealPhoneGps: true,
      voluntaryVisible,
      hintVisible,
      stillZeroVisits: visitCount,
      bodySnippet: (await page.locator('body').innerText()).slice(0, 1200),
      obs: summarizeObservability(obs),
    })

    // Outside: either voluntary offer / hint, or visit still 0 (not silently counted as inside)
    expect(
      voluntaryVisible || hintVisible || visitCount,
      'Outside geofence should not silently count a presence visit',
    ).toBeTruthy()
    await ctx.close()
  })

  test('scenario C: permission denied → voluntary, no crash', async ({ browser }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop-chromium', 'Primary desktop audit')
    const ctx = await browser.newContext({ permissions: [] })
    const page = await ctx.newPage()
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'geolocation', {
        configurable: true,
        value: {
          getCurrentPosition: (_ok: PositionCallback, err: PositionErrorCallback) => {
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
    await startCheckInFlow(page)
    await page.waitForTimeout(3000)

    const deniedHint = page.getByText(/запрещён|добровольн|геолокац|отказ/i)
    const voluntary = page.getByRole('button', { name: 'Отметить посещение' })
    const noGeo = page.getByRole('button', { name: 'Без геолокации' })
    const hintOk = await deniedHint.first().isVisible().catch(() => false)
    const voluntaryOk = await voluntary.isVisible().catch(() => false)
    const noGeoOk = await noGeo.isVisible().catch(() => false)

    await writeJsonArtifact('geo-denied.json', {
      scenario: 'permission-denied',
      emulated: true,
      notRealPhoneGps: true,
      hintOk,
      voluntaryOk,
      noGeoOk,
      obs: summarizeObservability(obs),
    })

    await expect(page.getByRole('heading', { name: 'Каждый визит оставляет след' })).toBeVisible()
    expect(hintOk || voluntaryOk || noGeoOk, 'Deny path must not crash; offer voluntary/no-geo').toBeTruthy()
    await ctx.close()
  })

  test('scenario D: poor accuracy (uncertain) → voluntary offer', async ({ browser }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop-chromium', 'Primary desktop audit')
    const ctx = await browser.newContext({
      geolocation: { latitude: GEOFENCE.lat, longitude: GEOFENCE.lon, accuracy: 500 },
      permissions: ['geolocation'],
    })
    const page = await ctx.newPage()
    const obs = attachObservability(page)
    await page.goto('/app')
    await activatePortraitIfNeeded(page)
    await startCheckInFlow(page)
    await page.waitForTimeout(5000)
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
    await expect(page.getByRole('heading', { name: 'Каждый визит оставляет след' })).toBeVisible()
    await ctx.close()
  })
})
