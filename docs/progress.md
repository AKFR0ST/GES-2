# Progress — Stage 13.2 (visitor profile)

## P0 readiness

| Item | Status |
|------|--------|
| 3-tab nav Карта / Афиша / Профиль | Done |
| `/app/portrait` & `/app/favorites` → profile sections | Done |
| Home = FloorPlan + visit + purpose + collective + portrait CTA | Done |
| GUEST / TEMPORARY / LINKED via `VisitorResponse.status` | Done |
| `POST /api/visitor/link-profile` + `PERSONAL_DATA` consent | Done |
| Soft prompts + pending action whitelist | Done |
| Linked favorites / visits / attended / stats / settings | Done |
| PNG save/share on non-empty portrait | Done (existing poster) |
| Demo GPS / Stage 13.1 map preserved | Done |
| P1 dashboard familiarity + link funnel | Done |
| PR | Open — **do not merge** |
| VPS deploy | **Not done** — Stage forbids without permission |

## Checks (2026-11-29 Europe/Moscow)

| Suite | Result |
|-------|--------|
| `./mvnw test` | **78 passed** (incl. `VisitorProfileLinkIntegrationTest`) |
| `npm test` | 44 passed |
| `npm run build` | OK |
| Playwright (H2 + Vite) | **11 passed / 11 skipped / 0 failed** (`visitor-profile`, `visitor`, `floor-plan`, `hero-cta` × desktop-chromium; mobile-390 skipped by design) |

## Commands

```bash
cd backend && ./mvnw test
cd frontend && npm ci && npm test && npm run build
E2E_BASE_URL=http://127.0.0.1:5173 E2E_ADMIN_PASSWORD=test-admin-password \
  npx playwright test e2e/visitor-profile.spec.ts e2e/visitor.spec.ts e2e/floor-plan.spec.ts \
  --project=desktop-chromium --project=mobile-390
```

## Limits

- No merge / no VPS deploy without explicit user permission
- No full auth / email restore / cross-device
- Profile contact is browser-bound prototype only

## Docs

- `docs/stage-13-2-visitor-profile.md`
- Project store: `/cursor/stores/bc-d466c53d-63ca-486f-bda0-5f16e61462d5/docs/stage-13-2-visitor-profile/`
