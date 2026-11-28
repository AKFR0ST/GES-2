# Progress — Stage 11.4 (collective art installation)

## P0 readiness

| Item | Status |
|------|--------|
| `/canvas` view/manage kept | Done |
| `/canvas/live` installation (art, title, date, participants, QR, DEMO) | Done |
| QR offline to public HTTPS `/app` (`VITE_PUBLIC_APP_ORIGIN`) | Done |
| Composition shares Stage 11.3 language; category-cap mutations | Done |
| `observedDigitalVisits` on aggregate (DEMO in ARTIFICIAL; not summed with sensors) | Done |
| Poll animations only on revision change; offline keep-last | Done |
| Playwright canvas-live + screenshots → store docs | Done / in progress |
| PR | Open — do not merge |
| VPS deploy | **Not done** — this worker must not deploy |

## Participant metric

**`observedProfiles` / «участники»:** unique digital profiles with voluntary saved activity for the Moscow calendar day, after small-group suppression. Not physical visitors and not counter entrances.

## Run / check commands

```bash
cd frontend && npm ci && npm test && npm run build
cd backend && ./mvnw -q test -Dtest=CanvasAggregateServiceTest,CanvasApiIntegrationTest
# local live e2e + screenshots:
# npx playwright install chromium
# npm run build && npx vite preview --host 127.0.0.1 --port 4173
# E2E_BASE_URL=http://127.0.0.1:4173 CANVAS_LIVE_SHOT_DIR=/cursor/stores/.../docs/stage-11-4-canvas-live \
#   npx playwright test --project=desktop-chromium e2e/canvas-live.spec.ts
```

## Limits

- Live route not on VPS until a later deploy
- Dual-context against live VPS skips until `/canvas/live` is deployed
- QR defaults to `window.location.origin` or documented sslip.io when env unset
