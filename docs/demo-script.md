# Demo script — defense (~3 minutes)

Prototype «Живой портрет ГЭС-2». Data may be **ARTIFICIAL / DEMO** — say so out loud. Do not claim production-ready, legal certification, or live venue feeds.

Stage 12 focus: simpler visitor app — home without portrait noise; empty canvas until first action; one visit button.

## Prep (before the jury)

1. `cp .env.example .env` → set a non-default `GES2_ADMIN_PASSWORD`.
2. `SPRING_PROFILES_ACTIVE=demo` and `GES2_DEMO_CHECKIN_ENABLED=true`, then `docker compose up --build` (or local backend + `npm run dev`).
3. Confirm: `/app` (header shows «Демонстрационный режим»), `/canvas/live`, `/dashboard` (Basic auth).
4. Marketer password ready; second browser/window for canvas; phone on same Wi‑Fi/HTTPS.
5. Optional: copy `demo-data/samples/sensors-demo.csv` → `demo-data/inbox/` for a live import bump.

## 3-minute happy path

| Time | Action | What to show |
|------|--------|----------------|
| 0:00 | `/app` guest | «Сегодня» / афиша **without** registration; **no** personal SVG on home |
| 0:20 | «Включить персонализацию» | Profile activates; button leaves home |
| 0:35 | Tab «Портрет» | **Empty white canvas** |
| 0:50 | Афиша → heart favorite | Portrait gains first marks; no success toast |
| 1:05 | Цель (optional) → «Отметить посещение» | Demo path: **no GPS prompt**; status «Посещение отмечено» |
| 1:25 | Portrait again | Composition grew; Save / Share if non-empty |
| 1:40 | `/canvas/live` on projector | Collective frame reacts; **no** in-app canvas tab |
| 2:00 | `/dashboard` login | Demo KPIs labeled; `DEMO_SIMULATED` ≠ real observedVisits |
| 2:20 | Portrait → Настройки | Revoke personalization available; no new email form |
| 2:40 | Sensor CSV / segments (optional) | Counters / marketer tools unchanged |
| 2:55 | Close | Limits: 1 profile×day; counters ≠ unique people; not production |

## Jury outside GES-2 (demo check-in)

Requires `SPRING_PROFILES_ACTIVE=demo` **and** `GES2_DEMO_CHECKIN_ENABLED=true`. Capability: `GET /api/capabilities` → `demoCheckInEnabled`.

1. Phone on `/app` → «Включить персонализацию».
2. Optional purpose → **«Отметить посещение»** (single button; GPS not requested).
3. Confirm purpose if prompted → compact «Посещение отмечено».
4. Portrait develops; `/canvas/live` updates via aggregates.
5. Dashboard: `demoSimulatedVisits` rises; real operational KPIs do **not**.

Do **not** present this as physical presence. When the flag is off, the same button uses real geolocation / voluntary alternate.

## Fallback without jury phones

- One laptop: `/app` narrow (~390px) + `/canvas/live` fullscreen + `/dashboard`.
- Skip geo: voluntary «Отметить посещение» when capability off.
- Skip live import: show seeded scenario KPIs.
- No LLM key: AI button returns **TEMPLATE** insights — say so.

## Which KPIs change (honest)

| Action | Changes | Does **not** change |
|--------|---------|---------------------|
| Favorite / view | Canvas interactions; popular events; personal SVG | Counter entrances; unique physical visitors |
| Check-in + confirmed purpose | Observed digital visits; evidence; visit goal | Raw counter; tickets alone |
| Demo check-in (`DEMO_SIMULATED`) | Portrait visits; `demoSimulatedVisits` | Real observedVisits / coverage |
| Prior contact + MARKETING (settings) | CRM-reachable row | Public canvas |
| Sensor CSV import | Raw entrances; corrected estimate | Observed visits count |

## Edge lines

Reload cookie stays; geo deny → voluntary path; personalization revoke clears client portrait cache; recommendations API exists but is hidden from visitor UI (Stage 12).
