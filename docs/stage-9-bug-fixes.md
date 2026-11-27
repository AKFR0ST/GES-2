# Stage 9 — Bug fixes & UX polish

Branch: `fix/stage-9-ux-polish`. Prototype honesty preserved: demo/ARTIFICIAL data is never presented as live venue truth. No VPS deploy in this stage.

## Status

| ID | Status | Tests |
|----|--------|-------|
| BUG-01 Purpose↔check-in | Fixed | `Stage9BugFixesIntegrationTest`, existing analytics check-in |
| BUG-02 Portrait layers | Fixed | `portraitGenerator.test.ts` (action-only / reload-stable / cap) |
| BUG-03 Visitor recommendations | Fixed | `Stage9BugFixesIntegrationTest.bug03_*` |
| BUG-04 EVENT_ATTENDED weights | Fixed | ActionWeights + stats/canvas bump + popular events |
| BUG-05 CRM contact UI | Fixed | `Stage9BugFixesIntegrationTest.bug05_*` |
| BUG-06 Canvas at saturation | Fixed | `canvasGenerator.test.ts` saturation/revision/sensor |
| UX-01 Visitor localization | Fixed | Manual copy review + localized API flash |
| BUG-07 Activity inflation | Fixed | `Stage9BugFixesIntegrationTest.bug07_*` + canvas favorite state |
| BUG-08 Counter overlaps | Fixed | `SensorImportServiceTest.rejectsOverlappingNewIntervals` |

**Checks run:** `cd backend && ./mvnw test` → 60 pass; `cd frontend && npm ci && npm test && npm run build` → 22 pass, build OK. Docker compose / live VPS / two real browsers — **not run** in this agent VM.

---

## BUG-01 — Bind visit purpose to observed visit

- **Repro:** Choose ART on home → voluntary check-in → visit `purpose` stayed null; PURPOSE_SELECTED did not bind.
- **Root cause:** UI never sent `confirmPurpose`/`purpose`; selection was activity-only.
- **Fix:** Store/highlight purpose (incl. «Не хочу указывать»); geo + voluntary check-in send `confirmPurpose` + purpose; backend validates vocabulary; refine same-day visit; skip → UNKNOWN/null.
- **Files:** `VisitorHomePage.tsx`, `VisitService.java`, `VisitorContext.tsx`
- **Result:** ART check-in → visit ART; same-day re-check-in no extra visit; purpose without check-in does not create visits.
- **Limits:** Online PURPOSE_SELECTED still feeds recommendations only — not visit JTBD without confirm.

## BUG-02 — Portrait reacts to all meaningful actions

- **Repro:** Empty `countsByCategory` + PURPOSE/ROUTE/ATTENDED → guest-like base only.
- **Root cause:** Extras gated behind category counts &gt; 0.
- **Fix:** Layered generator: base, purpose lines, route arrows, views, categories, favorites, register/purchase, artwork detail, visits, EVENT_ATTENDED major mutate; at density cap mutate existing.
- **Files:** `portraitGenerator.ts`, `portraitRules.ts`, tests
- **Result:** Action-only profiles change SVG; reload-stable; B/W + stable ids.
- **Limits:** Temporary rules in `portraitRules.ts` — designer-replaceable.

## BUG-03 — Personal visitor recommendations

- **Repro:** No cookie-scoped API; home showed only local «Сегодня».
- **Fix:** `GET /api/visitor/recommendations` (cookie only); weighted interests; ≤3 items with Russian reasons; guest/no-consent/sparse → GENERAL; marketer `/api/recommendations` unchanged.
- **Files:** `VisitorRecommendationService.java`, `VisitorController.java`, `VisitorHomePage.tsx`, `client.ts`
- **Limits:** No endsAt on catalog events — “current” = `startsAt >= now`.

## BUG-04 — Strengthen EVENT_ATTENDED

- **Fix:** Shared hierarchy VIEW 1 &lt; FAVORITE 2 &lt; REGISTER/PURCHASE 3 &lt; ATTENDED 5; category bump in personal + canvas stats; popular events `attended`; ticket dedupe by source+externalTicketId; client still cannot invent ATTENDED.
- **Files:** `ActionWeights.java`, `VisitorStatsService`, `CanvasAggregateService`, `TicketAttendanceService`, `AnalyticsMetricsService`, FE dashboard types

## BUG-05 — Voluntary CRM contact UI

- **Fix:** Compact block on portrait page; `PUT /api/visitor/contact` atomic email + MARKETING; clear/revoke; SameOriginMutationFilter covers `/api/visitor`; demo tip `@example.invalid`; CRM export still consent-only.
- **Files:** `UpdateContactRequest.java`, `VisitorService`, `VisitorController`, `PortraitPage.tsx`
- **Limits:** Email unverified; no real send.

## BUG-06 — Canvas still reacts at saturation

- **Fix:** At practical density cap, new `revision` mutates size/thickness/orientation/opacity/pulse; seed stable; sensor-only ambient (`c-sensor-*`); poll still revision-gated.
- **Files:** `canvasGenerator.ts`, `canvasRules.ts`, `CanvasPage.tsx`
- **Limits:** Privacy suppression unchanged; no WS/SSE.

## UX-01 — Localize visitor UI

- **Fix:** Russian labels for consents/purpose/visit section; «Создать мой портрет», «Отметить посещение», «Для вас», «Мой визит», «Цель»; home order portrait → create → Сегодня → Для вас → Мой визит → Цель → Маршруты; guest browse + local purpose/route; localized flash/errors.
- **Files:** `labels.ts`, visitor pages, `VisitorContext.tsx`, VisitService RU messages

## BUG-07 — Cap artificial activity inflation

- **Fix:** Semantic dedupe: VIEW 15m window; one REGISTER/PURCHASE per profile+event; ARTWORK_SCANNED once/day; PURPOSE/ROUTE change window; canvas favorites by latest day state; concurrent activity conflict → re-read.
- **Files:** `ActivityService.java`, `CanvasAggregateService.java`
- **Documented** in `docs/metrics.md`.

## BUG-08 — Overlapping counter intervals

- **Fix:** Reject same-source overlapping new/updated intervals on import; warnings for multi-source; canvas entrances attributed by interval **start** day (aligned with analytics series).
- **Files:** `SensorImportService.java`, `ImportResultResponse.java`, `SensorReadingRepository.java`
- **Documented** in `docs/metrics.md`.

---

## API / schema

| Change | Notes |
|--------|-------|
| `PUT /api/visitor/contact` | Cookie visitor; email + marketingConsent / clearContact |
| `GET /api/visitor/recommendations` | Cookie visitor; personalized or general |
| Check-in purpose validation | Known VisitGoal codes only |
| Popular events `attended` | Additive field |
| Import result `warnings` | Optional list (tickets still use errors-only ctor) |
| No Liquibase changeset | Existing columns suffice |

## Known limits / redeploy

- Not deployed; merge/deploy only with human permission.
- Full two-browser journey / real phone layouts / live CRM export — manual on VPS after redeploy.
- Docker compose not available in this agent VM.
