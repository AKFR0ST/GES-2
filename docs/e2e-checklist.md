# End-to-end scenario checklist (Stage 8)

Mark each row during defense prep. Fix real gaps in code; do not hide failing tests.

## Happy path

| # | Step | Expected | Status |
|---|------|----------|--------|
| 1 | Guest opens `/app` catalog | Events without profile/registration | |
| 2 | Activate portrait | HttpOnly `GES2_VISITOR_ID`; PERSONALIZATION granted | |
| 3 | Event / route / favorite | Activity accepted; personal SVG changes | |
| 4 | `/canvas` on another device | Aggregates update on poll; no visitorId/email | |
| 5 | Check-in | Voluntary or demo geofence (labeled); coords never stored | |
| 6 | Dashboard after check-in | Observed visit for Moscow today | |
| 7 | Import sensors/tickets | KPIs update; re-import idempotent (no doubles) | |
| 8 | Segments + recommendations | Goals/UNKNOWN; top-3 or honest sparse picks | |
| 9 | CRM CSV | Only consenting emails; demo `@example.invalid` | |

## Edge / failure

| # | Case | Expected | Status |
|---|------|----------|--------|
| A | Reload `/app` | Cookie session restored | |
| B | Geo deny / no HTTPS | Voluntary check-in offer; no crash | |
| C | No LLM / GigaChat off | Template insights; app works | |
| D | Temporary network loss | Canvas keeps last frame + error status | |
| E | Two browsers | Separate cookies/profiles; canvas shared aggregates | |
| F | Duplicate activity `eventId` | Idempotent — no double count | |
| G | Unauthorized analytics/CRM/import | 401 Basic | |
| H | Empty analytics period | 0 / «н/д» from SQL; empty-period banner | |
| I | Dashboard without auth | Login gate; no KPI leak | |
| J | Same-origin mutation without Origin mismatch | Cross-site POST rejected (browser) | |

## Layout smoke

| Width | Visitor `/app` | Canvas | Dashboard |
|-------|----------------|--------|-----------|
| 360 | usable nav/buttons | fullscreen ok | scroll KPIs |
| 390 | usable | ok | ok |
| 430 | usable | ok | ok |
| Desktop | capped column | projection/fullscreen | wide hub |

## Demo data

| Check | Expected |
|-------|----------|
| `SPRING_PROFILES_ACTIVE=demo` | Canvas `dataMode=ARTIFICIAL`; scenario seed logged |
| 7–30 days sensors | `demo-scenario-counter` intervals present |
| Profiles | Different goals, repeats, UNKNOWN, `@example.invalid` |
| Reset | `scripts/reload-demo-data.sh --yes` or `GES2_DEMO_FORCE_RESEED=true` — **no** public reset API |

## Verification commands

```bash
cd backend && ./mvnw test
cd frontend && npm test && npm run build
cp .env.example .env && SPRING_PROFILES_ACTIVE=demo docker compose up --build
# API (via proxy): curl -s http://localhost/api/health
# Analytics: curl -u marketer:"$GES2_ADMIN_PASSWORD" "http://localhost/api/analytics?from=2026-11-20&to=2026-11-27"
```

If Docker is unavailable, document it as a blocker and still run Maven/npm checks.
