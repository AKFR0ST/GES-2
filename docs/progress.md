# Progress — Stage 5

## Done

- Liquibase `003-visits-import`: `visits`, `sensor_readings`, `ticket_records`; FK `activities.visit_id` → `visits`; schema_stage=5 (prior changesets untouched)
- Observed visits: one profile + Moscow date; check-in/out API; evidence SELF_REPORTED / PROBABLE_PRESENCE / TICKET_VALIDATED (raise-only)
- Geofence Haversine with configurable demo center/radius; coords accepted for the request only — never stored or logged; uncertain/outside do not raise evidence
- Frontend «Я в ГЭС-2»: GEOLOCATION consent separate; `navigator.geolocation` only on tap; deny/timeout/inaccurate/no HTTPS → voluntary lower-evidence path; app not blocked
- CSV import (sensors + tickets) with validation errors reported (no silent skip); idempotent re-import; ticket status advances from newer records without regress from older
- `visitor_ref` = pre-verified internal UUID only; unknown refs stay unlinked (no random profile assignment)
- Trusted VALIDATED + known link → visit + EVENT_ATTENDED exactly once; registration/purchase ≠ attendance
- `@Scheduled` inbox → processed/error; optional protected `POST /api/import/sensors|tickets`; research calibration JSON (aggregate only)
- `/api/visitor/stats.visits` = observed digital visits; `/api/canvas.estimatedTotalVisits` = counter entrances — never summed together

## Changed files (high level)

- Backend: entities/repos for Visit/SensorReading/TicketRecord; VisitService, GeofenceService, import services, scheduler, VisitController, ImportController; stats + canvas wiring; Liquibase 003; tests
- Frontend: check-in UX on home, API client, VisitorContext geo consent + check-in/out; canvas counter label; portrait visits label
- `demo-data/` emulators + README; docker volume mount; `.env.example`; `README.md`, `docs/progress.md`

## Run / check commands

```bash
cd backend && ./mvnw test
cd frontend && npm install && npm test && npm run build
cp .env.example .env && docker compose up --build   # needs Docker daemon
# optional: cp demo-data/samples/sensors-demo.csv demo-data/inbox/
```

## Checks

- `./mvnw test` — **passed** (37 tests: geofence, import unit, visits/import integration, prior Stage 2–4)
- `npm test` — **passed** (9 tests)
- `npm run build` — **passed**
- `docker compose up --build` — **not verified here**: Docker CLI unavailable in this agent VM
- Live HTTPS geolocation on a phone — **not verified** in agent VM

## Limits

- No continuous tracking / precise indoor positioning
- Demo geofence until approved site survey
- CSV/research paths are emulators, not live venue integrations
- Dashboard remains a stub beyond Basic auth ping
- Same-day physical re-entry under-counted by design (one observed digital visit per day)

## Open questions

- Approved geofence polygon vs circular demo radius
- Whether marketers need a separate authenticated dump of counter vs digital series
