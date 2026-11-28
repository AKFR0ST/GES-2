# Progress — Stage 11.5 (marketing dashboard redesign)

## P0 readiness

| Item | Status |
|------|--------|
| Four-block `/dashboard` (attendance, insights, audience/segments, sources/CRM) | Done |
| KPIs with explicit percentage denominators; leisure as own metric | Done |
| Structured auto-insights (observation / basis / limit / action / hypothesis) | Done |
| BUG-13 start-day counter attribution (dashboard + canvas aligned) | Done |
| Digital reach on comparable days; period coverage quality separate | Done |
| DEMO_SIMULATED labeled; excluded from operational KPIs | Done |
| Basic Auth + CRM consent export unchanged | Done |
| `docs/metrics.md` updated | Done |
| PR | Open — do not merge |
| VPS deploy | **Not done** — this worker must not deploy |

## BUG-13 summary

Whole sensor interval → Moscow day of `interval_start` for period totals, daily series, and canvas. Adjacent periods never both take the full interval. Multi-source without linkage: labeled sum only; no fake merged unique/coverage estimate. Missing readings stay null.

## Run / check commands

```bash
cd backend && ./mvnw -q test
cd frontend && npm test && npm run build
```

## Limits

- No VPS deploy from this worker
- GigaChat polish optional (template fallback when unset)
- Physical unique visitors still need justified `avgVisitFrequency`
- Leisure / UNKNOWN shares are digital-sample only
