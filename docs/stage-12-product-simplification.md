# Stage 12 — Product simplification (team feedback)

Date: 2026-11-28 (Europe/Moscow). Branch: `feat/stage-12-product-simplification`.

## Team feedback → decisions

| # | Feedback theme | Product decision |
|---|----------------|------------------|
| 1 | Portrait dominates home | Remove personal SVG from `/app`; portrait only on `/app/portrait` |
| 2 | Guest already sees a finished artwork | Empty white canvas until first meaningful action |
| 3 | Too many success toasts / tech copy | Errors only in banner; hearts/buttons show state |
| 4 | «Демо / Симуляция» noise | One header label «Демонстрационный режим» |
| 5 | Geolocation multi-step friction | Compact Yandex-Maps-like locate → mark flow |
| 6 | Separate demo simulation block | One «Отметить посещение» via server capabilities |
| 7 | Personalization / revoke discoverability | Enable on home; revoke in Portrait settings |
| 8 | Contact form / CRM push on visitors | Form removed from visitor UI; backend kept |
| 9 | Routes, «Для вас», collective canvas links | Hidden from visitor UI; backends/routes kept |

## Removed from visitor UI

- Home hero portrait + «Создать мой портрет» marketing block
- Quick cards for routes / collective canvas
- Routes 15/30/60 and `demoRoutes.json` import on home
- «Для вас» recommendations section + client fetch
- Separate «Симулировать посещение ГЭС-2» panel
- Global success flashes («Добавлено в избранное», «Персонализация включена», …)
- Contact subscribe form on Portrait
- Demo-share / «К афише» / category stats on Portrait
- Dashboard links in visitor nav (unchanged — still none)

## Kept (backend / separate surfaces)

- `GET /api/visitor/recommendations`, `VisitorRecommendationService`
- `PUT /api/visitor/contact`, marketing consents, CRM export
- `POST /api/visits/demo-check-in`, `DEMO_SIMULATED`, `GES2_DEMO_CHECKIN_ENABLED`
- Historical `ROUTE_SELECTED` events / portrait layer
- `/canvas`, `/canvas/live`, Stage 11.3–11.6 generator/dashboard fixes
- Consents, cookie profile, favorites, visits, PNG export

## Geolocation / demo flow

- **Demo capability on:** one «Отметить посещение»; no GPS; uses `demo-check-in`.
- **Capability off:** «Определить местоположение» → browser Geolocation + app GEOLOCATION consent; voluntary alternate on deny/uncertain/stale (Stage 11.6).
- Purpose chips optional; not auto-carried into a later visit without a fresh choice.
- Compact status: «Посещение отмечено».

## Empty canvas

- `portraitRules.layers.baseElements = 0`
- Guests / new profiles / personalization-only → white canvas (thin frame only)
- First purpose / favorite / visit / etc. adds Stage 11.3 layers
- `Portrait.tsx` distinguishes uninitialized vs initialized-empty for enter animation
- `lastStatsPortraitRef` cleared on personalization revoke

## App structure (visitor)

1. **Главная** — visit block, personalization CTA, purpose, today, upcoming  
2. **Афиша** — catalog + heart favorites + register/ticket labels  
3. **Портрет** — canvas, save/share, settings (revoke personalization; existing-contact only)  
4. **Избранное** — selected events  

Separate: `/canvas/live`, `/canvas`, `/dashboard`.

## Future work (moved out of current UI)

- Building routes 15/30/60 after real floor plan / programme  
- Full personal cabinet + cross-device sync  
- Personal recommendations in visitor UI  
- Expanded CRM / voluntary contact capture UX  

## Tests

| Suite | Result |
|-------|--------|
| `./mvnw test` (backend) | Passed |
| `npm test` (frontend) | 38 passed |
| `npm run build` | OK |
| Playwright (local demo stack when available) | See `docs/progress.md` |

## Limits

- No merge / no VPS deploy without explicit Alex permission  
- No architecture rewrite; no new infra  
- Existing visitor history not wiped  
