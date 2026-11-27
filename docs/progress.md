# Progress — Stage 3

## Done

- Mobile visitor UI under `/app` with nested routes: home, afisha, event detail, artwork (incl. `?source=qr`), portrait, favorites
- Temporary monochrome portrait generator (`portraitRules.ts` + pure `portraitGenerator.ts` + `Portrait.tsx`): deterministic SVG, stable ids, density limits, CSS enter animation with `prefers-reduced-motion`
- Guest sees local base portrait; voluntary «Сохранить мой портрет» activates profile; after save actions re-fetch `/api/visitor/stats` before updating portrait (no optimistic-as-saved)
- Home: «Сегодня в ГЭС-2», visit scenarios ART|LEISURE|WORK|SOCIAL|EVENT|OTHER, demo 15/30/60 min routes from static JSON (explicitly not real building plans)
- Afisha: filter by 5 categories; cards with date/price/tags; favorite add/remove; demo registration/purchase/external link labeled as demo
- Without PERSONALIZATION pages work; personal analytics not recorded
- Vitest: generator determinism + category-change stability

## Changed files (high level)

- `frontend/src/portrait/` — rules, generator, React SVG, CSS, tests
- `frontend/src/pages/visitor/` — AppLayout, home, events, event detail, artwork, portrait, favorites
- `frontend/src/visitor/` — context + labels; `frontend/src/data/demoRoutes.json`
- `frontend/src/components/` — AppNav, EventCard, StatusBanner; routes in `App.tsx`; mobile CSS
- `frontend/package.json`, `vitest.config.ts`, lockfile — `vitest` + `npm test`
- `README.md`, `docs/progress.md`

Backend Stage 2 APIs unchanged.

## Run / check commands

```bash
cd frontend && npm install && npm test && npm run build
cd backend && ./mvnw test
cp .env.example .env && docker compose up --build   # needs Docker daemon
```

## Checks

- `npm test` — **passed** (5 portrait generator tests)
- `npm run build` — **passed**
- `./mvnw test` — **passed** (6 backend tests; unchanged Stage 2 suite)
- `docker compose up --build` — **not verified here**: Docker CLI not available in this agent VM
- End-to-end browser acceptance (activate → favorite → refresh → unfavorite on a phone) — **not verified here**: no running Postgres/backend stack in this VM

## Limits

- Portrait art is temporary/replaceable; not final designer composition
- Demo routes/bookings are labeled fiction — not real GES-2 navigation or ticketing
- Confirmed visits stay `0` until Stage 5 (visit boost exists in rules but unused without data)
- No PWA, quests, AR, geolocation, or Stage 5 attendance
- Canvas / dashboard still stubs from earlier stages

## Open questions

- Whether home and recommendations should eventually split into separate screens
- Preferred vitest major once Vite 8 peer support stabilizes (currently vitest 3.2.x)
