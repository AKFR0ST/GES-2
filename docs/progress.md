# Progress — Stage 4

## Done

- Public `GET /api/canvas?date=YYYY-MM-DD` (default today Europe/Moscow): aggregates only — date, seed, revision, observedProfiles, interactions, countsByCategory, countsByAction, estimatedTotalVisits=null, dataMode, suppressionThreshold
- Small-group suppression (normal threshold 5, configurable): merge into OTHER / hide so suppressed mass cannot be inferred; partial category maps withheld when remainder would leak
- Contest demo: `demo` profile / `ges2.canvas.artificial-data=true` → `dataMode=ARTIFICIAL` and lower threshold; explicitly labeled on `/canvas`
- `/canvas` fullscreen monochrome collective composition: shared SVG primitives, separate canvas rules; interactions → density/opacity; categories → shapes; visit param ready but unused while null
- Poll every 2.5s, clear interval on unmount, no overlapping requests, skip redraw when `revision` unchanged; keep previous frame + status on transient error
- UI: Moscow date, «наблюдаемые действия/профили», demo badge, fullscreen button; no tables / personal data
- Tests: SmallGroupSuppressor, CanvasAggregateService, Canvas API integration, canvas generator Vitest

## Changed files (high level)

- Backend: `CanvasController`, `CanvasAggregateService`, `SmallGroupSuppressor`, `CanvasAggregateResponse`, `Ges2Properties.canvas`, `ActivityRepository` day query, Security GET `/api/canvas`, `application*.yml`, tests
- Frontend: `src/canvas/*`, `CanvasPage`, `api/client` canvas fetch, `App` canvas-mode shell, shared `portrait/svgPrimitives.ts` (portrait generator reused)
- `README.md`, `docs/progress.md`, `.env.example`

## Run / check commands

```bash
cd backend && ./mvnw test
cd frontend && npm install && npm test && npm run build
cp .env.example .env && docker compose up --build   # needs Docker daemon
```

## Checks

- `./mvnw test` — **passed** (18 tests: suppressor, aggregate service, canvas API integration, prior Stage 2–3)
- `npm test` — **passed** (9 tests: 5 portrait + 4 canvas generator)
- `npm run build` — **passed**
- `docker compose up --build` — **not verified here**: Docker CLI unavailable in this agent VM
- Two-browser acceptance (`/app` action → `/canvas` updates in demo mode) — **not verified here**: no live Postgres/backend stack in this VM

## Limits

- No Stage 5 visit/counter import; `estimatedTotalVisits` stays null
- Digital interactions are never presented as physical visits
- Canvas art is temporary/replaceable
- Dashboard remains a stub

## Open questions

- Whether marketers later need a separate authenticated aggregate dump vs the public canvas payload
- Preferred live-poll interval once a large screen is installed (currently 2.5s)
