import { test, expect } from '@playwright/test'
import fs from 'node:fs'
import path from 'node:path'
import { GEOFENCE, OUTSIDE_GEOFENCE } from './helpers/env'
import { attachObservability, summarizeObservability, writeJsonArtifact } from './helpers/observability'
import { activatePortraitIfNeeded } from './helpers/portrait'

/**
 * Geolocation scenarios use Playwright emulation — NOT real phone GPS.
 * Demo geofence: 55.7427, 37.6114, r=180m.
 * When demo check-in capability is on, real GPS tests are skipped (unified demo path).
 */
async function skipIfDemo(page: import('@playwright/test').Page, testInfo: import('@playwright/test').TestInfo) {
  const caps = await page.request.get('/api/capabilities')
  const body = (await caps.json()) as { demoCheckInEnabled?: boolean }
  test.skip(
    Boolean(body.demoCheckInEnabled),
    'Real GPS path inactive while demo check-in capability is enabled',
  )
}

async function startCheckInFlow(page: import('@playwright/test').Page) {
  await page.getByTestId('mark-visit-cta').click()
  const allow = page.getByRole('button', { name: 'Разрешить и продолжить' })
  if (await allow.isVisible({ timeout: 3000 }).catch(() => false)) {
    await allow.click()
  }
}

async function confirmPurposeIfNeeded(page: import('@playwright/test').Page) {
  const confirm = page.getByRole('button', { name: 'Подтвердить отметку' })
  if (await confirm.isVisible({ timeout: 3000 }).catch(() => false)) {
    const art = page
      .getByRole('group', { name: 'Цель визита' })
      .getByRole('button', { name: 'Искусство' })
    if (await art.first().isVisible().catch(() => false)) await art.first().click()
    await confirm.click()
  }
}

async function voluntaryVisible(page: import('@playwright/test').Page): Promise<boolean> {
  const primary = page.getByTestId('voluntary-checkin')
  const alternate = page.getByTestId('voluntary-checkin-alternate')
  const byName = page.getByRole('button', { name: /Отметить посещение/ })
  return (
    (await primary.isVisible().catch(() => false)) ||
    (await alternate.isVisible().catch(() => false)) ||
    (await byName.first().isVisible().catch(() => false))
  )
}

