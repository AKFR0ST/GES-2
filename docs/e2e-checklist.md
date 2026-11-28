# End-to-end scenario checklist (Stage 13.2)

Mark each row during defense prep. Fix real gaps in code; do not hide failing tests.

## Happy path

| # | Step | Expected | Status |
|---|------|----------|--------|
| 1 | Guest opens `/app` | Floor plan; 3-tab nav; no personal SVG hero; catalog OK | Playwright `visitor` / `floor-plan` |
| 2 | Collective CTA | «Создать личный портрет» → `/app/profile` | Playwright `visitor-profile` |
| 3 | Enable personalization | TEMPORARY; cookie; empty canvas | Playwright |
| 4 | Favorite while TEMPORARY | Soft link prompt; action saved | Playwright `visitor-profile` |
| 5 | Link profile modal | Familiarity + email + ПДн; status LINKED; same UUID | API + Playwright |
| 6 | Linked sections | Favorites / visits / attended / stats | Playwright + `GET /api/visitor/history` |
| 7 | `/app/portrait` & `/app/favorites` | Redirect into profile | Playwright |
| 8 | Demo check-in | No GPS; map still works | `demo-checkin` |
| 9 | `/canvas/live` | Intact; not in visitor nav | Prior |
| 10 | Dashboard funnel | `familiarity` + `linkFunnel` present | API / UI |
| 11 | Save / share PNG | When canvas non-empty | Prior poster |
| 12 | Clear contact | Unlink → TEMPORARY; UUID kept | API |

## Edge / failure

| # | Case | Expected | Status |
|---|------|----------|--------|
| A | Guest link-profile | 401 | API test |
| B | personalDataConsent false | 400 | API test |
| C | Legacy contact email | Still TEMPORARY | API test |
| D | Reload | Cookie session restored | Playwright |
| E | Personalization revoke | Trail cleared; settings on profile | Playwright |
| F | Two browsers | Separate cookies | Manual |

## Verification commands

```bash
cd backend && ./mvnw test
cd frontend && npm ci && npm test && npm run build
E2E_BASE_URL=http://127.0.0.1:5173 E2E_ADMIN_PASSWORD=test-admin-password \
  npx playwright test --project=desktop-chromium --project=mobile-390
```

## Future work (P2 — docs only)

- Email verify / magic link / full auth  
- Cross-device restore  
- Real ticket purchase system  
- Indoor navigation / recommendations UI  
