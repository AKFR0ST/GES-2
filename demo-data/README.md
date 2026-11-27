# Demo data emulators (not live venue feeds)

All files here are **clearly labeled emulators** for the hackathon prototype.

| Path | Role |
|------|------|
| `inbox/` | Drop CSV here for `@Scheduled` import (`sensors-*.csv`, `tickets-*.csv`) |
| `processed/` | Successfully imported files are moved here |
| `error/` | Failed / unrecognized files |
| `samples/` | Example CSVs — copy into `inbox/` to try import |
| `research/calibration.json` | Aggregate research/calibration params only — never personal events |

## Primary ARTIFICIAL scenario (recommended for defense)

With `SPRING_PROFILES_ACTIVE=demo` (or `GES2_DEMO_SCENARIO_ENABLED=true`), the backend seeds a **14-day** (configurable 7–30) scenario on startup:

- Source labels: `demo-scenario-counter`, `demo-scenario-tickets`
- Several observed profiles with different goals, repeats, UNKNOWN purpose, voluntary `@example.invalid` emails
- Coherent periods with `research/calibration.json`
- Canvas / quality flags stay **ARTIFICIAL / DEMO** — not physical visit claims

Idempotent via `app_meta.demo-scenario-version`. Local rewrite only:

```bash
GES2_DEMO_FORCE_RESEED=true   # purge+seed on next backend start
./scripts/reload-demo-data.sh --yes   # docker volume wipe + demo profile
```

There is **no** public HTTP reset endpoint.

## Sensors CSV

```text
external_id,interval_start,interval_end,entrances,exits
```

Intervals per source are assumed non-overlapping for entrance totals. Re-import upserts by `(source, external_id)` and does not double-count.

**One observed digital visit date ≠ counter entrance count** — do not equate them.

Samples: `samples/sensors-demo.csv` (short), `samples/sensors-14d.csv` (14 Moscow days ending 2026-11-27 — illustrative; prefer DB scenario for relative “today”).

## Tickets CSV

```text
external_ticket_id,event_id,status,occurred_at,visitor_ref
```

- `status`: `REGISTERED` | `PURCHASED` | `VALIDATED` | `CANCELLED`
- `event_id`: use catalog ids such as `demo-exh-light-grid`
- `visitor_ref` (optional): **pre-verified mapping to an internal visitor UUID** — not an arbitrary CRM id
- Without a trusted link, tickets stay for event stats only
- Only `VALIDATED` + known link may create/update an observed visit + `EVENT_ATTENDED` once

## Protected API

Marketer Basic auth:

- `POST /api/import/sensors` (`text/plain` CSV body)
- `POST /api/import/tickets` (`text/plain` CSV body)
- `GET /api/import/research-calibration`
