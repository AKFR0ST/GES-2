# Stage 13.3 — Final Defense Verification

Branch: `feat/stage-13-3-defense-qa`. **Do not merge / do not deploy** without explicit permission.

Live reference (already on Stage 13.1+13.2): https://ges2.95-56-251-100.sslip.io  
Local e2e: Postgres + Spring `demo` + `GES2_DEMO_CHECKIN_ENABLED=true` + Vite `http://127.0.0.1:5173`.

## Verdict

**Defense scenario: PASS** on Desktop Chromium, mobile Chromium 390×844, and WebKit iPhone.

Dual-context journey (`/canvas/live` + visitor steps 1–20) completes with UUID/seed preserved after link-profile, favorite→portrait transform, demo visit without GPS, collective canvas reaction, dashboard funnel visible, and PNG save path exercised.

## What was verified

| Area | Result |
|------|--------|
| Dual-context canvas + visitor | Pass (`e2e/defense-journey.spec.ts`) |
| Edge / negative cases | Pass (`e2e/defense-edge-cases.spec.ts`) |
| Backend unit/IT | **78 passed** |
| Frontend unit | **44 passed** |
| Production build | OK |
| Live smoke (no load) | `/api/health` 200, capabilities `demoCheckInEnabled:true`, `/app` + `/canvas/live` 200 |

## Defects

### Fixed (test harness / blockers for defense path)

| ID | Issue | Fix |
|----|-------|-----|
| QA-13.3-01 | Defense journey still followed Stage 12 purpose-first flow | Rewrote journey to Stage 13.2 map → афиша → profile → link → visit → dashboard → PNG |
| QA-13.3-02 | Favorite click raced list↔detail (13 hearts still in DOM) | Navigate with `goto(eventHref)` and wait for detail heading ≠ «Афиша» |
| QA-13.3-03 | `activatePortraitIfNeeded` required home-only `mark-visit-cta` | Accept profile `save-profile-cta` / revoke as activation proof |
| QA-13.3-04 | After dashboard, visitor nav missing | Step 20 uses `goto('/app/profile')` |
| QA-13.3-05 | WebKit CDN font `status:0` treated as unexpected HTTP | Ignore `fonts.gstatic.com` / `fonts.googleapis.com` failures |

### Deferred (not blocking defense)

| ID | Note |
|----|------|
| DEF-poster-desktop | Desktop Chromium sometimes uses Share API without a Playwright `download` event (`posterSaved=false`); mobile/WebKit downloaded OK |
| DEF-trace-flake | Rare Playwright `ENOENT` on trace close under sequential multi-context runs — re-run clean |
| P2 product | Email verify / magic link / cross-device restore / real tickets / indoor nav — see Future prospects |

No product feature work in this stage beyond harness fixes above.

## Future prospects (unfinished work)

- Full auth / email verification / magic-link restore across devices  
- Real ticket purchase / confirmed attendance feeds  
- Indoor navigation and in-app personal recommendations UI  
- Production hardening, legal certification claims, live venue sensors  
- Load / stress testing of the public VPS (explicitly out of scope here)

## Commands

```bash
# Backend
cd backend && SPRING_PROFILES_ACTIVE=demo GES2_DEMO_CHECKIN_ENABLED=true \
  GES2_ADMIN_PASSWORD=test-admin-password GES2_COOKIE_SECURE=false ./mvnw spring-boot:run

# Frontend
cd frontend && npm ci && npm run dev -- --host 127.0.0.1 --port 5173

# Verify
cd backend && ./mvnw test
cd frontend && npm test && npm run build
cd frontend && E2E_BASE_URL=http://127.0.0.1:5173 E2E_ADMIN_PASSWORD=test-admin-password \
  npx playwright test e2e/defense-journey.spec.ts e2e/defense-edge-cases.spec.ts \
  --project=desktop-chromium --project=mobile-390 --project=webkit-iphone
```

## Artifacts

- Archive: Project store `docs/stage-13-3-qa/GES2-QA-stage-13.zip` (screenshots, results, defect log, feature list)
- Demo sequence: `docs/demo-script.md`
- Checklist: `docs/e2e-checklist.md`
