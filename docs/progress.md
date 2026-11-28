# Progress — Stage 11.1 (demo geolocation check-in)

## P0 readiness

| Item | Status |
|------|--------|
| Config `GES2_DEMO_CHECKIN_ENABLED` + demo profile gate | Done |
| `GET /api/capabilities` (`demoCheckInEnabled`) | Done |
| `POST /api/visits/demo-check-in` + `DEMO_SIMULATED` | Done |
| Analytics separation (real KPIs exclude demo) | Done |
| Visitor UI «Симулировать посещение ГЭС-2» | Done |
| Backend + FE tests | See checks below |
| Docs: README, demo-script, metrics, deployment, env | Done |
| PR | [#15](https://github.com/AKFR0ST/GES-2/pull/15) — do not merge/deploy without user OK |
| VPS deploy / merge | **Not done** — awaiting permission (do not deploy) |

## Done this stage

- Server gate: Spring profile `demo` **and** `ges2.demo-checkin.enabled`
- Virtual coords from geofence center + ~20 m accuracy via existing `GeofenceService`
- Evidence `DEMO_SIMULATED` (rank 0) — never raises real-presence confidence
- Same-day re-sim does not duplicate; purpose confirm supported
- Cookie visitor only; same-origin mutations; no public DB reset
- Dashboard KPI «Демо-симуляции»; observed visits exclude DEMO
- Focused Playwright e2e for demo check-in without GPS permission

## Run / check commands

```bash
cd backend && ./mvnw test
cd frontend && npm ci && npm test && npm run build
# optional e2e (needs running app with demo+flag, or live URL):
# cd frontend && npx playwright install chromium && E2E_BASE_URL=… npm run test:e2e -- e2e/demo-checkin.spec.ts
```

## Checks actually run (this agent)

- `./mvnw test` — **68 pass** (0 fail)
- `npm test` — **22 pass**; `npm run build` — OK
- Playwright demo-checkin — added; live run skipped (capability off on current VPS until authorized deploy)
- Live VPS — **not touched** (no deploy)

## Limits

- Demo check-in off by default even on `demo` profile until flag set
- Canvas reacts via activities (purpose/etc.); visit alone does not rewrite aggregates
- `DEMO_SIMULATED` still increments personal `stats.visits` (portrait) — labeled demo
- Stage 10 full Playwright harness remains on separate PR; this stage adds focused demo e2e
