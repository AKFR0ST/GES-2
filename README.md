# GES-2 — Живой портрет

Hackathon prototype. Stage 3: mobile visitor UI and personal portrait (temporary monochrome SVG).

## Stack

- **Backend:** Java 21, Spring Boot 4.0, Maven Wrapper, Spring Web MVC, JPA, Validation, Liquibase, PostgreSQL, Spring Security (Basic for marketer paths), Actuator, springdoc OpenAPI
- **Frontend:** React, TypeScript, Vite, React Router, plain CSS, SVG portrait generator, Vitest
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
| `/canvas` | Public collective canvas (stub; stays public) |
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
- Swagger: http://localhost:8080/api/swagger-ui.html

Profiles: `local` (default), `demo`. DB via `DB_URL`, `DB_USER`, `DB_PASSWORD`. Marketer Basic auth via `GES2_ADMIN_USER` / `GES2_ADMIN_PASSWORD` (server-only). Set `GES2_COOKIE_SECURE=true` behind HTTPS.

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

## Portrait

- Pure deterministic generator: `frontend/src/portrait/portraitGenerator.ts`
- Replaceable art rules/config: `frontend/src/portrait/portraitRules.ts`
- Same `{ seed, countsByCategory, countsByAction, visits }` → same SVG primitives with stable ids
- Guest (no activation): local base portrait; after «Сохранить мой портрет» actions update via `/api/visitor/stats`
- Temporary mapping: exhibitions→rects, performances→lines, games→circles, workshops→grids, mediator tours→arrows/dashes

Demo routes live in `frontend/src/data/demoRoutes.json` and **do not** claim to match the real GES-2 building plan.

## Stage 2 API (still used)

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
