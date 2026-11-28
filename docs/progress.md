# Progress — Stage 13.1 (official floor plan)

## P0 readiness

| Item | Status |
|------|--------|
| Research ges-2.org/floor-plan (DOM/network/iframe/ToS) | Done |
| Integration choice: iframe + deep-link fallback (no SVG copy) | Done |
| `FloorPlan` on `/app` with floor/zone filters | Done |
| Collective portrait via `/api/canvas` + «Создать личный портрет» | Done |
| Stage 12 geo / demo check-in preserved | Done |
| `/canvas/live` not broken by home canvas reuse | Done |
| Unit + build + Playwright floor-plan | Done |
| PR | Open — **do not merge** |
| VPS deploy | **Not done** — await explicit permission |

## Checks (2026-11-29 Europe/Moscow)

| Suite | Result |
|-------|--------|
| `./mvnw test` | 75 passed |
| `npm test` | 41 passed |
| `npm run build` | OK |
| Playwright `floor-plan` + `demo-checkin` (local H2 + Vite) | 5 passed |

## Commands

```bash
cd backend && ./mvnw test
cd frontend && npm ci && npm test && npm run build
# local stack: spring-boot:test-run (profiles test,demo) + vite :5173
E2E_BASE_URL=http://127.0.0.1:5173 E2E_ADMIN_PASSWORD=test-admin-password \
  npx playwright test e2e/floor-plan.spec.ts e2e/demo-checkin.spec.ts --project=desktop-chromium
```

## Limits

- No merge / no VPS deploy without explicit user permission (Stage 13.1 forbids auto-merge/deploy)
- Official SVG assets not vendored (ToS); iframe may stop working if frame headers appear
- No GPS→room / no fake visitor marker on the map

## Docs

- `docs/stage-13-1-floor-plan.md`
- Project store: `/cursor/stores/bc-d466c53d-63ca-486f-bda0-5f16e61462d5/docs/stage-13-1-floor-plan/`
