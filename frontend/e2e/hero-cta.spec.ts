import { test, expect } from '@playwright/test'

/**
 * Stage 13.2 — first viewport: brand + official floor plan (visit CTA follows map).
 */
const VIEWPORTS = [
  { name: 'w360', width: 360, height: 800 },
  { name: 'w390', width: 390, height: 844 },
  { name: 'w430', width: 430, height: 932 },
] as const

test.describe('Home primary surface in first viewport', () => {
  for (const vp of VIEWPORTS) {
    test(`floor plan visible at ${vp.width}×${vp.height}`, async ({ page }, testInfo) => {
      test.skip(testInfo.project.name !== 'desktop-chromium', 'Viewport matrix on chromium')
      await page.setViewportSize({ width: vp.width, height: vp.height })
      await page.goto('/app')

      await expect(page.getByText('ГЭС-2').first()).toBeVisible()
      await expect(page.locator('svg.portrait-svg')).toHaveCount(0)

      const plan = page.getByTestId('floor-plan')
      await expect(plan).toBeVisible()
      const box = await plan.boundingBox()
      expect(box, 'floor plan bounding box').toBeTruthy()
      if (!box) return

      expect(box.y, 'plan top').toBeGreaterThanOrEqual(-1)
      expect(box.y, 'plan starts in first viewport').toBeLessThan(vp.height)
      expect(box.x, 'plan left').toBeGreaterThanOrEqual(-1)
      expect(box.x + box.width, 'plan right').toBeLessThanOrEqual(vp.width + 1)

      await expect(page.getByTestId('mark-visit-cta')).toBeVisible()
    })
  }
})
