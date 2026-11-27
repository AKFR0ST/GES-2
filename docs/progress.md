# Progress — Stage 2

## Done

- Liquibase `002-visitor-core`: `visitors`, `consents`, `cultural_events`, `artworks`, `activities` (nullable `visit_id` without FK — Stage 5)
- Anonymous visitor cookie (`GES2_VISITOR_ID`, HttpOnly, SameSite=Lax, Secure when `GES2_COOKIE_SECURE=true`); GET `/api/visitor` never creates a profile
- Consents PERSONALIZATION / GEOLOCATION / MARKETING; PERSONALIZATION revoke deletes personal activities and stops recording/use until re-granted
- Public catalog APIs + synthetic seed (13 events, 4 artworks, relative dates; fictional only)
- Activity recording with UUID `eventId` idempotency (duplicate = no-op; conflicting reuse = 409); client cannot send `EVENT_ATTENDED` / `visitorId` / `source`
- Visitor stats: stable seed, interactions, countsByCategory/Action, favoriteIds from latest favorite state, visits=0, replaceable action weights
- Spring Security: public catalog/canvas APIs; Basic auth for `/api/admin/**`, `/api/analytics/**`, `/api/import/**`, `/api/crm/**`; same-origin check on cookie mutations
- Frontend `/app` catalog + activation + activities/stats; `/dashboard` requires marketer login before content

## Changed files (high level)

- `backend/` — schema, entities, services, controllers, security, seed, integration tests
- `frontend/` — API client, `/app` catalog UX, dashboard auth gate, CSS
- `docker-compose.yml`, `.env.example`, `README.md`, `docs/progress.md`

## Run / check commands

```bash
cd backend && ./mvnw test
cd backend && ./mvnw -DskipTests package
cd frontend && npm install && npm run build
cp .env.example .env && docker compose up --build   # needs Docker daemon
```

## Checks

- `./mvnw test` — **passed** (6 tests: health, favorites unit, visitor-core integration covering catalog guest, cookie activation, duplicate eventId, illegal EVENT_ATTENDED, consent cleanup, analytics auth)
- `./mvnw -DskipTests package` — **passed**
- `npm run build` — **passed**
- `docker compose up --build` — **not verified here**: Docker CLI not available in this agent VM

## Limits

- No Stage 5 visits / ticket attendance / physical presence logic (`visit_id` column only)
- Canvas and dashboard analytics are stubs; dashboard only gates auth
- Catalog seed is synthetic demo data — not a real integration or real GES-2 events
- Tests use H2 `create-drop` (Liquibase off); Postgres runtime still uses Liquibase + `ddl-auto=validate`
- No full RBAC; single in-memory marketer user from env

## Open questions

- Whether CSRF cookie token should replace the current same-origin Origin/Referer check for SPA mutations
- Preferred production default for `GES2_ADMIN_PASSWORD` injection (secrets manager vs compose env only)
- Whether demo seed should move from ApplicationRunner into Liquibase/CSV under `demo-data/` for offline inspection
