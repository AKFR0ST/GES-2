import { test, expect } from '@playwright/test'
import { attachObservability, summarizeObservability, writeJsonArtifact } from './helpers/observability'
import { activatePortraitIfNeeded } from './helpers/portrait'

/**
 * Stage 12: personal recommendations are hidden from visitor UI but API remains.
 */
test.describe('Visitor recommendations (API kept, UI hidden)', () => {
  test('home has no «Для вас»; API still responds for activated profile', async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop-chromium', 'Primary desktop audit')
    const obs = attachObservability(page)
    await page.goto('/app')
    await expect(page.getByRole('heading', { name: 'Для вас' })).toHaveCount(0)

    await activatePortraitIfNeeded(page)
    await expect(page.getByRole('heading', { name: 'Для вас' })).toHaveCount(0)

    const res = await page.request.get('/api/visitor/recommendations')
    expect(res.ok()).toBeTruthy()
    const body = (await res.json()) as { items?: unknown[]; note?: string }
    expect(Array.isArray(body.items)).toBeTruthy()

    await writeJsonArtifact('recommendations-hidden-ui.json', {
      uiHidden: true,
      apiOk: true,
      itemCount: body.items?.length ?? 0,
      note: body.note ?? null,
      obs: summarizeObservability(obs),
    })
  })
})
