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

async function canvasStructureSignature(page: import('@playwright/test').Page): Promise<string> {
  const svg = page.locator('.canvas-page svg, .collective-canvas svg, svg').first()
  await svg.waitFor({ state: 'visible', timeout: 30_000 })
  return svg.evaluate((node) => {
    const parts: string[] = []
    node.querySelectorAll('[id]').forEach((el) => {
      const id = el.getAttribute('id') ?? ''
      const tag = el.tagName.toLowerCase()
      const attrs = ['x', 'y', 'width', 'height', 'cx', 'cy', 'r', 'd', 'opacity', 'stroke-width']
        .map((a) => {
          const v = el.getAttribute(a)
          return v != null ? `${a}=${v}` : null
        })
        .filter(Boolean)
        .join(',')
      parts.push(`${tag}#${id}:{${attrs}}`)
    })
    return parts.sort().join('|')
  })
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
    const beforeSig = await canvasStructureSignature(canvas)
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
    const caps = await visitor.request.get('/api/capabilities')
    const capsBody = (await caps.json()) as { demoCheckInEnabled?: boolean }
    if (capsBody.demoCheckInEnabled) {
      await visitor.getByTestId('mark-visit-cta').click()
      const confirm = visitor.getByRole('button', { name: 'Подтвердить отметку' })
      if (await confirm.isVisible({ timeout: 3000 }).catch(() => false)) {
        if (await confirm.isDisabled()) {
          await visitor.getByRole('button', { name: 'Не хочу указывать' }).first().click()
        }
        await confirm.click()
      }
      await visitor.waitForTimeout(800)
    }
    await visitor.goto('/app/events')
    const link = visitor.locator('a[href*="/app/events/"]').first()
    if (await link.count()) {
      await link.click()
      if (await visitor.getByRole('button', { name: 'В избранное' }).isVisible().catch(() => false)) {
        await visitor.getByRole('button', { name: 'В избранное' }).click()
      }
    }

    // Poll canvas for composition change (ids/geometry) — not revision text alone
    let after = before
    let afterSig = beforeSig
    let compositionChanged = false
    let markupChanged = false
    for (let i = 0; i < 10; i++) {
      await canvas.waitForTimeout(2500)
      after = await serializeCanvasSvg(canvas)
      afterSig = await canvasStructureSignature(canvas)
      if (after !== before) markupChanged = true
      if (afterSig !== beforeSig) {
        compositionChanged = true
        break
      }
    }

    await canvas.screenshot({ path: path.join(shotDir, 'canvas-after.png'), fullPage: true })
    const metaAfter = await canvas.locator('.canvas-meta').innerText().catch(() => '')
    const metaOnly =
      markupChanged && !compositionChanged && metaBefore !== metaAfter

    const note = compositionChanged
      ? 'Canvas composition (ids/geometry) changed after visitor actions'
      : metaOnly
        ? 'Meta/revision changed without composition — not counted as real transform'
        : 'Canvas composition unchanged within ~25s — may be privacy suppression (flag for review)'

    await writeJsonArtifact('canvas-dual-context.json', {
      changed: compositionChanged,
      markupChanged,
      compositionChanged,
      metaOnlyChange: metaOnly,
      note,
      metaBefore: revisionHintBefore,
      metaAfter,
      beforeLen: before.length,
      afterLen: after.length,
      beforeSigHead: beforeSig.slice(0, 120),
      afterSigHead: afterSig.slice(0, 120),
      visitorObs: summarizeObservability(obsVisitor),
      canvasObs: summarizeObservability(obsCanvas),
      privacyNote:
        'Small-group suppression may hide canvas reaction — not always a defect (Stage 10).',
    })

    await expect(canvas.getByRole('heading', { name: /Живой холст/i })).toBeVisible()
    const status = await canvas.locator('.canvas-status').innerText()
    expect(status.toLowerCase()).not.toContain('uncaught')
    // Fail if only revision/meta flipped without composition when markup also stayed flat
    if (metaOnly) {
      expect(
        compositionChanged,
        'Canvas must assert real composition change, not revision alone',
      ).toBeTruthy()
    }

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
