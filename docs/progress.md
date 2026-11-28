# Progress — Stage 12 (product simplification)

## P0 readiness

| Item | Status |
|------|--------|
| Home without personal portrait / routes / «Для вас» / canvas links | Done |
| Empty white canvas + animation init fix + revoke cache clear | Done |
| Unified demo/real «Отметить посещение» via capabilities | Done |
| Header «Демонстрационный режим»; heart favorites; lean Portrait | Done |
| Contact form removed from visitor UI (backend kept) | Done |
| Playwright + unit tests updated for Stage 12 UI | Done |
| `./mvnw test` + `npm test` + `npm run build` | Done |
| Playwright local demo (H2 + Vite) | **32 passed / 38 skipped / 0 failed** (desktop-chromium + mobile-390) |
| PR | Open — **do not merge** |
| VPS deploy | **Not done** — await explicit user permission |

## Commands

```bash
cd backend && ./mvnw test
cd frontend && npm ci && npm test && npm run build
E2E_BASE_URL=http://127.0.0.1:5173 E2E_ADMIN_PASSWORD=test-admin-password \
  npx playwright test --project=desktop-chromium --project=mobile-390
```

## Limits

- No merge / no VPS deploy without explicit user permission (Stage 12 forbids auto-merge/deploy)
- Routes / recommendations / CRM form / cabinet sync = future work (docs only)
- Playwright geo ≠ real phone GPS
