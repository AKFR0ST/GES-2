# Progress — Stage 6

## Done

- Marketer analytics hub: `GET /api/analytics?from=&to=` (Europe/Moscow bounds) with SQL-backed KPIs + segments in one response; `GET /api/analytics/segments`; `GET /api/recommendations` (top-3); `GET /api/crm/export` (CSV)
- Honest metrics: raw counter entrances; undercount-only `corrected=raw/(1-p)` with DEMO marking / sensitivity range (not CI); observed digital visits + evidence; unique profiles; repeat-profile share; unique physical visitors only with justified frequency else «Недостаточно данных»; coverage null when no denominator; goals with UNKNOWN; tickets vs VALIDATED per event; QR/views as interest; dwell when sample enough
- Segments ART/LEISURE/WORK/SOCIAL/EVENT/OTHER/UNKNOWN by unique profiles; CRM-reachable separate; overlap note; JTBD ≠ game archetypes
- Recommendations: current events ranked by tag/goal/route weight sum; stable ties; sparse → general picks with reason
- CRM: voluntary email + active MARKETING; formula-safe CSV; withdraw excludes next export; no mail sends
- `/dashboard` one page: period, KPIs, dynamics, goals, segments, popular events, quality, insights, CSV — monochrome + hatching
- Liquibase `004-analytics-hub` (schema_stage=6); public `/api/canvas` unchanged / separate
- Tests for correction math, CRM escaping, VisitGoal UNKNOWN, analytics integration acceptance

## Changed files (high level)

- Backend: analytics services/DTOs/controllers, CRM + recommendations, repos queries, Ges2Properties.analytics, ResearchCalibration typed load, Liquibase 004, tests
- Frontend: DashboardPage hub, charts, API client, CSS
- `demo-data/research/calibration.json` demo undercount params; `README.md`, `docs/progress.md`, `.env.example`

## Run / check commands

```bash
cd backend && ./mvnw test
cd frontend && npm install && npm test && npm run build
cp .env.example .env && docker compose up --build   # needs Docker daemon
```

## Checks

- `./mvnw test` — **passed** (48 tests: correction math, CRM escape, VisitGoal, analytics integration, prior stages)
- `npm test` — **passed** (11 tests)
- `npm run build` — **passed**
- `docker compose up --build` — **not verified here**: Docker CLI unavailable in this agent VM

## Limits

- Goal vocabulary ART/LEISURE/… is temporary DEMO until case-owner data
- Counter correction from emulator calibration is marked DEMO
- Unique physical visitors stay unavailable without justified avg visit frequency
- No real mail sends; CSV is export-only
- Public canvas still has no visitor-level data

## Open questions

- Case-owner goal vocabulary and justified visit-frequency research values
- Whether marketers want a dedicated dump of counter vs digital daily series beyond the hub JSON
