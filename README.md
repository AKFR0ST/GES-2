# GES-2 — Живой портрет

Hackathon prototype. Stage 7: optional add-ons — poster PNG sharing, minimal PWA, optional GigaChat marketer insights. Core visitor / canvas / analytics scenario unchanged. Achievements (D) **not** implemented.

## Stack

- **Backend:** Java 21, Spring Boot 4.0, Maven Wrapper, Spring Web MVC, JPA, Validation, Liquibase, PostgreSQL, Spring Security (Basic for marketer paths), Actuator, springdoc OpenAPI, `@Scheduled` import, optional GigaChat HTTP client
- **Frontend:** React, TypeScript, Vite, React Router, plain CSS, SVG portrait + canvas + dashboard charts, Vitest, optional PWA (manifest + static SW)
- **Ops:** Docker Compose (PostgreSQL + backend + frontend Nginx); `demo-data/` mounted for CSV emulators

## Interfaces

| Path | Role |
|------|------|
| `/app` | Visitor mobile home — portrait, check-in «Я в ГЭС-2», visit scenario, demo routes |
| `/app/events` | Afisha with 5 category filters, favorites, demo booking actions |
| `/app/events/:id` | Event detail |
| `/app/artworks/:id` | Artwork page; QR = ordinary link `?source=qr` (no scanner) |
| `/app/portrait` | Personal portrait + stats + optional PNG poster |
| `/app/favorites` | Saved favorites |
| `/canvas` | Public fullscreen collective canvas; day picker; optional day poster PNG |
| `/dashboard` | Analytics hub — marketer Basic auth; optional AI observations |

## Feature flags (independently disableable)

| Feature | Disable | Default |
|---------|---------|---------|
| A Poster | `VITE_FEATURE_POSTER=false` (frontend build) | on |
| B PWA | `VITE_FEATURE_PWA=false` (frontend build) | on |
| C GigaChat | `GES2_GIGACHAT_ENABLED=false` or empty `GES2_GIGACHAT_AUTH_KEY` | off |
| D Achievements | — | **not shipped** |

Core scenario works with all of A/B/C off.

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
- Dashboard: http://localhost/dashboard
- Swagger: http://localhost:8080/api/swagger-ui.html

Profiles: `local` (default), `demo`. DB via `DB_URL`, `DB_USER`, `DB_PASSWORD`. Marketer Basic auth via `GES2_ADMIN_USER` / `GES2_ADMIN_PASSWORD` (server-only). Set `GES2_COOKIE_SECURE=true` behind HTTPS.

Demo profile (`SPRING_PROFILES_ACTIVE=demo`) labels canvas responses as **ARTIFICIAL**. That is not a claim of physical visits.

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

## Stage 7 — Poster (A)

- Export personal or collective SVG to PNG (Canvas + `XMLSerializer`) with Moscow date and GES-2 caption
- Day poster uses **selected-day** public aggregates from `/api/canvas?date=` — no contacts, IDs, or sensitive fields on the image
- Prefer Web Share API (file) when available; else download
- Current poster only — no archive, server-side render, or public profile link

**Mobile limits:** iOS Safari usually needs HTTPS for `navigator.share({ files })`; some older WebViews fail SVG→canvas (`drawImage` / `toBlob`) — UI shows an error and suggests a screenshot. Download fallback uses a temporary object URL.

## Stage 7 — PWA (B)

- Minimal installable shell: `manifest.webmanifest`, icons under `/icons/`, `sw.js`
- Service worker caches **static assets only**; never caches `/api/**`; does not claim offline for `/dashboard` or personal server-data pages
- No full offline mode, push notifications, or background GPS
- `vite-plugin-pwa` not used: current Vite 8 is outside its peer range — custom SW instead

**Android / iOS / HTTPS notes:** Chrome Android install prompts need HTTPS (or localhost). iOS uses «Add to Home Screen»; SW support exists but install UX differs. Behind a reverse proxy set HTTPS and `GES2_COOKIE_SECURE=true`.

## Stage 7 — GigaChat (C)

- Optional server client; `POST /api/analytics/insights` (marketer Basic only)
- Request body/query: `from` / `to` (Moscow dates). Payload to the model: computed aggregates, sample sizes, quality, limits — **never** email, visitor IDs, or raw events
- Model returns 2–3 observations / marketing hypotheses; does not invent or recompute facts
- Timeout / HTTP / parse errors → template fallback (`source=TEMPLATE`)
- TLS verification **on** (JVM default trust store). Some environments need Russian CA roots for Sber endpoints — failures fall back to templates without disabling TLS
- Without key the rest of the app works; dashboard button still returns templates

Env (server-only): `GES2_GIGACHAT_ENABLED`, `GES2_GIGACHAT_AUTH_KEY`, optional `GES2_GIGACHAT_SCOPE`, `GES2_GIGACHAT_OAUTH_URL`, `GES2_GIGACHAT_API_URL`, `GES2_GIGACHAT_MODEL`, `GES2_GIGACHAT_TIMEOUT_MS`.

## Analytics semantics (Stage 6)

