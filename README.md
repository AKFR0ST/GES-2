# GES-2 — Живой портрет

Hackathon prototype. Stage 4: public collective canvas from aggregate digital actions (temporary monochrome SVG).

## Stack

- **Backend:** Java 21, Spring Boot 4.0, Maven Wrapper, Spring Web MVC, JPA, Validation, Liquibase, PostgreSQL, Spring Security (Basic for marketer paths), Actuator, springdoc OpenAPI
- **Frontend:** React, TypeScript, Vite, React Router, plain CSS, SVG portrait + canvas generators, Vitest
- **Ops:** Docker Compose (PostgreSQL + backend + frontend Nginx)

## Interfaces

| Path | Role |
|------|------|
| `/app` | Visitor mobile home — base/personal portrait, today’s demo events, visit scenario, demo routes |
| `/app/events` | Afisha with 5 category filters, favorites, demo booking actions |
| `/app/events/:id` | Event detail |
| `/app/artworks/:id` | Artwork page; QR = ordinary link `?source=qr` (no scanner) |
| `/app/portrait` | Personal portrait + stats |
| `/app/favorites` | Saved favorites |
| `/canvas` | Public fullscreen collective canvas (aggregates only; polls `/api/canvas`) |
| `/dashboard` | Analytics hub — requires marketer Basic auth before any data |

## Quick start (Docker)

```bash
cp .env.example .env
# set GES2_ADMIN_PASSWORD to a non-default value before any shared deploy
docker compose up --build
```

- UI: http://localhost/
- Health via frontend proxy: http://localhost/api/health
- Visitor app: http://localhost/app
- Collective canvas: http://localhost/canvas
- Swagger: http://localhost:8080/api/swagger-ui.html

Profiles: `local` (default), `demo`. DB via `DB_URL`, `DB_USER`, `DB_PASSWORD`. Marketer Basic auth via `GES2_ADMIN_USER` / `GES2_ADMIN_PASSWORD` (server-only). Set `GES2_COOKIE_SECURE=true` behind HTTPS.

Demo profile (`SPRING_PROFILES_ACTIVE=demo`) labels canvas responses as **ARTIFICIAL** and uses a lower small-group threshold for the contest. That is not a claim of physical visits.

## Local development

Backend (PostgreSQL must be reachable):

```bash
cd backend
./mvnw spring-boot:run
./mvnw test
```

Frontend:

```bash
cd frontend
npm install
npm run dev    # Vite proxies /api → http://localhost:8080
npm test
npm run build
```

## Portrait & canvas

- Personal: `frontend/src/portrait/` — replaceable rules + pure generator + React SVG
- Collective: `frontend/src/canvas/` — separate composition rules; shared SVG primitives in `portrait/svgPrimitives.ts`
- Same day seed → stable positions; `revision` from the API skips redraw when unchanged
- Categories → shapes; digital interactions → density/opacity; `estimatedTotalVisits` reserved for Stage 5 counters (null now — never shown as physical visits)

Demo routes live in `frontend/src/data/demoRoutes.json` and **do not** claim to match the real GES-2 building plan.

## Stage 4 API

| Method | Path | Notes |
|--------|------|--------|
| GET | `/api/canvas?date=YYYY-MM-DD` | Public aggregates for Europe/Moscow day (default today). Fields: `date`, `seed`, `revision`, `observedProfiles`, `interactions`, `countsByCategory`, `countsByAction`, `estimatedTotalVisits` (null until Stage 5), `dataMode` (`OBSERVED` / `ARTIFICIAL`), `suppressionThreshold`. **Never** returns visitorId, email, profile lists, or per-event times. Small-group buckets below threshold are merged/hidden so values cannot be inferred from other fields. |

Config: `ges2.canvas.small-group-threshold` (default 5), `demo-small-group-threshold`, `artificial-data`.

## Stage 2–3 API (still used)

| Method | Path | Notes |
|--------|------|--------|
| GET | `/api/visitor` | Guest or current profile; **does not create** a profile |
| POST | `/api/visitor` | Voluntary activation + PERSONALIZATION; sets HttpOnly `GES2_VISITOR_ID` |
| POST | `/api/consents` | Update consent; PERSONALIZATION revoke clears personal activity trail |
| GET | `/api/events`, `/api/events/{id}` | Public catalog |
| GET | `/api/artworks/{id}` | Public artwork |
| POST | `/api/activities` | Client actions with UUID `eventId` idempotency |
| GET | `/api/visitor/stats` | seed, interactions, counts, favorites; `visits=0` until Stage 5 |
| GET | `/api/analytics/ping` | Marketer Basic auth gate |

Synthetic catalog seed is **demo fiction**, not real GES-2 programme or contacts.

## Stage status

See [docs/progress.md](docs/progress.md).
