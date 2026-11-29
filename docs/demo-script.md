# Demo script — defense (~3 minutes)

Prototype «Живой портрет ГЭС-2». Data may be **ARTIFICIAL / DEMO** — say so out loud. Do not claim production-ready, legal certification, or live venue feeds.

Exact dual-context sequence verified in Stage 13.3 (`e2e/defense-journey.spec.ts`).

## Prep (before the jury)

1. `cp .env.example .env` → set a non-default `GES2_ADMIN_PASSWORD`.
2. `SPRING_PROFILES_ACTIVE=demo` and `GES2_DEMO_CHECKIN_ENABLED=true`, then `docker compose up --build` (or local backend + `npm run dev`).
3. Confirm: `/app` (header shows «Демонстрационный режим»), `/canvas/live`, `/dashboard` (Basic auth).
4. Marketer password ready; **second browser/window for canvas**; phone on same Wi‑Fi/HTTPS.
5. Optional: copy `demo-data/samples/sensors-demo.csv` → `demo-data/inbox/` for a live import bump.

## Exact defense sequence (dual context)

**Context A (projector):** open `/canvas/live` and leave it polling.

**Context B (phone / narrow laptop):**

| Step | Action | What to show |
|------|--------|----------------|
| 1 | Open `/app` as a new visitor | Guest home; no fake login; nav **Карта / Афиша / Профиль** |
| 2 | Map | Official floor plan iframe **or** deep-link fallback |
| 3 | **Афиша** | Catalog without registration |
| 4 | **Профиль** | «Мой профиль» |
| 5 | Empty canvas | White portrait + hint until first action |
| 6 | «Включить персонализацию» | TEMPORARY cookie profile |
| 7 | Open an event | Event detail |
| 8 | Heart «В избранное» | Soft prompt optional; action saved |
| 9 | Profile portrait | Geometry changes (not empty) |
| 10 | «Сохранить профиль» | Link modal |
| 11 | Familiarity + email `…@example.invalid` | Synthetic contact only |
| 12 | ПДн consent checkbox | Required; not marketing |
| 13 | Submit | Modal closes → LINKED |
| 14 | Same UUID / seed / portrait | History not wiped |
| 15 | Profile → Избранное | Favorited event listed |
| 16 | Карта → «Отметить посещение» | Demo path: **no GPS** |
| 17 | Portrait after visit | Visits section / marks update |
| 18 | Glance at Context A | Collective canvas reacts via aggregates |
| 19 | `/dashboard` (Basic) | Familiarity + TEMPORARY→LINKED funnel; demo KPIs honest |
| 20 | Profile → «Сохранить» PNG | Personal poster download / share |

Close: browser-bound prototype; no cross-device; DEMO ≠ physical presence.

## Jury outside GES-2 (demo check-in)

Requires `SPRING_PROFILES_ACTIVE=demo` **and** `GES2_DEMO_CHECKIN_ENABLED=true`. Capability: `GET /api/capabilities` → `demoCheckInEnabled`.

1. Enable personalization.
2. «Отметить посещение» (single button; GPS not requested when demo gate is on).
3. Confirm purpose if prompted → «Посещение отмечено».
4. Portrait / canvas / `demoSimulatedVisits` move; real operational KPIs do **not**.

## Fallback without jury phones

- One laptop: `/app` ~390px + `/canvas/live` + `/dashboard`.
- Skip geo: demo or voluntary check-in.
- No LLM key: AI insights stay **TEMPLATE**.

## Which KPIs change (honest)

| Action | Changes | Does **not** change |
|--------|---------|---------------------|
| Favorite / view | Canvas interactions; personal SVG | Counter entrances; unique physical visitors |
| Check-in + purpose | Observed digital visits; evidence | Raw counter alone |
| Demo check-in (`DEMO_SIMULATED`) | Portrait visits; `demoSimulatedVisits` | Real observedVisits / coverage |
| Link profile | LINKED count; familiarity | Public canvas identifiers |
| Sensor CSV import | Raw entrances; corrected estimate | Observed visits count |

## Edge lines (Stage 13.3)

- Decline save («Позже»), invalid email, missing ПДн consent → stay TEMPORARY / modal stays.
- Geolocation denial OK on demo path.
- Repeat same-day visit stable; reload keeps cookie UUID.
- Email alone does **not** steal another browser’s history.
- Map embed failure → deep-link fallback.
- Revoke personalization / delete contact available in profile settings.
- No false «purchase confirmed» / «signed-in account» copy.
