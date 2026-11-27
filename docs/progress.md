# Progress — Stage 1

## Done

- Monorepo layout: `backend/`, `frontend/`, `demo-data/`, `docs/`
- Spring Boot 4.0.10 app with Web MVC, JPA, Validation, Liquibase, PostgreSQL driver, Actuator, GET `/api/health`
- Profiles `local` and `demo`; DB via env; `ddl-auto=validate`; no secrets in git
- OpenAPI/Swagger via springdoc-openapi `3.0.3` (compatible with Boot 4.0.x)
- React + TypeScript + Vite frontend with routes `/app`, `/canvas`, `/dashboard`, B&W theme, visitor nav, honest stubs
- Docker Compose: PostgreSQL (healthcheck + volume), backend, frontend Nginx (SPA fallback + `/api` proxy)
- Vite dev proxy for `/api`; no global permissive CORS
- Maven Wrapper; `.env.example`; root `.gitignore`

## Changed files (high level)

- `backend/` — Spring Boot project, Dockerfile, Liquibase changelog, health API, scaffold packages
- `frontend/` — Vite React TS app, Nginx config, Dockerfile
- `docker-compose.yml`, `.env.example`, `.gitignore`
- `demo-data/`, `docs/progress.md`, `README.md`

## Run commands

```bash
cp .env.example .env
docker compose up --build
```

```bash
cd backend && ./mvnw test
cd frontend && npm run build
```

## Checks

- `./mvnw test` — passed (HealthController WebMvcTest)
- `./mvnw -DskipTests package` — passed (JAR built)
- `npm run build` — passed (TypeScript + Vite production build)
- `docker compose up --build` — **not verified here**: Docker CLI/Compose are installable, but the daemon has no usable socket in this agent VM (`unix:///var/run/docker.sock` missing). Compose files are ready for a host with Docker.

## Limits

- No business logic (portraits, visits, consent, analytics, admin auth)
- Stub pages only; dashboard is not protected yet
- `demo-data/` is a placeholder for later stages
- End-to-end proxy check (`/api/health` through Nginx) depends on `docker compose up --build` on a machine with a running Docker daemon

## Open questions

- Whether springdoc UI path `/api/swagger-ui.html` should stay under `/api` once Nginx/security rules tighten
- Preferred admin Basic-auth secret name for Stage 2+
- Whether demo profile should auto-load fixtures from `demo-data/` in a later stage
