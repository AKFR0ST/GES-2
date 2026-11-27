# Metrics definitions

All marketer KPIs come from PostgreSQL aggregates for a Moscow calendar period (`Europe/Moscow` day bounds; DB timestamps UTC). The UI must not hardcode fake numbers. Demo/emulator corrections are labeled.

## Period

- Query: `from` / `to` inclusive Moscow dates.
- Empty period: counts are 0; ratios and estimates that need a denominator are null / «н/д» — not invented zeros for coverage.

## Counter entrances

| Field | Definition | Denominator / notes |
|-------|------------|---------------------|
| Raw counter entrances | `SUM(entrances)` of sensor intervals overlapping the period | **Not** unique people; intervals assumed non-overlapping per source |
| Missed-entry share `p` | From research calibration JSON when present | Demo file may set undercount `p` |
| Corrected estimate | Only if error nature is **undercount-only** and `0 ≤ p < 1`: `raw / (1 - p)` | Other natures → no formula |
| Sensitivity low/high | `raw/(1-pMax)` and `raw/(1-pMin)` when bounds exist | **Not** a confidence interval |
| DEMO mark | Emulator calibration → `demoCorrection=true` | Say DEMO aloud |

## Observed digital visits

| Field | Definition |
|-------|------------|
| Observed visits | Rows in `visits` with `visit_date` in period |
| Unique observed profiles | `COUNT(DISTINCT visitor_id)` |
| Repeat profiles share | Profiles with ≥2 distinct visit dates in period / unique profiles |
| Evidence breakdown | Counts by `SELF_REPORTED` / `PROBABLE_PRESENCE` / `TICKET_VALIDATED` |

**Rule:** one profile × one Moscow calendar date = **one** observed visit. Same-day repeats only raise evidence, never the visit count. Under-counts same-day physical re-entries.

## Unique physical visitors

`corrected_or_raw / avgVisitFrequency` **only** when a justified `avgVisitFrequency` is configured. Otherwise status «Недостаточно данных» — cookies and digital profiles are **not** substituted.

## Digital coverage

`observed digital visits / estimated flow` when a counter-based denominator exists. Null if no denominator. Values **>100%** are marked as anomaly, not clamped.

## Goals / JTBD

- Primary purpose bound to the visit (confirmed at check-in / seeded purpose).
- Empty purpose → **UNKNOWN**.
- Family composition is not a goal.
- Demo vocabulary (`ART`, `LEISURE`, `WORK`, `SOCIAL`, `EVENT`, `OTHER`, `UNKNOWN`) until case-owner data — API `demoVocabulary=true`.

## Tickets

Per `event_id`: REGISTERED / PURCHASED / VALIDATED / CANCELLED. Registration/purchase ≠ attendance. **Never** sum ticket counts with general counter entrances.

## Interest (QR / views)

Event views, artwork scans, QR-attributed views = digital interest / interactions, **not** zone load or physical presence.

## Dwell

Average of (ended_at − started_at) only when sample size ≥ `GES2_DWELL_MIN_SAMPLE` (default 5). Else unavailable.

## Segments & recommendations

- Segment size = unique observed profiles with that goal (overlap across goals possible).
- CRM-reachable = voluntary email + active MARKETING consent (counted separately).
- Recommendations: top current catalog events from interest signals; sparse data → honest general picks, not invented personalization.

## CRM CSV

Columns: `email,segments,marketing_consent_updated_at`. Only voluntary email + granted MARKETING. Withdrawn consent excludes the row. Demo contacts use `@example.invalid`.

## Format substitution (UI)

| API null / missing | UI |
|--------------------|----|
| numeric null | `н/д` |
| share null | `н/д` |
| unique physical unavailable | status text (e.g. «Недостаточно данных») |
| empty popular events | «Нет данных за период.» |
| canvas `estimatedTotalVisits` null | omit / not shown as physical visits |

## What must not be mixed

Do **not** add counter entrances + tickets + digital visits into one “total attendance” number. Do **not** treat QR, GPS, or site open as guaranteed physical presence.
