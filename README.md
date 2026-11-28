# GES-2 — Живой портрет

Hackathon **prototype** for defense (Stage 11.1 demo check-in). Visitor actions change a personal abstract portrait, a collective canvas, and marketer analytics. External counters/tickets/research are merged **without double counting**. This is **not** production-ready and makes **no** legal-compliance claim.

## Stack

- **Backend:** Java 21, Spring Boot 4, Maven Wrapper, Spring MVC, JPA, Validation, Liquibase, PostgreSQL, Spring Security (Basic for marketer paths), Actuator, springdoc OpenAPI, `@Scheduled` CSV import, optional GigaChat
- **Frontend:** React, TypeScript, Vite, React Router, plain CSS, SVG portrait/canvas/charts, Vitest, optional PWA
- **Ops:** Docker Compose (PostgreSQL + backend + frontend Nginx); `demo-data/` for CSV emulators

```text
                  ┌─────────────┐
  Browser ───────►│  Nginx FE   │──/api/*──► Spring Boot ──► PostgreSQL
  /app /canvas    │  static SPA │            Liquibase
  /dashboard*     └─────────────┘            CSV inbox (demo-data)
  * Basic auth on marketer APIs only
```

## Three routes

| Path | Role |
|------|------|
| `/app` | Mobile visitor — map (floor plan), visit check-in, collective portrait CTA, catalog |
| `/app/profile` | Visitor profile — personal portrait, optional link-profile, linked history |
| `/canvas` | Public collective artwork — view/manage (date, meta, poster) |
| `/canvas/live` | Exhibition installation: nearly fullscreen art + QR to `/app` |
| `/dashboard` | **Protected** Stage 11.5 marketer hub — attendance, insights, audience, sources/CRM, Stage 13.2 link funnel; Basic auth before any data |

Also: `/app/events`, `/app/events/:id`, `/app/artworks/:id`. Compat redirects: `/app/portrait`, `/app/favorites` → profile.

