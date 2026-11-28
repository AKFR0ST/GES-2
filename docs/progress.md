# Progress — Stage 11.3 (generative art engine)

## P0 readiness

| Item | Status |
|------|--------|
| DEF-01 SVG `height="auto"` removed (CSS + viewBox only) | Done |
| DEF-02 favorite after route changes SVG structure | Done (generator mutate + stats epoch + e2e wait) |
| Composition rules (dominant/accent/hatch/asymmetry) | Done — `portraitRules.ts` replaceable |
| Saturation: mutate at layer/global caps | Done |
| Animation 400–900ms + prefers-reduced-motion | Done |
| PNG poster framing (title/date/GES-2, margins, DEMO) | Done |
| Unit tests (guest→favorite→cap→reload) | Done |
| Evolution screenshots (≥5) | Store `docs/stage-11-3-art/` |
| PR | Open — do not merge |
| VPS deploy | **Not done** — this worker must not deploy |

## Done this stage

- Art model: composition guides, filled+outline, stroke variety, hatch/dots textures, intersections via layered draw order
- Data→form mapping kept in rules (exhibitions/rect, performances/line, games/dots, workshops/hatch, tours/arrow, routes/arrows, visits/rects, attended/major mutate)
- Favorite always adds `fav-*` accents **and** mutates existing geometry (DEF-02)
- `VisitorContext` stats epoch guard against stale overlapping `getVisitorStats` responses
- Portrait `data-portrait-revision` for e2e structural waits; e2e asserts `#fav-*` after favorite

## Run / check commands

```bash
cd frontend && npm ci && npm test && npm run build
# optional live e2e:
# npx playwright install chromium
# E2E_BASE_URL=https://ges2.95-56-251-100.sslip.io npm run test:e2e -- --project=desktop-chromium e2e/portrait.spec.ts
```

## Checks actually run (this agent)

- `npm test` — 31 pass
- `npm run build` — OK
- Chromium evolution screenshots → agent store `docs/stage-11-3-art/`
- WebKit — host deps unavailable in this VM
- Live VPS — **not deployed** from this worker

## Limits

- Temporary art rules in `portraitRules.ts` — designer-replaceable; no designer mockups found in repo
- DEMO_SIMULATED affects portrait via `visits` count (same as other digital visits); poster DEMO label is opt-in via `demoLabeled`
- No backend/schema change
- No VPS / secrets changes from this worker
