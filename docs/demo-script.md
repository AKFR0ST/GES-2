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
| 0:00 | `/app` guest | Catalog / today events **without** registration |
| 0:25 | Save portrait | Profile activates; cookie set; personal SVG changes after actions |
| 0:45 | Event → favorite / route | Portrait density/shapes update; say «computed from actions» |
| 1:05 | Open `/canvas` on second device/window | Collective frame polls ~2.5s; **no IDs/emails**; ARTIFICIAL label |
| 1:25 | «Я в ГЭС-2» | Prefer **voluntary** check-in if geo denied; say demo geofence / self-report — **coords not stored** |
| 1:45 | `/dashboard` login | Observed visit appears for Moscow day; KPIs from SQL |
| 2:10 | Segments + recommendations | Goals incl. UNKNOWN; top-3 events; sparse → honest general picks |
| 2:25 | Drop sensor CSV / re-import | Counter KPI rises; **idempotent** — no doubles on re-import |
| 2:40 | CSV CRM (consent only) | Export only email + MARKETING; `@example.invalid` in demo |
| 2:55 | Close | Limits: 1 profile×day visit; counters ≠ unique people; not production |

## Fallback without jury phones

- One laptop: `/app` in a narrow window (~390px) + `/canvas` fullscreen + `/dashboard` in another tab.
- Skip geo: use voluntary «отметить визит» — labeled lower evidence.
- Skip live import: show already-seeded 14-day scenario KPIs; mention inbox emulator.
- No LLM key: AI button returns **TEMPLATE** insights — say so.

## Screen-record tips

- Start on `/app` guest state; narrate activation.
- Split or cut to `/canvas` when favorite lands so revision/update is visible.
- Dashboard: hover KPI hints («≠ уникальные люди», «DEMO-поправка»).
- Do not show `.env`, Swagger with admin password, or browser storage with tokens beyond Basic prompt.

## Which KPIs change (honest)

| Action | Changes | Does **not** change |
|--------|---------|---------------------|
| Favorite / view | Canvas interactions; popular events; personal SVG | Counter entrances; unique physical visitors |
| Check-in (voluntary/geo) | Observed digital visits; evidence breakdown; goals if purpose set | Raw counter; tickets |
| Sensor CSV import | Raw entrances; corrected estimate (if demo p); coverage denominator | Observed visits count |
| Ticket VALIDATED + linked visitor | Ticket event stats; may raise visit evidence / EVENT_ATTENDED once | Summing into counter entrances |
| CRM export | Download file only | Segment sizes |

## Edge lines to mention if asked

Reload cookie stays; geo deny → voluntary path; network blip → canvas keeps last frame; empty period → 0/«н/д» from SQL; unauthorized `/api/analytics` → 401; event `eventId` idempotency prevents duplicate activities.