**Floor plan (Stage 13.1):** `/app` embeds the official GES-2 plan at [ges-2.org/floor-plan](https://ges-2.org/floor-plan) (iframe when framing is allowed) with deep-link fallback. Official SVGs are not copied into this repo. GPS is not mapped to rooms. See `docs/stage-13-1-floor-plan.md`.

**Visitor profile (Stage 13.2):** identity `GUEST | TEMPORARY | LINKED`; `POST /api/visitor/link-profile`; soft save prompts on favorite/register/ticket. No full auth. See `docs/stage-13-2-visitor-profile.md`.

## Quick start (from scratch)

```bash
git clone https://github.com/AKFR0ST/GES-2.git && cd GES-2
cp .env.example .env
# set GES2_ADMIN_PASSWORD to a non-default value before any shared host
# for defense data: SPRING_PROFILES_ACTIVE=demo
docker compose up --build
```

- UI: http://localhost/
- Health: http://localhost/api/health
- Visitor: http://localhost/app
- Canvas: http://localhost/canvas · Live installation: http://localhost/canvas/live
- Dashboard: http://localhost/dashboard
- Swagger (local backend port): http://localhost:8080/api/swagger-ui.html

### Local without Docker Compose

Needs reachable PostgreSQL (`DB_URL` / `DB_USER` / `DB_PASSWORD`):

```bash
cd backend && ./mvnw spring-boot:run
cd frontend && npm install && npm run dev   # proxies /api → :8080
```

### Verification

```bash
cd backend && ./mvnw test
cd frontend && npm test && npm run build
```

## Environment (server-only secrets)

| Variable | Purpose |
|----------|---------|
| `DB_*` / `POSTGRES_*` | Database |
| `GES2_ADMIN_USER` / `GES2_ADMIN_PASSWORD` | Marketer Basic (never in frontend/git) |
| `GES2_COOKIE_SECURE` | `true` behind HTTPS |
| `SPRING_PROFILES_ACTIVE` | `local` or `demo` (ARTIFICIAL + scenario seed) |
| `GES2_DEMO_SCENARIO_DAYS` | 7–30 (default 14) |
| `GES2_DEMO_FORCE_RESEED` | Local purge+rewrite of scenario (no public API) |
| `GES2_GEOFENCE_*` | Demo geofence (not a legal boundary) |
| `GES2_DEMO_CHECKIN_ENABLED` | Jury demo check-in (needs `demo` profile + `true`; default off) |
| `GES2_IMPORT_*` | CSV emulator paths / poll |
| `GES2_GIGACHAT_*` | Optional AI insights |
| `VITE_FEATURE_POSTER` / `VITE_FEATURE_PWA` | Build-time FE flags |

## Demo / ARTIFICIAL data

- **Catalog** seed: fictional events/artworks (relative dates) — not real GES-2 programme.
- **Scenario seed** (demo profile): ~14 Moscow days of sensors + tickets + 8 observed profiles (different goals, repeats, UNKNOWN, `@example.invalid` contacts). Sources: `demo-scenario-counter`, `demo-scenario-tickets`.
- **Canvas** `dataMode=ARTIFICIAL` on demo profile; dashboard marks DEMO corrections / goal vocabulary.
- **Demo check-in** (Stage 11.1): `POST /api/visits/demo-check-in` when `demo` profile **and** `GES2_DEMO_CHECKIN_ENABLED=true`. Capability: `GET /api/capabilities`. Evidence `DEMO_SIMULATED` — **not** real presence; excluded from real operational KPIs. Public demo contacts stay `@example.invalid` only.
- **CSV samples:** [demo-data/README.md](demo-data/README.md) — copy into `inbox/` for live import demos.
- **Reload (local only):** `./scripts/reload-demo-data.sh --yes` or `GES2_DEMO_FORCE_RESEED=true`. **No public reset endpoint.**
- UI KPIs are **not** hardwired — they come from SQL for the selected period.

## Features (shipped)

- Anonymous guest catalog; voluntary profile + consents (персонализация / геолокация / подписка)
- Stage 12 simplified visitor home: visit + purpose + today/upcoming (no portrait/routes/recs/canvas links on `/app`)
- Personal SVG portrait on `/app/portrait` — empty white canvas until first action; Stage 11.3 rules thereafter
- Collective canvas at `/canvas` and `/canvas/live` (exhibition); not linked from visitor chrome
- Observed visits: one «Отметить посещение» (real geo or jury `DEMO_SIMULATED` via `GES2_DEMO_CHECKIN_ENABLED`)
- Recommendations API kept (`GET /api/visitor/recommendations`) — hidden from visitor UI for minimalism; marketer recommendations unchanged
- CRM contact API kept (`PUT /api/visitor/contact`) — no new subscribe form in visitor UI; existing-contact revoke in Portrait settings
- Sensor/ticket CSV import (idempotent; same-source overlaps rejected); research calibration JSON
- Analytics hub, segments, CRM CSV (consent-only); activity inflation caps
- Optional poster PNG, minimal PWA, optional GigaChat templates/fallback
- Docs: [docs/stage-12-product-simplification.md](docs/stage-12-product-simplification.md), [docs/demo-script.md](docs/demo-script.md), [docs/e2e-checklist.md](docs/e2e-checklist.md), [docs/progress.md](docs/progress.md)

**Future / not in visitor UI:** building routes, full cabinet + device sync, in-app personal recommendations, expanded CRM capture.

**Not shipped:** achievements; live venue feeds; production hardening certification.

## Visit / unique-people estimation limits

- MVP: **one** observed digital visit per profile per Moscow calendar day (under-counts same-day re-entries)
- Counter entrances ≠ unique people; correction `raw/(1-p)` only for justified undercount-only `p`; sensitivity ≠ CI
- BUG-13: whole sensor interval → Moscow day of `interval_start` (dashboard period + series + canvas); never fully counted in two adjacent periods
- Unique physical visitors only with justified `avgVisitFrequency`; else «Недостаточно данных»
- Digital reach uses comparable days only; period coverage quality (`FULL`/`PARTIAL`/`NONE`) is separate; leisure share is digital-sample only
- Do **not** sum counters + tickets + digital visits
- QR / GPS / site open ≠ guaranteed physical presence; coords never stored or logged
- `DEMO_SIMULATED` jury check-in ≠ physical visit and does not raise real-presence confidence
- Demo geofence and DEMO goals vocabulary until case-owner data

See [docs/metrics.md](docs/metrics.md).

## Security notes (prototype)

- Dashboard UI loads marketer APIs only after Basic auth succeeds
- Cookie: HttpOnly, `SameSite=Lax`, `Secure` when configured; visitor id never trusted from body
- CSRF alternative: same-origin Origin/Referer check on cookie mutations
- Import / CRM / analytics / recommendations require marketer role
- Do not commit secrets; change default admin password on shared hosts

## VPS deployment

Full guide: **[docs/deployment.md](docs/deployment.md)** (architecture, first boot, Nginx/HTTPS, Actions secrets, backup/rollback).

- Compose: [`docker-compose.vps.yml`](docker-compose.vps.yml) — Postgres + backend + frontend; **no** public db/backend ports; frontend on `127.0.0.1:8090`
- Env template: [`.env.vps.example`](.env.vps.example) → `.env.vps` on the server (gitignored)
- Host Nginx: [`deploy/nginx/ges2.conf`](deploy/nginx/ges2.conf) — `/` → `/app`, SPA + `/api` proxy
- CI: [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml) — tests on `main`; deploy **only** after green **and** when `VPS_*` secrets exist
- Live HTTPS (when DNS/Certbot configured on the VPS): `https://ges2.95-56-251-100.sslip.io/` — see [docs/deployment.md](docs/deployment.md)
- Bare IP alone has no trusted LE cert; temporary HTTP needs `GES2_COOKIE_SECURE=false` (deployment doc caveats)
- Packaging ≠ activation: claim live URLs only after SSH-verified deploy

## Vs mockups / design

Portrait and canvas geometry are **temporary monochrome SVG** placeholders. Rules live in `frontend/src/portrait/` and `frontend/src/canvas/` so visuals can be replaced without rewriting the backend. Building routes (`frontend/src/data/demoRoutes.json`) are future work after a real floor plan — removed from the visitor UI in Stage 12. Figma/PDF/video are team-owned.

## API map (short)

| Area | Paths |
|------|--------|
| Public | `GET /api/health`, `/api/capabilities`, `/api/events`, `/api/artworks/{id}`, `/api/canvas` |
| Visitor cookie | `GET/POST /api/visitor`, `/api/consents`, `/api/activities`, `/api/visits/*` (incl. `demo-check-in`) |
| Marketer Basic | `/api/analytics/**`, `/api/recommendations`, `/api/crm/export`, `/api/import/**` |
| Docs | `/api/swagger-ui.html` |

Full semantics: earlier stage sections in git history + [docs/metrics.md](docs/metrics.md).

## Feature flags

| Feature | Disable | Default |
|---------|---------|---------|
| Poster | `VITE_FEATURE_POSTER=false` | on |
| PWA | `VITE_FEATURE_PWA=false` | on |
| Demo check-in | `GES2_DEMO_CHECKIN_ENABLED=false` (also needs `demo` profile) | off |
| GigaChat | `GES2_GIGACHAT_ENABLED=false` / empty key | off |
| Achievements | — | **not shipped** |

## Stage status

See [docs/progress.md](docs/progress.md).
