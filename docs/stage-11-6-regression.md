# Stage 11.6 — Final regression fixes & Playwright verification

Branch: `cursor/stage-11-6-regression-2498`. **Do not merge / do not deploy** without explicit user permission.

## Fixes in this stage

| ID | Change |
|----|--------|
| BUG-09 | Interest transfer via event category + tags + action weights; pad &lt;3 personal matches with GENERAL + honest reasons; empty catalog note |
| BUG-12 | ActivityService + VisitService recover unique conflicts in a **new** transaction after PG abort (`TransactionalConflictRecovery`); Testcontainers IT |
| BUG-15 | Portrait CRM: hydrate after async load; dirty-guard vs background refresh; clear email fully; marketing status; edit/revoke/delete |
| Geo | Root cause: purpose-confirm hid voluntary after 500m GPS; alternate path during confirm; expire stale coords (60s); GPS error ≠ success |

## Prior fixes verified (not rewritten)

| ID | Status | Evidence |
|----|--------|----------|
| BUG-10 portrait saturation | Verify via unit tests | `portraitGenerator.test.ts` saturation mutate |
| BUG-11 canvas saturation | Verify via unit tests | `canvasGenerator.test.ts` saturation/revision |
| BUG-13 counters | Already on main (11.5) | `CounterAttributionIntegrationTest`, metrics docs |
| BUG-14 visit→canvas | Verify via e2e + unit | canvas dual-context composition assert |
| DEF-01 SVG height | Already fixed (11.3) | `Portrait.tsx` has no `height="auto"` attribute |
| DEF-02 favorite transform | Already fixed (11.3) | portrait e2e + unit regression |
| DEF-03 guest recs | Improved (BUG-09 + FE empty copy) | recommendations e2e + service pad/empty |
| UX-02 jargon | Already present | `labels.ts` `localizeVisitorMessage` |

## Commands

```bash
cd backend && ./mvnw test
cd frontend && npm ci && npm test && npm run build
# local/demo Playwright (sequential):
cd frontend && E2E_BASE_URL=http://127.0.0.1:5173 npm run test:e2e
# public VPS: sequential only, no data wipe
```

## QA artifact

`docs/stage-11-6-qa/GES2-QA-final.zip` (store path under Project Context).
