# End-to-end scenario checklist (Stage 9)

Mark each row during defense prep. Fix real gaps in code; do not hide failing tests.

## Happy path

| # | Step | Expected | Status |
|---|------|----------|--------|
| 1 | Guest opens `/app` catalog | Events without profile; can browse «Сегодня»; hero CTA in first viewport (360/390/430) | API OK; Stage 11.2 Playwright `hero-cta` |
| 2 | «Создать мой портрет» | HttpOnly cookie; PERSONALIZATION granted | Covered by integration tests |
| 3 | Цель / маршрут / favorite | Activity accepted; personal SVG changes (incl. empty categories) | Unit + API |
| 4 | «Для вас» | Cookie recommendations; guest → general | API tested |
| 5 | `/canvas` on another device | Aggregates update on revision poll; no visitorId/email | API tested; UI manual |
| 5b | `/canvas/live` projector mode | Art + title + date + participants + QR; no admin chrome; offline keeps frame | Stage 11.4 Playwright |
| 6 | Check-in + purpose ART | Visit purpose ART; coords never stored | API tested |
| 6b | Demo check-in (no GPS) | `DEMO_SIMULATED`; capability on; labeled demo | Stage 11.1 API + Playwright |
| 7 | Same-day re-check-in | No extra visit; purpose can refine | API tested |
| 8 | Dashboard after check-in | Observed visit for Moscow today + goal; demoSimulated separate | API tested |
| 9 | Import sensors/tickets | KPIs update; overlap rejected; re-import idempotent | Unit + prior integration |
| 10 | Segments + marketer recommendations | Goals/UNKNOWN; top-3; marketer Basic unchanged | Prior + Stage 9 |
| 11 | Contact + CRM CSV | Only consenting emails; revoke removes next export | API contact + prior CRM |
| 12 | Save / poster portrait | Portrait persists; poster still works | Build OK; poster manual |

## Edge / failure

| # | Case | Expected | Status |
|---|------|----------|--------|
| A | Reload `/app` | Cookie session restored | Prior |
| B | Geo deny / no HTTPS | Voluntary «Отметить посещение»; no crash | Code path present; device manual |
| B2 | Demo check-in flag off / non-demo | 403; button hidden via capabilities | Stage 11.1 API |
| C | No LLM / GigaChat off | Template insights; app works | Prior |
| D | Temporary network loss | Canvas keeps last frame + error status | Prior FE |
| E | Two browsers | Separate cookies; different «Для вас»; canvas shared | API separate cookies; UI manual |
| F | Duplicate activity / VIEW spam | Semantic dedupe — no double count | Stage 9 API |
| G | Unauthorized analytics/CRM/import | 401 Basic | Prior |
| H | Empty analytics period | 0 / «н/д» from SQL; empty-period banner | Prior |
| I | Dashboard without auth | Login gate; no KPI leak | Prior |
| J | Same-origin mutation without Origin mismatch | Cross-site POST/PUT rejected | Filter covers `/api/visitor` |
| K | Client EVENT_ATTENDED | Rejected `illegal_activity_type` | Prior + Stage 9 |
| L | Purpose without check-in | No observed visit inflation | Stage 9 API |
| M | Personalization revoke | Recommendations → general; trail cleared | Stage 9 API |

## Layout smoke

| Width | Visitor `/app` | Canvas | Dashboard |
|-------|----------------|--------|-----------|
| 360 | usable nav/buttons (manual) | fullscreen ok | scroll KPIs |
| 390 | usable (manual) | ok | ok |
| 430 | usable (manual) | ok | ok |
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
cd frontend && npm ci && npm test && npm run build
cp .env.example .env && SPRING_PROFILES_ACTIVE=demo docker compose up --build
# API (via proxy): curl -s http://localhost/api/health
# Visitor recs: curl -s -b cookies.txt http://localhost/api/visitor/recommendations
# Analytics: curl -u marketer:"$GES2_ADMIN_PASSWORD" "http://localhost/api/analytics?from=2026-11-20&to=2026-11-27"
```

If Docker is unavailable, document it as a blocker and still run Maven/npm checks.

## Agent run notes (Stage 9)

- `./mvnw test` — **passed** (60)
- `npm test` / `npm run build` — **passed**
- Docker compose / live VPS redeploy / real dual-browser UI — **not run**
