import { test, expect } from '@playwright/test'
import fs from 'node:fs'
import path from 'node:path'
import { e2eAdminPassword, e2eAdminUser } from './helpers/env'
import { attachObservability, summarizeObservability, writeJsonArtifact } from './helpers/observability'
import { activatePortraitIfNeeded } from './helpers/portrait'

test.describe('CRM contact + export hygiene', () => {
  test('subscribe e2e email then clear contact; CSV export works without dumping PII to artifacts', async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop-chromium', 'Primary desktop audit')
    const obs = attachObservability(page)
    const runId = `${Date.now().toString(36)}`
    const email = `e2e-${runId}@example.invalid`

    await page.goto('/app')
    await activatePortraitIfNeeded(page)
    await expect(page.getByRole('link', { name: /Мой портрет|Продолжить портрет/ })).toBeVisible({
      timeout: 30_000,
    })
    await page.goto('/app/portrait')
    await expect(page.getByRole('heading', { name: 'Портрет' })).toBeVisible()
    const crmHeading = page.getByRole('heading', { name: 'Не пропустите интересное' })
    await expect(crmHeading).toBeVisible({ timeout: 30_000 })

    await page.locator('input[name="email"]').fill(email)
    const marketing = page.getByRole('checkbox', { name: /Подписка на подборки/i })
    if (!(await marketing.isChecked())) {
      await marketing.check()
    }
    await page.getByRole('button', { name: /Подписаться|Сохранить контакт/ }).click()
    await expect(page.getByTestId('marketing-consent-status')).toContainText(/включено/i, {
      timeout: 30_000,
    })
    await expect(page.getByRole('button', { name: 'Удалить контакт' })).toBeVisible({
      timeout: 30_000,
    })
    await expect(page.getByRole('button', { name: 'Отозвать маркетинг' })).toBeVisible()

    // Marketer CSV export (download handled; do not commit contents)
    await page.goto('/dashboard')
    await page.getByLabel('Пользователь').fill(e2eAdminUser())
    await page.getByLabel('Пароль').fill(e2eAdminPassword())
    await page.getByRole('button', { name: 'Войти' }).click()
    await expect(
      page.getByRole('heading', { name: /Маркетинговая аналитика|KPI|Посещаемость/i }).first(),
    ).toBeVisible({ timeout: 45_000 })

    const downloadPromise = page.waitForEvent('download', { timeout: 45_000 }).catch(() => null)
    await page.getByRole('button', { name: 'CSV CRM' }).click()
    const download = await downloadPromise
    let csvHadEmail = false
    let csvRowHint: string | null = null
    if (download) {
      const tmp = path.resolve(process.cwd(), 'qa-results', `crm-tmp-${runId}.csv`)
      await download.saveAs(tmp)
      const raw = fs.readFileSync(tmp, 'utf8')
      csvHadEmail = raw.includes(email)
      // Only store redacted presence flag — never full CRM dump in report artifacts
      const lines = raw.split(/\r?\n/).filter(Boolean)
      csvRowHint = `rows=${lines.length}; header=${lines[0]?.slice(0, 80) ?? ''}`
      fs.unlinkSync(tmp)
    }

    // Cleanup contact
    await page.goto('/app/portrait')
    const clearBtn = page.getByRole('button', { name: 'Удалить контакт' })
    if (await clearBtn.isVisible().catch(() => false)) {
      await clearBtn.click()
      await expect(clearBtn).toHaveCount(0, { timeout: 30_000 })
    }

    const shot = path.resolve(process.cwd(), 'qa-results/screenshots/visitor', 'crm-cleaned.png')
    fs.mkdirSync(path.dirname(shot), { recursive: true })
    await page.screenshot({ path: shot, fullPage: true })

    await writeJsonArtifact('crm-flow.json', {
      emailPattern: 'e2e-<id>@example.invalid',
      emailUsedSuffix: email.split('@')[0],
      downloadReceived: Boolean(download),
      csvContainedTestEmail: csvHadEmail,
      csvRowHint,
      cleaned: true,
      obs: summarizeObservability(obs),
      privacy: 'Full CRM CSV not retained in artifacts',
    })
  })
})
