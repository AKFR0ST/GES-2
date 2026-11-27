# Progress — Stage 9 (bug fixes & UX polish)

## P0 readiness

| Item | Status |
|------|--------|
| BUG-01 Purpose bound on check-in | Fixed on `fix/stage-9-ux-polish` |
| BUG-02 Portrait layered actions | Fixed |
| BUG-03 Visitor recommendations API + «Для вас» | Fixed |
| BUG-04 EVENT_ATTENDED weights / category / popular | Fixed |
| BUG-05 CRM contact UI + `PUT /api/visitor/contact` | Fixed |
| BUG-06 Canvas saturation mutations | Fixed |
| UX-01 Visitor RU localization / home order | Fixed |
| BUG-07 Activity semantic dedupe | Fixed |
| BUG-08 Counter overlap reject + day attribution | Fixed |
| FE/BE tests + build | Pass (`./mvnw test` 60; `npm test` 22; `npm run build`) |
| Docs: stage-9-bug-fixes, metrics, e2e, demo, README | Updated |
| VPS deploy / merge | **Not done** — awaiting permission |

## P1

| Item | Status |
|------|--------|
| Live docker compose smoke | **Blocker in agent VM** — Docker CLI absent |
| Two real browser profiles E2E | API covered; manual UI pending redeploy |
| Phone 360/390/430 device check | CSS kept; device not verified here |

## Done this stage

- Purpose confirm on geo/voluntary check-in; highlight + «Не хочу указывать»
- Layered portrait generator + action-only tests
- `GET /api/visitor/recommendations`; marketer path unchanged
- ActionWeights hierarchy with EVENT_ATTENDED=5; ticket-id attendance dedupe
- Portrait CRM contact block; atomic contact+consent API
- Canvas revision mutations at saturation; sensor-only ambient
- Visitor UI Russian labels; home section order
- Activity inflation caps; canvas favorite current-state
- Sensor overlap rejection; canvas day start attribution
- Regression: `Stage9BugFixesIntegrationTest`, portrait/canvas unit tests

## Run / check commands

```bash
cd backend && ./mvnw test
cd frontend && npm ci && npm test && npm run build
# after human redeploy only:
# curl -s https://ges2…/api/health
```

## Checks actually run (this agent)

- `./mvnw test` — 60 pass
- `npm test` — 22 pass; `npm run build` — OK
- `docker compose` — **not run**
- Live VPS — **not touched** (no deploy)

## Limits

- Prototype; demo ≠ live GES-2
- Purpose without check-in ≠ observed visit
- Email unverified; no mail send
- Catalog has no `endsAt` — recommendations use `startsAt >= now`
