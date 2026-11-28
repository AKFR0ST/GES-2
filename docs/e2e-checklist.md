# End-to-end scenario checklist (Stage 12)

Mark each row during defense prep. Fix real gaps in code; do not hide failing tests.

## Happy path

| # | Step | Expected | Status |
|---|------|----------|--------|
| 1 | Guest opens `/app` | No personal SVG; no routes / «Для вас» / canvas links; 4-tab nav; catalog OK | Stage 12 Playwright `visitor` |
| 2 | «Включить персонализацию» | Cookie profile; PERSONALIZATION; CTA leaves home | Playwright + API |
| 3 | Portrait tab | Empty white canvas for new profile | Playwright `portrait` |
| 4 | Purpose / heart favorite | SVG changes; no success flash | Unit + Playwright |
| 5 | Recommendations API | Still `GET /api/visitor/recommendations`; **not** on home | Playwright `recommendations` |
| 5b | `/canvas/live` projector | Art + QR; no visitor nav link required | Stage 11.4 + Stage 12 defense |
| 6 | «Отметить посещение» (demo on) | No GPS; `DEMO_SIMULATED`; «Посещение отмечено» | Playwright `demo-checkin` |
| 6b | Demo flag off | Real geo / voluntary alternate | Playwright `geolocation` (skips if demo on) |
| 7 | Same-day re-check-in | No extra visit | API + demo-checkin |
| 8 | Dashboard | Demo KPIs labeled separately | Prior |
| 9 | Import sensors/tickets | Unchanged | Prior |
| 10 | Marketer recommendations | Basic auth hub unchanged | Prior |
| 11 | Contact | No new form; existing-contact settings + CRM CSV | Playwright `crm` |
| 12 | Save / share portrait | Disabled/hidden when empty; onSuccess only if share/download works | FE |

## Edge / failure

| # | Case | Expected | Status |
|---|------|----------|--------|
| A | Reload `/app` | Cookie session restored | Playwright |
| B | Geo deny | Voluntary path; catalog still works | Playwright geo C |
| B2 | Demo flag off | Capability false; no demo endpoint | Prior API |
| C | Personalization revoke | Settings on Portrait; client cache cleared | Playwright portrait |
| D | Network blip | Canvas keeps last frame | Prior |
| E | Two browsers | Separate cookies; shared canvas | Manual |
| F | Duplicate favorite | Semantic dedupe | Prior |
| G | Unauthorized analytics | 401 | Prior |

## Layout smoke

| Width | Visitor `/app` | Canvas | Dashboard |
|-------|----------------|--------|-----------|
| 360 / 390 / 430 | Visit CTA in first viewport | fullscreen ok | scroll KPIs |
| Desktop | capped column | projection | wide hub |

## Verification commands

```bash
cd backend && ./mvnw test
cd frontend && npm ci && npm test && npm run build
E2E_BASE_URL=http://127.0.0.1:5173 E2E_ADMIN_PASSWORD=test-admin-password \
  npx playwright test --project=desktop-chromium --project=mobile-390
```

## Future work (not in current visitor UI)

- Building routes after real floor plan  
- Full cabinet + cross-device sync  
- Personal recommendations in UI  
- Expanded CRM contact capture  
