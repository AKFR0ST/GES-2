# GES-2 — Живой портрет

Hackathon prototype. Stage 2: anonymous visitor profile, public catalog, activity recording, portrait stats.

## Stack

- **Backend:** Java 21, Spring Boot 4.0, Maven Wrapper, Spring Web MVC, JPA, Validation, Liquibase, PostgreSQL, Spring Security (Basic for marketer paths), Actuator, springdoc OpenAPI
- **Frontend:** React, TypeScript, Vite, React Router, plain CSS
- **Ops:** Docker Compose (PostgreSQL + backend + frontend Nginx)

## Interfaces

| Path | Role |
|------|------|
| `/app` | Visitor mobile area — catalog, voluntary profile activation, activities, stats |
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
- Catalog: http://localhost/api/events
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
npm run build
```

## Stage 2 API (summary)

| Method | Path | Notes |
|--------|------|--------|
| GET | `/api/visitor` | Guest or current profile; **does not create** a profile |
| POST | `/api/visitor` | Voluntary activation + PERSONALIZATION; sets HttpOnly `GES2_VISITOR_ID` (`SameSite=Lax`, `Secure` when configured) |
| POST | `/api/consents` | Update consent; PERSONALIZATION revoke clears personal activity trail |
| GET | `/api/events`, `/api/events/{id}` | Public catalog |
| GET | `/api/artworks/{id}` | Public artwork |
| POST | `/api/activities` | Client actions with UUID `eventId` idempotency; server sets time/source |
| GET | `/api/visitor/stats` | seed, interactions, counts, favorites; `visits=0` until Stage 5 |
| GET | `/api/analytics/ping` | Marketer Basic auth gate |

Synthetic catalog seed is **demo fiction**, not real GES-2 programme or contacts.

## Stage status

See [docs/progress.md](docs/progress.md).
