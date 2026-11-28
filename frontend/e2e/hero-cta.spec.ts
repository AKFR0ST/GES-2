import { test, expect } from '@playwright/test'

/**
 * Stage 12 — first viewport: brand + visit CTA + personalization (no hero portrait).
 */
const VIEWPORTS = [
  { name: 'w360', width: 360, height: 800 },
  { name: 'w390', width: 390, height: 844 },
  { name: 'w430', width: 430, height: 932 },
] as const

test.describe('Home primary CTA in first viewport', () => {
  for (const vp of VIEWPORTS) {
    test(`visit / personalization CTA visible at ${vp.width}×${vp.height}`, async ({
      page,
    }, testInfo) => {
      test.skip(testInfo.project.name !== 'desktop-chromium', 'Viewport matrix on chromium')
      await page.setViewportSize({ width: vp.width, height: vp.height })
      await page.goto('/app')

      await expect(page.getByText('ГЭС-2').first()).toBeVisible()
      await expect(page.locator('svg.portrait-svg')).toHaveCount(0)

      const cta = page.getByTestId('mark-visit-cta').or(page.getByTestId('enable-personalization'))
      await expect(cta.first()).toBeVisible()

      const box = await cta.first().boundingBox()
      expect(box, 'CTA bounding box').toBeTruthy()
      if (!box) return

      expect(box.y, 'CTA top').toBeGreaterThanOrEqual(-1)
      expect(box.y + box.height, 'CTA bottom within viewport').toBeLessThanOrEqual(vp.height + 1)
      expect(box.x, 'CTA left').toBeGreaterThanOrEqual(-1)
      expect(box.x + box.width, 'CTA right').toBeLessThanOrEqual(vp.width + 1)
      expect(box.height, 'CTA tap height').toBeGreaterThanOrEqual(40)
    })
  }
})
