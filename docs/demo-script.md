# Demo script — defense (~3 minutes)

Prototype «Живой портрет ГЭС-2». Data may be **ARTIFICIAL / DEMO** — say so out loud. Do not claim production-ready, legal certification, or live venue feeds.

Stage 13.2 focus: map home, 3-tab nav, temporary portrait, voluntary profile save (browser-bound).

## Prep (before the jury)

1. `cp .env.example .env` → set a non-default `GES2_ADMIN_PASSWORD`.
2. `SPRING_PROFILES_ACTIVE=demo` and `GES2_DEMO_CHECKIN_ENABLED=true`, then `docker compose up --build` (or local backend + `npm run dev`).
3. Confirm: `/app` (header shows «Демонстрационный режим»), `/canvas/live`, `/dashboard` (Basic auth).
4. Marketer password ready; second browser/window for canvas; phone on same Wi‑Fi/HTTPS.
5. Optional: copy `demo-data/samples/sensors-demo.csv` → `demo-data/inbox/` for a live import bump.

## 3-minute happy path

| Time | Action | What to show |
|------|--------|----------------|
| 0:00 | `/app` guest | Floor plan + афиша links; nav **Карта / Афиша / Профиль**; no fake login |
| 0:20 | Collective block → «Создать личный портрет» | Opens `/app/profile`; empty white canvas |
| 0:35 | «Включить персонализацию» | TEMPORARY cookie profile; UUID preserved later |
| 0:50 | Афиша → heart favorite | Soft prompt «Сохраните профиль»; portrait gains marks |
| 1:05 | «Сохранить профиль» modal | Familiarity + email `…@example.invalid` + ПДн consent |
| 1:20 | Linked profile | Favorites / visits / stats sections appear |
| 1:35 | Карта → «Отметить посещение» | Demo path: **no GPS**; status «Посещение отмечено» |
| 1:50 | `/canvas/live` on projector | Collective frame; not in visitor nav |
| 2:10 | `/dashboard` | Familiarity + TEMPORARY→LINKED funnel (cookie cohorts) |
| 2:30 | Profile settings | Revoke personalization / delete contact |
| 2:50 | Close | Limits: browser-bound; no cross-device; not production |

## Jury outside GES-2 (demo check-in)

Requires `SPRING_PROFILES_ACTIVE=demo` **and** `GES2_DEMO_CHECKIN_ENABLED=true`. Capability: `GET /api/capabilities` → `demoCheckInEnabled`.

1. Phone on `/app` → enable personalization (profile or home CTA).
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
| Link profile | LINKED count; familiarity; CRM only if MARKETING later | Public canvas identifiers |
| Sensor CSV import | Raw entrances; corrected estimate | Observed visits count |

## Edge lines

- Soft prompt is optional — map and афиша stay usable without LINKED.
- Deleting contact unlinks but keeps the same UUID/seed.
