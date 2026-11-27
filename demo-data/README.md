# Demo data emulators (not live venue feeds)

All files here are **clearly labeled emulators** for the hackathon prototype.

| Path | Role |
|------|------|
| `inbox/` | Drop CSV here for `@Scheduled` import (`sensors-*.csv`, `tickets-*.csv`) |
| `processed/` | Successfully imported files are moved here |
| `error/` | Failed / unrecognized files |
| `samples/` | Example CSVs — copy into `inbox/` to try import |
| `research/calibration.json` | Aggregate research/calibration params only — never personal events |

## Sensors CSV

```text
external_id,interval_start,interval_end,entrances,exits
```

Intervals per source are assumed non-overlapping for entrance totals. Re-import upserts by `(source, external_id)` and does not double-count.

**One observed digital visit date ≠ counter entrance count** — do not equate them.

## Tickets CSV

```text
external_ticket_id,event_id,status,occurred_at,visitor_ref
```

- `status`: `REGISTERED` | `PURCHASED` | `VALIDATED` | `CANCELLED`
- `visitor_ref` (optional): **pre-verified mapping to an internal visitor UUID** in demo data — not an arbitrary CRM id
- Without a trusted link, tickets stay for event stats only
- Only `VALIDATED` + known link may create/update an observed visit + `EVENT_ATTENDED` once
- Registration / purchase alone ≠ physical attendance

## Protected API

Marketer Basic auth:

- `POST /api/import/sensors` (`text/plain` CSV body)
- `POST /api/import/tickets` (`text/plain` CSV body)
- `GET /api/import/research-calibration`
