import { test, expect } from '@playwright/test'
import fs from 'node:fs'
import path from 'node:path'
import { attachObservability, summarizeObservability, writeJsonArtifact } from './helpers/observability'

const WIDTHS = [
  { name: 'w360', width: 360, height: 800 },
  { name: 'w390', width: 390, height: 844 },
  { name: 'w430', width: 430, height: 932 },
  { name: 'w768', width: 768, height: 1024 },
  { name: 'w1920', width: 1920, height: 1080 },
] as const

test.describe('Responsive smoke', () => {
  for (const vp of WIDTHS) {
    test(`visitor / canvas / dashboard usable at ${vp.width}`, async ({ page }, testInfo) => {
      // Run width matrix once on desktop-chromium project (we set viewport manually)
      test.skip(testInfo.project.name !== 'desktop-chromium', 'Width matrix on chromium only')
      await page.setViewportSize({ width: vp.width, height: vp.height })
      const obs = attachObservability(page)
      const shotDir = path.resolve(process.cwd(), 'qa-results/screenshots/responsive')
      fs.mkdirSync(shotDir, { recursive: true })
      const findings: Record<string, unknown> = { viewport: vp }

      // Visitor
      await page.goto('/app')
      await expect(page.getByRole('heading', { name: 'Каждый визит оставляет след' })).toBeVisible()
      const nav = page.getByRole('navigation', { name: 'Разделы приложения' })
      await expect(nav).toBeVisible()
      const createBtn = page.getByTestId('hero-primary-cta')
      const box = await createBtn.boundingBox().catch(() => null)
      findings.visitorCreateBtn = box
      findings.visitorCtaInFirstViewport = box
        ? box.y >= -1 && box.y + box.height <= vp.height + 1
        : false
      findings.visitorHorizontalOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth + 2,
      )
      await page.screenshot({
        path: path.join(shotDir, `app-${vp.name}.png`),
        fullPage: true,
      })

      // Canvas
      await page.goto('/canvas')
      await expect(page.getByRole('heading', { name: /Живой холст/i })).toBeVisible()
      findings.canvasOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth + 2,
      )
      await page.screenshot({
        path: path.join(shotDir, `canvas-${vp.name}.png`),
        fullPage: true,
      })

      // Dashboard gate (no auth — just layout)
      await page.goto('/dashboard')
      await expect(page.getByRole('button', { name: 'Войти' })).toBeVisible()
      findings.dashboardOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth + 2,
      )
      await page.screenshot({
        path: path.join(shotDir, `dashboard-${vp.name}.png`),
        fullPage: true,
      })

      await writeJsonArtifact(`responsive-${vp.name}.json`, {
        ...findings,
        obs: summarizeObservability(obs),
      })

      // Primary CTA must be fully in the first viewport (all widths)
      expect(box, 'primary CTA bounding box').toBeTruthy()
      if (box) {
        expect(box.y, 'primary CTA top in viewport').toBeGreaterThanOrEqual(-1)
        expect(box.y + box.height, 'primary CTA fully in first viewport').toBeLessThanOrEqual(
          vp.height + 1,
        )
        if (vp.width <= 430) {
          expect(box.height, 'primary CTA height').toBeGreaterThanOrEqual(32)
          expect(box.width, 'primary CTA width').toBeGreaterThanOrEqual(120)
        }
      }
    })
  }
})