| Metric | Meaning |
|--------|---------|
| Raw counter entrances | Sum of imported interval entrances — **not** unique people |
| Corrected estimate | Only for undercount-only missed-entry share `p`: `raw/(1-p)`; sensitivity from p bounds is **not** a CI; emulator corrections marked DEMO |
| Observed digital visits | Rows in `visits` for the Moscow period (1 profile × day) with evidence breakdown |
| Unique observed profiles | `COUNT DISTINCT visitor_id` |
| Repeat profiles share | Share of observed profiles with ≥2 observed days — **not** real GES-2 repeat rate |
| Unique physical visitors | `corrected_or_raw / avgVisitFrequency` only when frequency is justified; else «Недостаточно данных» |
| Digital coverage | Observed visits / estimated flow when counter coverage exists; null if no denominator; >100% marked, not clamped |
| Goals | Visit-linked primary only; empty → UNKNOWN; demo vocabulary until case-owner data |
| Tickets | REGISTERED/PURCHASED vs VALIDATED per event — never summed with general entrances |
| QR/views | Interest/interactions, not zone load |
| Dwell | Average only with enough start/end samples; else unavailable |

**Do not** sum counter entrances + tickets + digital visits into one metric.

## Stage 7 API (marketer Basic)

| Method | Path | Notes |
|--------|------|--------|
| POST | `/api/analytics/insights` | Optional AI observations; templates without key |

## Stage 6 API (marketer Basic)

| Method | Path | Notes |
|--------|------|--------|
| GET | `/api/analytics?from=&to=` | Moscow inclusive dates; metrics + segments; SQL-backed |
| GET | `/api/analytics/segments?from=&to=` | Same period; overlap of profiles across goals possible |
| GET | `/api/recommendations` | Top-3 current events; sparse → honest general picks |
| GET | `/api/crm/export?from=&to=` | CSV: email + segments for voluntary email + MARKETING consent |
| GET | `/api/analytics/ping` | Auth gate |

## Visits & evidence (Stage 5)

| Signal | Creates observed visit? | Notes |
|--------|-------------------------|--------|
| Voluntary check-in | Yes (SELF_REPORTED) | Lower evidence; works when GPS denied |
| Geofence «Я в ГЭС-2» | Yes only if probable inside (PROBABLE_PRESENCE) | Separate GEOLOCATION consent; coords never stored/logged |
| QR / registration / purchase | No | Interest / commercial funnel only |
| Trusted VALIDATED ticket + known `visitor_ref` | Yes (TICKET_VALIDATED) + EVENT_ATTENDED once | Without link → ticket stats only |

- One profile + Moscow calendar date = **one** observed visit; repeats raise evidence only, never the count
- PURPOSE_SELECTED before a visit is intent; bind purpose only on explicit confirmation at check-in
- Duration on check-out is an estimate for the observed subsample — not the whole audience
- Demo geofence center/radius from env (`GES2_GEOFENCE_*`) until an approved survey

## Import emulators

See [demo-data/README.md](demo-data/README.md). Drop `sensors-*.csv` / `tickets-*.csv` into `demo-data/inbox/` (or `POST /api/import/sensors|tickets` with marketer Basic auth). Re-import is idempotent. Research calibration JSON is aggregate-only (may include demo undercount `p`).

## Portrait & canvas

- Personal: `frontend/src/portrait/` — replaceable rules + pure generator + React SVG
- Collective: `frontend/src/canvas/` — separate composition rules; shared SVG primitives in `portrait/svgPrimitives.ts`
- Poster helpers: `frontend/src/poster/`
- `estimatedTotalVisits` on canvas = sum of imported **counter entrances** for the Moscow day (null if none) — separate from `interactions` / observed digital visits

Demo routes live in `frontend/src/data/demoRoutes.json` and **do not** claim to match the real GES-2 building plan.

## Stage 5 API (still used)

| Method | Path | Notes |
|--------|------|--------|
| POST | `/api/visits/check-in` | Cookie visitor; `voluntary` or lat/lon/accuracy; GEOLOCATION consent for geo path |
| POST | `/api/visits/check-out` | Optional; duration only when both moments observed |
| POST | `/api/import/sensors` | Marketer Basic; `text/plain` CSV |
| POST | `/api/import/tickets` | Marketer Basic; `text/plain` CSV; `visitor_ref` = pre-verified internal UUID |
| GET | `/api/import/research-calibration` | Marketer Basic; aggregate config only |

## Stage 4 API (still used)

| Method | Path | Notes |
|--------|------|--------|
| GET | `/api/canvas?date=YYYY-MM-DD` | Public aggregates; `estimatedTotalVisits` from counters when imported |

## Stage 2–3 API (still used)

| Method | Path | Notes |
|--------|------|--------|
| GET | `/api/visitor` | Guest or current profile; **does not create** a profile |
| POST | `/api/visitor` | Voluntary activation + PERSONALIZATION; sets HttpOnly `GES2_VISITOR_ID` |
| POST | `/api/consents` | Update consent; PERSONALIZATION revoke clears personal activity trail; GEOLOCATION / MARKETING separate |
| GET | `/api/events`, `/api/events/{id}` | Public catalog |
| GET | `/api/artworks/{id}` | Public artwork |
| POST | `/api/activities` | Client actions with UUID `eventId` idempotency |
| GET | `/api/visitor/stats` | seed, interactions, counts, favorites, **observed visits** |

Synthetic catalog seed is **demo fiction**, not real GES-2 programme or contacts.

## Stage status

See [docs/progress.md](docs/progress.md).
