# Progress — Stage 11.6 (final regression & Playwright)

## P0 readiness

| Item | Status |
|------|--------|
| BUG-09 visitor recommendations interest transfer + pad | Done |
| BUG-12 concurrent PG transaction recovery | Done (Testcontainers IT) |
| BUG-15 CRM form hydrate / dirty / clear / revoke | Done |
| Geolocation 500m alternate path + stale GPS | Done |
| Playwright harden + defense dual-context | Done |
| Prior BUG-10/11/13/14 DEF-01/02/03 UX-02 verified | Done (not rewritten) |
| Local `./mvnw test` + `npm test` + `npm run build` | Done (77 / 37 / OK) |
| Playwright local demo | 38 pass / 34 skip / 0 fail |
| QA artifact `GES2-QA-final.zip` | Done (Project store) |
| PR | Open — **do not merge** |
| VPS deploy | **Not done** — await explicit user permission |

## Geo root cause

Accuracy 500m at center → `UNCERTAIN`. UI hid voluntary behind purpose-confirm; Stage 10 saw `voluntaryFallbackShown=false`. Fixed with alternate path + stale-coord expiry.

## Commands

```bash
cd backend && ./mvnw test
cd frontend && npm ci && npm test && npm run build
E2E_BASE_URL=http://127.0.0.1:5173 E2E_ADMIN_PASSWORD=… npx playwright test --project=desktop-chromium --project=mobile-390
```

## Limits

- No merge / no VPS deploy without explicit user permission (overrides Project auto-deploy for this stage)
- WebKit deep suite not fully run this pass
- Playwright geo ≠ real phone GPS
