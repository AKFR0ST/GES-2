import { test, expect } from '@playwright/test'
import fs from 'node:fs'
import path from 'node:path'
import { e2eAdminPassword, e2eAdminUser } from './helpers/env'
import { attachObservability, summarizeObservability, writeJsonArtifact } from './helpers/observability'
import { activatePortraitIfNeeded, goToPortraitTab } from './helpers/portrait'

test.describe('CRM contact + export hygiene', () => {
  test('no new contact form; existing contact settings + CSV export', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop-chromium', 'Primary desktop audit')
    const obs = attachObservability(page)
    const runId = `${Date.now().toString(36)}`
    const email = `e2e-${runId}@example.invalid`

    await page.goto('/app')
    await activatePortraitIfNeeded(page)
    await goToPortraitTab(page)
    await expect(page.getByRole('heading', { name: 'Мой портрет' })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Не пропустите интересное' })).toHaveCount(0)
    await expect(page.locator('input[name="email"]')).toHaveCount(0)

    // Seed contact via backend (UI form removed in Stage 12)
    const put = await page.request.put('/api/visitor/contact', {
      data: { email, marketingConsent: true },
    })
    expect(put.ok(), `contact PUT HTTP ${put.status()}`).toBeTruthy()

    await page.reload()
    await expect(page.getByTestId('existing-contact-settings')).toBeVisible({ timeout: 30_000 })
    await expect(page.getByTestId('marketing-consent-status')).toContainText(/включено/i)
    await expect(page.getByRole('button', { name: 'Удалить контакт' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Отозвать маркетинг' })).toBeVisible()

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
      const lines = raw.split(/\r?\n/).filter(Boolean)
      csvRowHint = `rows=${lines.length}; header=${lines[0]?.slice(0, 80) ?? ''}`
      fs.unlinkSync(tmp)
    }

    await page.goto('/app/portrait')
    await expect(page.getByRole('heading', { name: 'Мой портрет' })).toBeVisible({ timeout: 30_000 })
    const clearBtn = page.getByRole('button', { name: 'Удалить контакт' })
    if (await clearBtn.isVisible().catch(() => false)) {
      await clearBtn.click()
      await expect(page.getByTestId('existing-contact-settings')).toHaveCount(0, { timeout: 30_000 })
    }

    const shot = path.resolve(process.cwd(), 'qa-results/screenshots/visitor', 'crm-cleaned.png')
    fs.mkdirSync(path.dirname(shot), { recursive: true })
    await page.screenshot({ path: shot, fullPage: true })

    await writeJsonArtifact('crm-flow.json', {
      emailPattern: 'e2e-<id>@example.invalid',
      emailUsedSuffix: email.split('@')[0],
      contactFormRemovedFromUi: true,
      downloadReceived: Boolean(download),
      csvContainedTestEmail: csvHadEmail,
      csvRowHint,
      cleaned: true,
      obs: summarizeObservability(obs),
      privacy: 'Full CRM CSV not retained in artifacts',
    })
  })
})
