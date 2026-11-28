# Progress — Stage 11.2 (visitor UX / UI redesign)

## P0 readiness

| Item | Status |
|------|--------|
| Home hero: headline + compact portrait + CTA in first viewport | Done |
| Quick actions → existing routes (today / routes / visit / canvas) | Done |
| Single visitor nav (bottom): Главная · Афиша · Портрет · Избранное | Done |
| Dashboard removed from public visitor nav (URL kept) | Done |
| Compact afisha cards + geometric marks (no fake photos) | Done |
| «Для вас» curation tone; strip internal tags in FE copy | Done |
| Unified «Мой визит» purpose → check-in → result (+ demo sim) | Done |
| Tech jargon moved out of visitor copy | Done |
| Playwright hero CTA in-viewport + FE unit/build | See checks |
| PR | Open — do not merge/deploy from this worker |
| VPS deploy | **Not done** — awaiting merge |

## Done this stage

- Compact GES-2 header on `/app`; bottom `AppNav`; no double top+app nav
- Hero copy: «Каждый визит оставляет след» / interests→art; CTA guest «Создать мой портрет», activated «Мой портрет» / «Продолжить портрет»
- Visit flow as sequential steps with Stage 11.1 demo button when capability on
- Event cards compact; Syne + Manrope B/W typography; geometric accents
- `sanitizeRecommendationReason` / `publicEventTags` for visitor-facing copy
- E2E `hero-cta.spec.ts` asserts CTA fully inside 360/390/430 viewports

## Run / check commands

```bash
cd frontend && npm ci && npm test && npm run build
# optional live e2e (against local preview or E2E_BASE_URL):
# npx playwright install chromium
# E2E_BASE_URL=http://127.0.0.1:4173 npm run test:e2e -- --project=desktop-chromium e2e/hero-cta.spec.ts
```

## Checks actually run (this agent)

- `npm test` / `npm run build` — see PR summary
- Playwright hero CTA — against local preview after build
- Live VPS — **not deployed** from this worker

## Limits

- Backend recommendation strings may still contain tags; FE sanitizes for display
- Designer mockups were not in repo/store — kept existing B/W geometric system
- No VPS / secrets changes from this worker
