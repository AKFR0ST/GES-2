# Playwright E2E (Stage 10 harness + Stage 11.1 demo check-in)

Runs against the public VPS (`E2E_BASE_URL`). Sequential (`workers: 1`). TLS verification on.

Stage 10: live audit specs (visitor, portrait, canvas, dashboard, geolocation, …).  
Stage 11.1: `demo-checkin.spec.ts` — jury simulation without granting geolocation; skips when `GET /api/capabilities` has `demoCheckInEnabled: false`.

## Env

```bash
export E2E_BASE_URL=https://ges2.95-56-251-100.sslip.io
export E2E_ADMIN_USER=marketer
export E2E_ADMIN_PASSWORD='…'   # from VPS /opt/ges2/.env.vps → GES2_ADMIN_PASSWORD; never commit
```

## Commands

```bash
npm ci
npx playwright install chromium
npx playwright install webkit   # optional iPhone project
npm run test:e2e
npm run test:e2e -- e2e/demo-checkin.spec.ts
npm run test:e2e:headed
npm run test:e2e:ui
npm run test:e2e:report
```

Artifacts: `playwright-report/`, `test-results/`, `qa-results/` (gitignored).
