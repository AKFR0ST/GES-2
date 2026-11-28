import { test, expect } from '@playwright/test'
import fs from 'node:fs'
import path from 'node:path'
import { attachObservability, summarizeObservability, writeJsonArtifact } from './helpers/observability'
import { activatePortraitIfNeeded } from './helpers/portrait'

async function serializeCanvasSvg(page: import('@playwright/test').Page): Promise<string> {
  const svg = page.locator('.canvas-page svg, .collective-canvas svg, svg').first()
  await svg.waitFor({ state: 'visible', timeout: 30_000 })
  return svg.evaluate((n) => (n as SVGElement).outerHTML)
}

test.describe('Dual-context canvas', () => {
  test('canvas loads aggregates without visitor PII; dual context may update', async ({
    browser,
  }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop-chromium', 'Primary desktop audit')

    const visitorCtx = await browser.newContext()
    const canvasCtx = await browser.newContext()
    const visitor = await visitorCtx.newPage()
    const canvas = await canvasCtx.newPage()
    const obsVisitor = attachObservability(visitor)
    const obsCanvas = attachObservability(canvas)

    await canvas.goto('/canvas')
    await expect(canvas.getByRole('heading', { name: /Живой холст/i })).toBeVisible()
    await expect(canvas.getByText(/Актуально|Обновлено|Загрузка/i).first()).toBeVisible({
      timeout: 30_000,
    })
    // No visitor id / email on canvas
    const bodyText = await canvas.locator('body').innerText()
    expect(bodyText).not.toMatch(/@[a-z0-9.-]+\.[a-z]{2,}/i)
    expect(bodyText.toLowerCase()).not.toContain('visitorid')

    // Capture initial frame
    await canvas.waitForTimeout(3000)
    const before = await serializeCanvasSvg(canvas)
    const metaBefore = await canvas.locator('.canvas-meta').innerText().catch(() => '')
    const revisionHintBefore = metaBefore

    const shotDir = path.resolve(process.cwd(), 'qa-results/screenshots/canvas')
    fs.mkdirSync(shotDir, { recursive: true })
    await canvas.screenshot({ path: path.join(shotDir, 'canvas-before.png'), fullPage: true })

    // Visitor actions in other context
    await visitor.goto('/app')
    await activatePortraitIfNeeded(visitor)
    await visitor.getByRole('button', { name: 'Искусство' }).first().click()
    await visitor.waitForTimeout(800)
    await visitor.getByRole('button', { name: 'Выбрать маршрут' }).first().click()
    await visitor.goto('/app/events')
    const link = visitor.locator('a[href*="/app/events/"]').first()
    if (await link.count()) {
      await link.click()
      if (await visitor.getByRole('button', { name: 'В избранное' }).isVisible().catch(() => false)) {
        await visitor.getByRole('button', { name: 'В избранное' }).click()
      }
    }

    // Poll canvas for up to ~20s (poll interval 2.5s)
    let after = before
    let changed = false
    for (let i = 0; i < 10; i++) {
      await canvas.waitForTimeout(2500)
      after = await serializeCanvasSvg(canvas)
      if (after !== before) {
        changed = true
        break
      }
    }

    await canvas.screenshot({ path: path.join(shotDir, 'canvas-after.png'), fullPage: true })
    const metaAfter = await canvas.locator('.canvas-meta').innerText().catch(() => '')

    // Privacy suppression may hide reaction — not always a defect
    const note = changed
      ? 'Canvas SVG changed after visitor actions (revision update observed)'
      : 'Canvas SVG unchanged within ~25s — may be privacy suppression, same revision, or slow aggregate (flag for review, not auto-fail)'

    await writeJsonArtifact('canvas-dual-context.json', {
      changed,
      note,
      metaBefore: revisionHintBefore,
      metaAfter,
      beforeLen: before.length,
      afterLen: after.length,
      visitorObs: summarizeObservability(obsVisitor),
      canvasObs: summarizeObservability(obsCanvas),
      privacyNote:
        'Small-group suppression may hide canvas reaction — not always a defect (Stage 10).',
    })

    // Soft assertion: page stays live without crash
    await expect(canvas.getByRole('heading', { name: /Живой холст/i })).toBeVisible()
    const status = await canvas.locator('.canvas-status').innerText()
    expect(status.toLowerCase()).not.toContain('uncaught')

    await visitorCtx.close()
    await canvasCtx.close()
  })

  test('canvas date picker and demo badge when ARTIFICIAL', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop-chromium', 'Primary desktop audit')
    const obs = attachObservability(page)
    await page.goto('/canvas')
    await expect(page.locator('.canvas-date-input')).toBeVisible()
    // Demo badge optional depending on seed
    const badge = page.locator('.canvas-badge')
    const hasBadge = await badge.isVisible().catch(() => false)
    await writeJsonArtifact('canvas-meta.json', {
      hasDemoBadge: hasBadge,
      badgeText: hasBadge ? await badge.innerText() : null,
      obs: summarizeObservability(obs),
    })
  })
})
