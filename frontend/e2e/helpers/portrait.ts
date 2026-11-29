import type { Page, Locator } from '@playwright/test'
import fs from 'node:fs'
import path from 'node:path'

/** Serialize the first portrait SVG markup (structural fingerprint). */
export async function serializePortraitSvg(page: Page): Promise<string> {
  const svg = page.locator('svg.portrait-svg').first()
  await svg.waitFor({ state: 'visible', timeout: 20_000 })
  return svg.evaluate((node) => {
    const clone = node.cloneNode(true) as SVGElement
    clone.querySelectorAll('.portrait-el-enter').forEach((el) => {
      el.classList.remove('portrait-el-enter')
    })
    return clone.outerHTML
  })
}

/** Structural signature: element ids + geometric attrs (not CSS classes). */
export async function portraitStructureSignature(page: Page): Promise<string> {
  const svg = page.locator('svg.portrait-svg').first()
  await svg.waitFor({ state: 'visible', timeout: 20_000 })
  return svg.evaluate((node) => {
    const parts: string[] = []
    node.querySelectorAll('[id]').forEach((el) => {
      const id = el.getAttribute('id') ?? ''
      const tag = el.tagName.toLowerCase()
      const attrs = [
        'x',
        'y',
        'width',
        'height',
        'x1',
        'y1',
        'x2',
        'y2',
        'cx',
        'cy',
        'r',
        'd',
        'opacity',
        'stroke-width',
      ]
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

export function svgChangedBeyondCounters(
  beforeSvg: string,
  afterSvg: string,
  beforeSig: string,
  afterSig: string,
): { changed: boolean; structureChanged: boolean; note: string } {
  const structureChanged = beforeSig !== afterSig
  const markupChanged = beforeSvg !== afterSvg
  if (structureChanged) {
    return {
      changed: true,
      structureChanged: true,
      note: 'SVG structure (ids/geometry) changed — real transform',
    }
  }
  if (markupChanged && !structureChanged) {
    return {
      changed: false,
      structureChanged: false,
      note: 'Markup differed but structure signature identical — likely class/animation only (counter-like ≠ transform)',
    }
  }
  return {
    changed: false,
    structureChanged: false,
    note: 'No SVG change detected',
  }
}

export async function savePortraitSnapshot(
  page: Page,
  folder: string,
  name: string,
): Promise<{ png: string; svg: string; signature: string }> {
  const root = path.resolve(process.cwd(), 'qa-results', 'screenshots', folder)
  fs.mkdirSync(root, { recursive: true })
  const pngPath = path.join(root, `${name}.png`)
  const svgPath = path.join(root, `${name}.svg.txt`)
  const sigPath = path.join(root, `${name}.sig.txt`)
  const portrait: Locator = page.locator('figure.portrait').first()
  await portrait.waitFor({ state: 'visible' })
  await portrait.screenshot({ path: pngPath })
  const svg = await serializePortraitSvg(page)
  const signature = await portraitStructureSignature(page)
  fs.writeFileSync(svgPath, svg, 'utf8')
  fs.writeFileSync(sigPath, signature, 'utf8')
  return { png: pngPath, svg, signature }
}

/** Wait until portrait SVG revision attribute settles (stats-driven render). */
export async function waitForPortraitRevision(
  page: Page,
  previousRevision?: string | null,
  timeout = 20_000,
): Promise<string> {
  const svg = page.locator('svg.portrait-svg').first()
  await svg.waitFor({ state: 'visible', timeout })
  await page.waitForFunction(
    ({ prev }) => {
      const el = document.querySelector('svg.portrait-svg')
      if (!el) return false
      const rev = el.getAttribute('data-portrait-revision') ?? ''
      if (!rev) return false
      if (prev && rev === prev) return false
      return true
    },
    { prev: previousRevision ?? null },
    { timeout },
  )
  return (await svg.getAttribute('data-portrait-revision')) ?? ''
}

/** Open profile tab (Stage 13.2 — portrait lives under /app/profile). */
export async function goToPortraitTab(page: Page): Promise<void> {
  await page.getByRole('navigation', { name: 'Разделы приложения' }).getByRole('link', {
    name: 'Профиль',
  }).click()
  await expectPortraitHeading(page)
}

async function expectPortraitHeading(page: Page): Promise<void> {
  await page.getByRole('heading', { name: 'Мой профиль' }).waitFor({ state: 'visible', timeout: 20_000 })
}

/** Wait until visitor bootstrap finished (guest CTA or personalization on). */
export async function waitForVisitorReady(page: Page): Promise<'guest' | 'activated'> {
  const enable = page.getByTestId('enable-personalization')
  const revoke = page.getByTestId('revoke-personalization')
  const markVisit = page.getByTestId('mark-visit-cta')
  await Promise.race([
    enable.waitFor({ state: 'visible', timeout: 45_000 }),
    revoke.waitFor({ state: 'attached', timeout: 45_000 }),
    markVisit.waitFor({ state: 'visible', timeout: 45_000 }),
  ])
  // If personalization CTA is gone on home, profile is active.
  if (await enable.isVisible().catch(() => false)) {
    return 'guest'
  }
  return 'activated'
}

/**
 * Enable personalization (activate cookie profile) if needed.
 * Stage 12: button label is «Включить персонализацию».
 */
export async function activatePortraitIfNeeded(page: Page): Promise<void> {
  const state = await waitForVisitorReady(page)
  if (state === 'activated') return

  const enable = page.getByTestId('enable-personalization').first()
  await enable.waitFor({ state: 'visible', timeout: 45_000 })
  const responsePromise = page.waitForResponse(
    (res) =>
      res.url().includes('/api/visitor') &&
      (res.request().method() === 'POST' || res.request().method() === 'PUT') &&
      res.status() < 500,
    { timeout: 45_000 },
  )
  await enable.click({ timeout: 45_000 })
  const res = await responsePromise
  if (!res.ok()) {
    throw new Error(`Personalization activate failed: HTTP ${res.status()}`)
  }
  await page.getByTestId('enable-personalization').waitFor({ state: 'hidden', timeout: 45_000 }).catch(() => undefined)
  // Confirm activation: home exposes mark-visit; profile exposes save-profile / revoke.
  await Promise.race([
    page.getByTestId('mark-visit-cta').waitFor({ state: 'visible', timeout: 45_000 }),
    page.getByTestId('save-profile-cta').waitFor({ state: 'visible', timeout: 45_000 }),
    page.getByTestId('revoke-personalization').waitFor({ state: 'visible', timeout: 45_000 }),
  ])
}