test.describe('Geolocation check-in (emulated)', () => {
  test('scenario A: inside geofence with good accuracy', async ({ browser }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop-chromium', 'Primary desktop audit')
    const ctx = await browser.newContext({
      geolocation: { latitude: GEOFENCE.lat, longitude: GEOFENCE.lon, accuracy: 20 },
      permissions: ['geolocation'],
    })
    const page = await ctx.newPage()
    await skipIfDemo(page, testInfo)
    const obs = attachObservability(page)
    await page.goto('/app')
    await activatePortraitIfNeeded(page)
    await page.getByRole('button', { name: 'Искусство' }).first().click()
    await page.waitForTimeout(800)

    await startCheckInFlow(page)
    await confirmPurposeIfNeeded(page)
    await page.waitForTimeout(4000)

    const body = await page.locator('body').innerText()
    const voluntary = await voluntaryVisible(page)
    const hasVisits = /Посещение отмечено/i.test(body)
    const evidenceOk = hasVisits || /вероятн|присутств|рядом/i.test(body)

    const shot = path.resolve(process.cwd(), 'qa-results/screenshots/visitor', 'geo-inside.png')
    fs.mkdirSync(path.dirname(shot), { recursive: true })
    await page.screenshot({ path: shot, fullPage: true })
    await writeJsonArtifact('geo-inside.json', {
      scenario: 'inside-good-accuracy',
      emulated: true,
      notRealPhoneGps: true,
      geolocation: { lat: GEOFENCE.lat, lon: GEOFENCE.lon, accuracy: 20 },
      evidenceLevelOk: evidenceOk,
      hasVisits,
      voluntaryFallbackShown: voluntary,
      obs: summarizeObservability(obs),
    })
    expect(
      evidenceOk || voluntary,
      'Inside geofence should record presence evidence or offer voluntary alternate',
    ).toBeTruthy()
    await ctx.close()
  })

  test('scenario B: outside geofence offers voluntary path', async ({ browser }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop-chromium', 'Primary desktop audit')
    const ctx = await browser.newContext({
      geolocation: {
        latitude: OUTSIDE_GEOFENCE.lat,
        longitude: OUTSIDE_GEOFENCE.lon,
        accuracy: 15,
      },
      permissions: ['geolocation'],
    })
    const page = await ctx.newPage()
    await skipIfDemo(page, testInfo)
    const obs = attachObservability(page)
    await page.goto('/app')
    await activatePortraitIfNeeded(page)
    await page.getByRole('button', { name: 'Искусство' }).first().click()
    await page.waitForTimeout(600)
    await startCheckInFlow(page)
    await confirmPurposeIfNeeded(page)
    await page.waitForTimeout(5000)

    const voluntary = await voluntaryVisible(page)
    const hint = page.getByText(
      /вне радиуса|не подтвердила|добровольн|геопроверк|неточно|радиус|присутств|вне зоны/i,
    )
    const hintVisible = await hint.first().isVisible().catch(() => false)

    await writeJsonArtifact('geo-outside.json', {
      scenario: 'outside-geofence',
      emulated: true,
      notRealPhoneGps: true,
      evidenceLevel: 'outside_or_unconfirmed',
      voluntaryVisible: voluntary,
      alternatePathShown: voluntary || hintVisible,
      hintVisible,
      bodySnippet: (await page.locator('body').innerText()).slice(0, 1200),
      obs: summarizeObservability(obs),
    })

    expect(
      voluntary || hintVisible,
      'Outside geofence must show alternate path and not silently count presence',
    ).toBeTruthy()
    await ctx.close()
  })

  test('scenario C: permission denied → voluntary, no crash', async ({ browser }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop-chromium', 'Primary desktop audit')
    const ctx = await browser.newContext({ permissions: [] })
    const page = await ctx.newPage()
    await skipIfDemo(page, testInfo)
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

    const deniedHint = page.getByText(/разрешен|добровольн|геолокац|отказ|не удалось/i)
    const voluntary = await voluntaryVisible(page)
    const noGeo = page.getByRole('button', { name: 'Без геолокации' })
    const hintOk = await deniedHint.first().isVisible().catch(() => false)
    const noGeoOk = await noGeo.isVisible().catch(() => false)

    await writeJsonArtifact('geo-denied.json', {
      scenario: 'permission-denied',
      emulated: true,
      notRealPhoneGps: true,
      evidenceLevel: 'gps_error_not_success',
      hintOk,
      voluntaryOk: voluntary,
      alternatePathShown: voluntary || noGeoOk || hintOk,
      noGeoOk,
      obs: summarizeObservability(obs),
    })

    await expect(page.getByRole('heading', { name: 'Сегодня в ГЭС-2' })).toBeVisible()
    expect(hintOk || voluntary || noGeoOk, 'Deny path must offer voluntary/no-geo alternate').toBeTruthy()
    await ctx.close()
  })

  test('scenario D: poor accuracy (uncertain) → voluntary offer', async ({ browser }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop-chromium', 'Primary desktop audit')
    const ctx = await browser.newContext({
      geolocation: { latitude: GEOFENCE.lat, longitude: GEOFENCE.lon, accuracy: 500 },
      permissions: ['geolocation'],
    })
    const page = await ctx.newPage()
    await skipIfDemo(page, testInfo)
    const obs = attachObservability(page)
    await page.goto('/app')
    await activatePortraitIfNeeded(page)
    await startCheckInFlow(page)
    await page.waitForTimeout(4000)

    let voluntary = await voluntaryVisible(page)
    if (!voluntary) {
      await confirmPurposeIfNeeded(page)
      await page.waitForTimeout(4000)
      voluntary = await voluntaryVisible(page)
    }

    const body = await page.locator('body').innerText()
    const silentSuccess = /Посещение отмечено/i.test(body) && !voluntary

    await writeJsonArtifact('geo-inaccurate.json', {
      scenario: 'poor-accuracy-500m',
      emulated: true,
      notRealPhoneGps: true,
      accuracyMeters: 500,
      evidenceLevel: 'uncertain_presence',
      voluntaryFallbackShown: voluntary,
      alternatePathShown: voluntary,
      silentPresenceSuccess: silentSuccess,
      obs: summarizeObservability(obs),
    })

    expect(voluntary, '500m accuracy must show voluntary/alternate path (BUG geo)').toBeTruthy()
    expect(silentSuccess, 'GPS uncertainty must not count as successful real check-in').toBeFalsy()
    await expect(page.getByRole('heading', { name: 'Сегодня в ГЭС-2' })).toBeVisible()
    await ctx.close()
  })

  test('scenario E: timeout → voluntary alternate', async ({ browser }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop-chromium', 'Primary desktop audit')
    const ctx = await browser.newContext({ permissions: ['geolocation'] })
    const page = await ctx.newPage()
    await skipIfDemo(page, testInfo)
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'geolocation', {
        configurable: true,
        value: {
          getCurrentPosition: (_ok: PositionCallback, err: PositionErrorCallback) => {
            window.setTimeout(() => {
              err({
                code: 3,
                message: 'Timeout expired',
                PERMISSION_DENIED: 1,
                POSITION_UNAVAILABLE: 2,
                TIMEOUT: 3,
              } as GeolocationPositionError)
            }, 50)
          },
          watchPosition: () => 0,
          clearWatch: () => undefined,
        },
      })
    })
    await page.goto('/app')
    await activatePortraitIfNeeded(page)
    await startCheckInFlow(page)
    await page.waitForTimeout(3000)
    const voluntary = await voluntaryVisible(page)
    const hint = await page
      .getByText(/таймаут|добровольн|геолокац|не удалось/i)
      .first()
      .isVisible()
      .catch(() => false)
    await writeJsonArtifact('geo-timeout.json', {
      scenario: 'geolocation-timeout',
      emulated: true,
      notRealPhoneGps: true,
      evidenceLevel: 'gps_error_not_success',
      voluntaryFallbackShown: voluntary,
      alternatePathShown: voluntary || hint,
    })
    expect(voluntary || hint, 'Timeout must offer voluntary alternate').toBeTruthy()
    await ctx.close()
  })
})
