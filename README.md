# GES-2 — Живой портрет

Hackathon prototype. Stage 1 is the project scaffold only (no business logic).

## Stack

- **Backend:** Java 21, Spring Boot 4.0, Maven Wrapper, Spring Web MVC, JPA, Validation, Liquibase, PostgreSQL, Actuator, springdoc OpenAPI
- **Frontend:** React, TypeScript, Vite, React Router, plain CSS
- **Ops:** Docker Compose (PostgreSQL + backend + frontend Nginx)

## Interfaces

| Path | Role |
|------|------|
| `/app` | Visitor mobile area (stub) |
| `/canvas` | Public collective canvas (stub) |
| `/dashboard` | Analytics hub (stub) |

## Quick start (Docker)

```bash
cp .env.example .env
docker compose up --build
```

- UI: http://localhost/
- Health via frontend proxy: http://localhost/api/health
- Backend direct: http://localhost:8080/api/health

Profiles: `local` (default), `demo`. DB connection via `DB_URL`, `DB_USER`, `DB_PASSWORD`.

## Local development

Backend (PostgreSQL must be reachable with the configured env vars):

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

## Stage status

See [docs/progress.md](docs/progress.md).
