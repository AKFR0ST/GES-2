# Progress — Stage 7

## Done

### A — Poster & sharing (shipped)
- Personal (`/app/portrait`) and collective (`/canvas`) PNG export via SVG → `XMLSerializer` → Canvas `toBlob`
- Caption: date (Europe/Moscow calendar) + «GES-2 — Живой портрет»; no contacts, visitor IDs, emails, or seeds on the poster
- Day poster on `/canvas` uses selected-day aggregates (`type=date` + poll `/api/canvas?date=`)
- Web Share API with PNG file when available; otherwise download; mobile limits documented in README
- Disable independently: `VITE_FEATURE_POSTER=false`

### B — PWA (shipped, minimal)
- `manifest.webmanifest`, monochrome icons, optional service worker (`public/sw.js`)
- Caches static assets only; **never** caches `/api/**`; does not offline-cache dashboard / personal server-data routes
- Install optional; no full offline, push, or background GPS
- `vite-plugin-pwa` skipped: peer range does not include Vite 8 — minimal SW instead
- Disable independently: `VITE_FEATURE_PWA=false`

### C — GigaChat (shipped, optional)
- Server client via env (`GES2_GIGACHAT_*`); `POST /api/analytics/insights` (marketer Basic only)
- Sends computed aggregates / sample sizes / quality / limits only — never email, IDs, raw events
- LLM writes 2–3 observations/hypotheses; does not invent facts; timeout/errors → template fallback
- TLS verification stays on (JVM default trust store)
- Without API key / `GES2_GIGACHAT_ENABLED=false` the app works with templates

### D — Achievements
- **Skipped** (not case-owner approved)

## Not changed
- Data model / Liquibase (no new entities)
- Core visitor → activity → canvas / analytics scenario

## Changed files (high level)

- Frontend: `src/poster/*`, `features.ts`, Portrait/Canvas pages, PWA (`public/sw.js`, manifest, icons), dashboard AI button, `nginx.conf`, `index.html`
- Backend: `Ges2Properties.GigaChat`, `GigaChatClient`, `AiInsightsService`, `POST /api/analytics/insights`, tests
- `README.md`, `docs/progress.md`, `.env.example`, `docker-compose.yml`

## Run / check commands

```bash
cd backend && ./mvnw test
cd frontend && npm install && npm test && npm run build
cp .env.example .env && docker compose up --build   # needs Docker daemon
```

## Checks

- `./mvnw test` — **passed** (incl. AiInsightsService + insights integration auth/template)
- `npm test` — **passed** (13 tests: prior + poster meta)
- `npm run build` — **passed**
- `docker compose up --build` — **not verified here**: Docker CLI unavailable in this agent VM
- Live GigaChat call — **not verified**: no auth key in environment (template path covered by tests)
- Mobile Web Share / PNG export on real iOS Safari — **not verified on device**; see README limits

## Limits

- Poster is current frame only — no archive, server render, or public profile link
- PWA is install-optional; HTTPS required for install prompts outside localhost; iOS Add to Home Screen quirks remain
- GigaChat may need Russian CA trust in some JVMs — keep TLS on; failures fall back to templates
- Achievements (D) not implemented

## Open questions

- Whether case-owner later wants achievements (D) and which unlock rules
- Production GigaChat scope (`PERS` vs `B2B`/`CORP`) and model name for the contest deploy
