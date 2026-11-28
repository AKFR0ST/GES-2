import type { Page, Request, Response } from '@playwright/test'
import fs from 'node:fs'
import path from 'node:path'

export type JsErrorEntry = {
  type: 'pageerror' | 'console-error' | 'console-warning'
  text: string
  url?: string
  timestamp: string
}

export type FailedHttpEntry = {
  url: string
  method: string
  status: number
  timestamp: string
}

export type ApiTimingEntry = {
  url: string
  method: string
  status: number
  durationMs: number
  timestamp: string
}

export type ObservabilityBag = {
  jsErrors: JsErrorEntry[]
  failedHttp: FailedHttpEntry[]
  apiTiming: ApiTimingEntry[]
}

type Pending = { method: string; started: number }

/** Attach console / unhandled / failed HTTP / API timing collectors to a page. */
export function attachObservability(page: Page): ObservabilityBag {
  const bag: ObservabilityBag = {
    jsErrors: [],
    failedHttp: [],
    apiTiming: [],
  }
  const pending = new WeakMap<Request, Pending>()

  page.on('pageerror', (err) => {
    bag.jsErrors.push({
      type: 'pageerror',
      text: err.message,
      timestamp: new Date().toISOString(),
    })
  })

  page.on('console', (msg) => {
    const type = msg.type()
    if (type === 'error' || type === 'warning') {
      bag.jsErrors.push({
        type: type === 'error' ? 'console-error' : 'console-warning',
        text: msg.text(),
        timestamp: new Date().toISOString(),
      })
    }
  })

  page.on('request', (req) => {
    const url = req.url()
    if (!url.includes('/api/')) return
    pending.set(req, { method: req.method(), started: Date.now() })
  })

  page.on('response', (res: Response) => {
    const req = res.request()
    const url = res.url()
    const status = res.status()
    const method = req.method()
    const meta = pending.get(req)
    if (url.includes('/api/')) {
      bag.apiTiming.push({
        url,
        method,
        status,
        durationMs: meta ? Date.now() - meta.started : -1,
        timestamp: new Date().toISOString(),
      })
    }
    if (status >= 400) {
      bag.failedHttp.push({
        url,
        method,
        status,
        timestamp: new Date().toISOString(),
      })
    }
  })

  page.on('requestfailed', (req) => {
    bag.failedHttp.push({
      url: req.url(),
      method: req.method(),
      status: 0,
      timestamp: new Date().toISOString(),
    })
  })

  return bag
}

export function summarizeObservability(bag: ObservabilityBag) {
  const pageErrors = bag.jsErrors.filter((e) => e.type === 'pageerror')
  const consoleErrors = bag.jsErrors.filter((e) => e.type === 'console-error')
  const api = bag.apiTiming.filter((t) => t.durationMs >= 0)
  const avg =
    api.length === 0 ? null : Math.round(api.reduce((s, t) => s + t.durationMs, 0) / api.length)
  const max = api.length === 0 ? null : Math.max(...api.map((t) => t.durationMs))
  return {
    pageErrorCount: pageErrors.length,
    consoleErrorCount: consoleErrors.length,
    failedHttpCount: bag.failedHttp.length,
    apiCallCount: api.length,
    apiAvgMs: avg,
    apiMaxMs: max,
    pageErrors: pageErrors.map((e) => e.text),
    consoleErrors: consoleErrors.map((e) => e.text).slice(0, 20),
    failedHttp: bag.failedHttp.slice(0, 20),
  }
}

export async function writeJsonArtifact(
  relativePath: string,
  data: unknown,
): Promise<string> {
  const root = path.resolve(process.cwd(), 'qa-results')
  const full = path.join(root, relativePath)
  fs.mkdirSync(path.dirname(full), { recursive: true })
  fs.writeFileSync(full, JSON.stringify(data, null, 2), 'utf8')
  return full
}
