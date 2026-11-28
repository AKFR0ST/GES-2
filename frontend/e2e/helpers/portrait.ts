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

/** Wait until visitor bootstrap finished (guest CTA or activated profile). */
export async function waitForVisitorReady(page: Page): Promise<'guest' | 'activated'> {
  const create = page.getByRole('button', { name: 'Создать мой портрет' })
  const myPortrait = page.getByRole('link', { name: /Мой портрет|Продолжить портрет/ })
  // exact:true — Stage 11.2 hero-benefit also contains the same words as a longer sentence.
  const active = page.getByText('Профиль активен', { exact: true })
  await Promise.race([
    create.waitFor({ state: 'visible', timeout: 45_000 }),
    myPortrait.waitFor({ state: 'visible', timeout: 45_000 }),
    active.waitFor({ state: 'attached', timeout: 45_000 }),
  ])
  if (
    (await active.count()) > 0 ||
    (await myPortrait.isVisible().catch(() => false))
  ) {
    return 'activated'
  }
  return 'guest'
}

/**
 * Create cookie portrait if needed. Waits for profile load first
 * (avoids racing "Загрузка профиля…" before the CTA appears).
 */
export async function activatePortraitIfNeeded(page: Page): Promise<void> {
  const state = await waitForVisitorReady(page)
  if (state === 'activated') return

  const create = page.getByRole('button', { name: 'Создать мой портрет' }).first()
  await create.waitFor({ state: 'visible', timeout: 45_000 })
  const responsePromise = page.waitForResponse(
    (res) =>
      res.url().includes('/api/visitor') &&
      res.request().method() === 'POST' &&
      res.status() < 500,
    { timeout: 45_000 },
  )
  await create.click({ timeout: 45_000 })
  const res = await responsePromise
  if (!res.ok()) {
    throw new Error(`Portrait activate failed: HTTP ${res.status()}`)
  }
  await Promise.race([
    page.getByText('Профиль активен', { exact: true }).waitFor({ state: 'attached', timeout: 45_000 }),
    page
      .getByRole('link', { name: /Мой портрет|Продолжить портрет/ })
      .waitFor({ state: 'visible', timeout: 45_000 }),
  ])
}
