import { test, expect } from '@playwright/test'

/**
 * Stage 11.2 — primary hero CTA must be fully visible in the first viewport
 * (not merely that the page has min-height). Guest path: «Создать мой портрет».
 */
const VIEWPORTS = [
  { name: 'w360', width: 360, height: 800 },
  { name: 'w390', width: 390, height: 844 },
  { name: 'w430', width: 430, height: 932 },
] as const

test.describe('Hero primary CTA in first viewport', () => {
  for (const vp of VIEWPORTS) {
    test(`guest CTA fully visible at ${vp.width}×${vp.height}`, async ({ page }, testInfo) => {
      test.skip(testInfo.project.name !== 'desktop-chromium', 'Viewport matrix on chromium')
      await page.setViewportSize({ width: vp.width, height: vp.height })
      await page.goto('/app')

      await expect(page.getByRole('heading', { name: 'Каждый визит оставляет след' })).toBeVisible()

      const cta = page.getByTestId('hero-primary-cta')
      await expect(cta).toBeVisible()
      await expect(cta).toHaveText(/Создать мой портрет|Мой портрет|Продолжить портрет/)

      const box = await cta.boundingBox()
      expect(box, 'CTA bounding box').toBeTruthy()
      if (!box) return

      // Fully inside the first viewport (with small tolerance for subpixel).
      expect(box.y, 'CTA top').toBeGreaterThanOrEqual(-1)
      expect(box.y + box.height, 'CTA bottom within viewport').toBeLessThanOrEqual(vp.height + 1)
      expect(box.x, 'CTA left').toBeGreaterThanOrEqual(-1)
      expect(box.x + box.width, 'CTA right').toBeLessThanOrEqual(vp.width + 1)
      expect(box.height, 'CTA tap height').toBeGreaterThanOrEqual(40)
    })
  }
})
