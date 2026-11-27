# Progress — Stage 8 (defense prep)

## P0 readiness (must for defense)

| Item | Status |
|------|--------|
| FE/BE build + unit/integration tests | Pass in this agent run (`./mvnw test`, `npm test`, `npm run build`) |
| Demo profile + ARTIFICIAL canvas label | Ready (`SPRING_PROFILES_ACTIVE=demo`) |
| Reproducible multi-day scenario (14d default, 7–30 clamp) | Ready — `ArtificialScenarioSeeder` |
| Marketer dashboard gated (Basic) | Ready — no public KPI leak |
| Visits / import / CRM / recommendations | Ready from Stages 5–6 |
| Cookie SameSite=Lax + Secure flag when HTTPS | Ready via `GES2_COOKIE_SECURE` |
| Same-origin mutation filter for cookie POSTs | Ready |
| Docs: demo script, metrics, E2E checklist, README | Ready |
| Honest “not production / not certified” wording | Ready |

## P1 (nice for defense)

| Item | Status |
|------|--------|
| Live `docker compose up --build` + API smoke | **Blocker in this VM** — Docker CLI absent |
| Phone layout on real 360/390/430 devices | CSS breakpoints added; device not verified here |
| Live GigaChat | Optional; templates without key |
| Achievements (Stage 7 D) | Not shipped (not approved) |
| Figma / PDF / video | Team-owned — not created in this stage |

## Done this stage

- Artificial multi-day scenario seed (8 profiles: goals, repeats, UNKNOWN, `@example.invalid`, sensors, tickets)
- Safe local reload: `scripts/reload-demo-data.sh` + `GES2_DEMO_FORCE_RESEED` (no public reset API)
- Sample CSVs `sensors-14d.csv` / `tickets-14d.csv`; samples use real demo event ids
- Layout tweaks for 360/390/430 + desktop/projection; empty-period + DEMO banners on dashboard
- Docs: `docs/demo-script.md`, `docs/metrics.md`, `docs/e2e-checklist.md`, README Stage 8
- VPS notes: `docker-compose.vps.example.yml` (loopback FE; do not expose DB/backend)

## Changed files (high level)

- Backend: `ArtificialScenarioSeeder`, `Ges2Properties.Seed` scenario flags, AppMeta setter, delete helpers, test
- Frontend: responsive CSS, dashboard DEMO/empty-period UX
- `demo-data/samples/*`, `scripts/reload-demo-data.sh`, docs/*, README, `.env.example`, compose VPS example

## Run / check commands

```bash
cd backend && ./mvnw test
cd frontend && npm install && npm test && npm run build
cp .env.example .env
# preferred defense stack:
SPRING_PROFILES_ACTIVE=demo docker compose up --build
./scripts/reload-demo-data.sh --yes   # local wipe+reseed only
```

## Checks actually run (this agent)

- `./mvnw test` — **passed** (incl. `ArtificialScenarioSeederTest`)
- `npm test` — **passed** (13)
- `npm run build` — **passed**
- `docker compose up --build` — **not run** (Docker unavailable) → blocker for live compose/API smoke
- Real-device layout / two-browser / geo — **not verified on device**

## Limits (say in defense)

- Prototype, not production; no legal certification claim
- Demo/ARTIFICIAL data ≠ live GES-2 feeds or real people
- 1 observed digital visit per profile per Moscow day
- Counters ≠ unique people; do not sum counters+tickets+digital
- Demo geofence is configurable fiction until survey
- GPS coords never stored/logged; voluntary check-in is weaker evidence
- Unique physical visitors need justified frequency — else unavailable

## Open blockers / questions

1. **Docker absent** in Stage 8 agent VM — compose smoke deferred to an environment with Docker
2. Production domains / TLS / admin password / GigaChat keys — only from provided config (not committed)
3. Whether jury Wi‑Fi allows HTTPS for geo / Web Share
