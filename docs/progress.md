# Progress — Stage 8 (defense prep) + VPS packaging

## P0 readiness (must for defense)

| Item | Status |
|------|--------|
| FE/BE build + unit/integration tests | Pass when re-run on packaging PR (`./mvnw test`, `npm test`, `npm run build`) |
| Demo profile + ARTIFICIAL canvas label | Ready (`SPRING_PROFILES_ACTIVE=demo`) |
| Reproducible multi-day scenario (14d default, 7–30 clamp) | Ready — `ArtificialScenarioSeeder` |
| Marketer dashboard gated (Basic) | Ready — no public KPI leak |
| Visits / import / CRM / recommendations | Ready from Stages 5–6 |
| Cookie SameSite=Lax + Secure flag when HTTPS | Ready via `GES2_COOKIE_SECURE` |
| Same-origin mutation filter for cookie POSTs | Ready |
| Docs: demo script, metrics, E2E checklist, README | Ready |
| Honest “not production / not certified” wording | Ready |
| VPS packaging (compose/nginx/Actions/docs) | Ready in repo |
| Live VPS HTTPS (`ges2.95-56-251-100.sslip.io`) | Configured on host (Certbot + `GES2_COOKIE_SECURE=true`); see `docs/deployment.md` |

## P1 (nice for defense)

| Item | Status |
|------|--------|
| Live `docker compose up --build` + API smoke | **Blocker in this VM** — Docker CLI absent |
| Phone layout on real 360/390/430 devices | CSS breakpoints added; device not verified here |
| Live GigaChat | Optional; templates without key |
| Achievements (Stage 7 D) | Not shipped (not approved) |
| Figma / PDF / video | Team-owned — not created in this stage |
| Live VPS HTTPS | Done on host (sslip.io + Certbot); CI `VPS_*` secrets still optional for automated deploys |

## Done this stage

- Fix: visitor `/app` on bare-IP HTTP — `crypto.randomUUID` polyfill (`frontend/src/utils/uuid.ts`) for insecure contexts
- Artificial multi-day scenario seed (8 profiles: goals, repeats, UNKNOWN, `@example.invalid`, sensors, tickets)
- Safe local reload: `scripts/reload-demo-data.sh` + `GES2_DEMO_FORCE_RESEED` (no public reset API)
- Sample CSVs `sensors-14d.csv` / `tickets-14d.csv`; samples use real demo event ids
- Layout tweaks for 360/390/430 + desktop/projection; empty-period + DEMO banners on dashboard
- Docs: `docs/demo-script.md`, `docs/metrics.md`, `docs/e2e-checklist.md`, README Stage 8
- **VPS packaging:** `docker-compose.vps.yml`, `.env.vps.example`, `deploy/nginx/ges2.conf`, `docs/deployment.md`, `.github/workflows/deploy.yml`; backend image healthcheck curl; README + progress updated; old `docker-compose.vps.example.yml` removed

## Changed files (high level)

- Backend: `ArtificialScenarioSeeder`, `Ges2Properties.Seed` scenario flags, AppMeta setter, delete helpers, test; Dockerfile curl for healthchecks
- Frontend: responsive CSS, dashboard DEMO/empty-period UX
- `demo-data/samples/*`, `scripts/reload-demo-data.sh`, docs/*, README, `.env.example`
- VPS: `docker-compose.vps.yml`, `.env.vps.example`, `deploy/nginx/ges2.conf`, `docs/deployment.md`, `.github/workflows/deploy.yml`, `.gitignore`

## Run / check commands

```bash
cd backend && ./mvnw test
cd frontend && npm install && npm test && npm run build
cp .env.example .env
# preferred local defense stack:
SPRING_PROFILES_ACTIVE=demo docker compose up --build
./scripts/reload-demo-data.sh --yes   # local wipe+reseed only
# VPS (on server — see docs/deployment.md):
# docker compose -f docker-compose.vps.yml --env-file .env.vps up -d --build
```

## Checks actually run (this agent)

- `./mvnw test` / `npm test` / `npm run build` — re-run on packaging changes (see PR checks)
- `docker compose` (local or VPS) — **not run** (Docker unavailable in agent VM)
- SSH to `95.56.251.100` — **not run** → do **not** claim VPS live
- Real-device layout / two-browser / geo — **not verified on device**

## Limits (say in defense)

- Prototype, not production; no legal certification claim
- Demo/ARTIFICIAL data ≠ live GES-2 feeds or real people
- 1 observed digital visit per profile per Moscow day
- Counters ≠ unique people; do not sum counters+tickets+digital
- Demo geofence is configurable fiction until survey
- GPS coords never stored/logged; voluntary check-in is weaker evidence
- Unique physical visitors need justified frequency — else unavailable
- Prefer HTTPS name over bare-IP HTTP; mobile geo still needs device check

## Open blockers / questions

1. **Docker absent** in agent VM — compose smoke deferred
2. **CI `VPS_*` secrets / deploy key** — optional for automated pull+rebuild; HTTPS live independently
3. Whether jury Wi‑Fi / mobile browsers allow geo / Web Share over the sslip HTTPS name
