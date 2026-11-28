# Demo script — defense (~3 minutes)

Prototype «Живой портрет ГЭС-2». Data may be **ARTIFICIAL / DEMO** — say so out loud. Do not claim production-ready, legal certification, or live venue feeds.

## Prep (before the jury)

1. `cp .env.example .env` → set a non-default `GES2_ADMIN_PASSWORD`.
2. `SPRING_PROFILES_ACTIVE=demo` then `docker compose up --build` (or local backend + `npm run dev`).
3. Confirm: `/app`, `/canvas` (badge ARTIFICIAL), `/dashboard` (Basic auth required before data).
4. Marketer password ready; second browser/window for canvas; optional phone on same Wi‑Fi/HTTPS.
5. Optional: copy `demo-data/samples/sensors-demo.csv` → `demo-data/inbox/` for a live import bump.

## 3-minute happy path

| Time | Action | What to show |
|------|--------|----------------|
| 0:00 | `/app` guest | Catalog / «Сегодня» **without** registration |
| 0:25 | «Создать мой портрет» | Profile activates; cookie set; personal SVG changes after actions |
| 0:40 | Цель / маршрут / избранное | Portrait layers update; «Для вас» refreshes |
| 1:00 | Open `/canvas` on second device/window | Collective frame polls ~2.5s; **no IDs/emails**; ARTIFICIAL label |
| 1:20 | Цель ART → «Отметить посещение» | Confirm purpose; visit ART; same-day repeat ≠ extra visit; **coords not stored** |
| 1:40 | `/dashboard` login | Observed visit + ART goal; KPIs from SQL |
| 2:00 | Portrait «Не пропустите интересное» | Email `@example.invalid` + marketing; CRM then revoke |
| 2:20 | Segments + marketer recommendations | Goals incl. UNKNOWN; visitor picks are cookie API |
| 2:40 | Sensor CSV / re-import | Counter rises; overlaps rejected; **idempotent** |
| 2:55 | Close | Limits: 1 profile×day visit; counters ≠ unique people; not production |

## Jury outside GES-2 (Stage 11.1 demo check-in)

Requires `SPRING_PROFILES_ACTIVE=demo` **and** `GES2_DEMO_CHECKIN_ENABLED=true` (server). Capability: `GET /api/capabilities` → `demoCheckInEnabled`.

1. Phone on `/app` → «Создать мой портрет».
2. «Мой визит» → **«Симулировать посещение ГЭС-2»** (no GPS permission).
3. Confirm purpose → success labeled **DEMO** / not real presence.
4. Portrait/stats refresh; canvas reacts via prior purpose/activity in ARTIFICIAL mode.
5. Dashboard: `demoSimulatedVisits` rises; **observedVisits** (real KPI) does **not**.

Do **not** present this as physical presence. Real «Я в ГЭС-2» and voluntary no-GPS paths stay available.

## Fallback without jury phones

- One laptop: `/app` in a narrow window (~390px) + `/canvas` fullscreen + `/dashboard` in another tab.
- Skip geo: use voluntary «Отметить посещение» — labeled lower evidence; still confirm purpose.
- Or enable demo check-in (above) when jury is off-site.
- Skip live import: show already-seeded 14-day scenario KPIs; mention inbox emulator.
- No LLM key: AI button returns **TEMPLATE** insights — say so.
- Public demo install: synthetic contacts only (`@example.invalid`).

## Screen-record tips

- Start on `/app` guest state; narrate activation.
- Split or cut to `/canvas` when favorite lands so revision/update is visible.
- Dashboard: hover KPI hints («≠ уникальные люди», «DEMO-поправка»).
- Do not show `.env`, Swagger with admin password, or browser storage with tokens beyond Basic prompt.

## Which KPIs change (honest)

| Action | Changes | Does **not** change |
|--------|---------|---------------------|
| Favorite / view | Canvas interactions; popular events; personal SVG | Counter entrances; unique physical visitors |
| Check-in (voluntary/geo) + confirmed purpose | Observed digital visits; evidence; visit goal / UNKNOWN | Raw counter; tickets; PURPOSE_SELECTED alone |
| Demo check-in (`DEMO_SIMULATED`) | Personal portrait visit count; `demoSimulatedVisits`; evidence breakdown | Real observedVisits / coverage / unique physical / presence confidence |
| Contact + MARKETING | CRM-reachable row | Public canvas (no email) |
| Sensor CSV import | Raw entrances; corrected estimate (if demo p); coverage denominator | Observed visits count |
| Ticket VALIDATED + linked visitor | Ticket event stats; may raise visit evidence / EVENT_ATTENDED once | Summing into counter entrances |
| CRM export | Download file only | Segment sizes |

## Edge lines to mention if asked

Reload cookie stays; geo deny → voluntary path; network blip → canvas keeps last frame; empty period → 0/«н/д» from SQL; unauthorized `/api/analytics` → 401; semantic activity dedupe + eventId idempotency prevent inflation.
