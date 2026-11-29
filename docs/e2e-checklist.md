# End-to-end scenario checklist (Stage 13.3)

Mark each row during defense prep. Fix real gaps in code; do not hide failing tests.

## Happy path (dual context)

| # | Step | Expected | Status |
|---|------|----------|--------|
| 1 | Guest opens `/app` | Floor plan; 3-tab nav; no personal SVG hero | Pass — `defense-journey` |
| 2 | Official map / fallback | iframe or deep link | Pass |
| 3 | Афиша without registration | Catalog OK | Pass |
| 4–5 | Profile + white canvas | Empty hint | Pass |
| 6 | Enable personalization | TEMPORARY; cookie | Pass |
| 7–8 | Event + favorite | Soft prompt optional; `favoriteIds` non-empty | Pass |
| 9 | Portrait after favorite | Structure changes | Pass |
| 10–13 | Link profile | Familiarity + email + ПДн → LINKED | Pass |
| 14 | UUID / seed / portrait | Preserved | Pass |
| 15 | Favorites in profile | Event cards listed | Pass |
| 16–17 | Demo visit (no GPS) | Status + portrait/visits | Pass |
| 18 | `/canvas/live` reaction | Composition may change (privacy may suppress) | Pass (desktop/mobile/webkit observed change) |
| 19 | Dashboard | Funnel + familiarity | Pass |
| 20 | PNG save | Download/share path | Pass (mobile/webkit; desktop may Share-API) |

## Edge / failure

| # | Case | Expected | Status |
|---|------|----------|--------|
| A | Decline save («Позже») | Stay TEMPORARY | Pass — `defense-edge-cases` |
| B | Invalid email | Modal alert | Pass |
| C | No ПДн consent | Modal alert | Pass |
| D | Geolocation refusal | Demo / voluntary path | Pass |
| E | Repeat link / email isolation | No cross-cookie steal | Pass |
| F | Map unavailable | Fallback | Pass |
| G | Reload + revoke + empty history copy | Cookie kept; honest empty states | Pass |
| H | Repeat same-day visit | Stable | Pass |
| I | Mobile 390 overflow | None on `/app`, events, profile | Pass |

## Verification commands

```bash
cd backend && ./mvnw test
cd frontend && npm ci && npm test && npm run build
E2E_BASE_URL=http://127.0.0.1:5173 E2E_ADMIN_PASSWORD=test-admin-password \
  npx playwright test e2e/defense-journey.spec.ts e2e/defense-edge-cases.spec.ts \
  --project=desktop-chromium --project=mobile-390 --project=webkit-iphone
```

## Future work (P2 — docs only)

- Email verify / magic link / full auth  
- Cross-device restore  
- Real ticket purchase system  
- Indoor navigation / recommendations UI  
- VPS load testing (out of scope for Stage 13.3)
