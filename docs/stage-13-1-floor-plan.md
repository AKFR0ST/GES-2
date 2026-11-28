# Stage 13.1 — Official floor plan on `/app`

Date: 2026-11-29 (Europe/Moscow). Branch: `feat/stage-13-1-floor-plan`.

## Approach

Embed **https://ges-2.org/floor-plan** in `FloorPlan` via iframe when framing is allowed; always expose deep links to official `#` anchors. Do not copy CDN SVGs (ToS). Do not invent geometry. No GPS marker on the map.

Fallback: if the embed times out / fails / user picks «Только ссылка», show deep-link panel only.

Under the map: `HomeCollectivePortrait` polls `/api/canvas` with existing `CollectiveCanvas` + button **Создать личный портрет** → `/app/portrait`. `/canvas/live` untouched.

## Files

| Path | Role |
|------|------|
| `frontend/src/components/FloorPlan.tsx` | Embed + floors/zones + fallback |
| `frontend/src/components/floorPlanZones.ts` | Official anchors / floor labels |
| `frontend/src/components/floorPlan.css` | Layout |
| `frontend/src/components/HomeCollectivePortrait.tsx` | Compact `/api/canvas` block |
| `frontend/src/pages/visitor/VisitorHomePage.tsx` | Wire sections after visit block |
| `frontend/e2e/floor-plan.spec.ts` | Load / responsive / fallback / live |

## Checks

```bash
cd frontend && npm test && npm run build
# with local demo stack:
npx playwright test e2e/floor-plan.spec.ts --project=desktop-chromium
```

## Limits

- No merge / no VPS deploy without explicit permission.
- Iframe policy may change on ges-2.org; deep link remains.
- Official site has no zoom/pan API — only its own scroll UX inside the frame.
