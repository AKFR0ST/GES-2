# Metrics definitions

All marketer KPIs come from PostgreSQL aggregates for a Moscow calendar period (`Europe/Moscow` day bounds; DB timestamps UTC). The UI must not hardcode fake numbers. Demo/emulator corrections are labeled.

## Period

- Query: `from` / `to` inclusive Moscow dates.
- Empty period: counts are 0; ratios and estimates that need a denominator are null / «н/д» — not invented zeros for coverage.

## Counter entrances

| Field | Definition | Denominator / notes |
|-------|------------|---------------------|
| Raw counter entrances | `SUM(entrances)` of sensor intervals overlapping the period | **Not** unique people |
| Overlaps (same source) | New/updated overlapping intervals are **rejected** on import; legacy overlaps set `intervalOverlapDetected` and a quality caveat | Do not treat raw sum as clean unique entries |
| Multi-source | Sources are summed but **not** auto-merged as alternate measures of the same entrance | Warning on import when &gt;1 source |
| Day attribution | Analytics day series **and** canvas daily entrances attribute to the Moscow day of interval **start** (avoids multi-day double-count) | Multi-day intervals are not split |
| Missed-entry share `p` | From research calibration JSON when present | Demo file may set undercount `p` |
| Corrected estimate | Only if error nature is **undercount-only** and `0 ≤ p < 1`: `raw / (1 - p)` | Other natures → no formula |
| Sensitivity low/high | `raw/(1-pMax)` and `raw/(1-pMin)` when bounds exist | **Not** a confidence interval |
| DEMO mark | Emulator calibration → `demoCorrection=true` | Say DEMO aloud |

## Observed digital visits

| Field | Definition |
|-------|------------|
| Observed visits | Rows in `visits` with `visit_date` in period **excluding** `DEMO_SIMULATED` (real operational KPI) |
| Demo simulated visits | Rows with evidence `DEMO_SIMULATED` — jury simulation only; separate field `demoSimulatedVisits` |
| Unique observed profiles | `COUNT(DISTINCT visitor_id)` among non-demo observed visits |
| Repeat profiles share | Profiles with ≥2 distinct visit dates in period / unique profiles (non-demo only) |
| Evidence breakdown | Counts by `DEMO_SIMULATED` / `SELF_REPORTED` / `PROBABLE_PRESENCE` / `TICKET_VALIDATED` |

**Rule:** one profile × one Moscow calendar date = **one** observed visit. Same-day repeats only raise evidence, never the visit count. Under-counts same-day physical re-entries.

**`DEMO_SIMULATED` honesty:** server-gated jury check-in (`demo` profile + `GES2_DEMO_CHECKIN_ENABLED`). Never counted as real physical presence; never raises real-presence confidence; does not inflate coverage / unique physical / segment operational KPIs. Say DEMO aloud.

## Unique physical visitors

`corrected_or_raw / avgVisitFrequency` **only** when a justified `avgVisitFrequency` is configured. Otherwise status «Недостаточно данных» — cookies and digital profiles are **not** substituted.

## Digital coverage

`observed digital visits / estimated flow` when a counter-based denominator exists. Null if no denominator. Values **>100%** are marked as anomaly, not clamped.

## Goals / JTBD

- Primary purpose bound to the visit only with explicit check-in confirmation (`confirmPurpose=true`).
- `PURPOSE_SELECTED` activities are **intent / digital interest**, not physical visit goals — do not present that sample as whole-audience JTBD.
- Empty / skipped purpose → **UNKNOWN**.
- Family composition is not a goal.
- Demo vocabulary (`ART`, `LEISURE`, `WORK`, `SOCIAL`, `EVENT`, `OTHER`, `UNKNOWN`) until case-owner data — API `demoVocabulary=true`.
- Denominator for goal distribution = observed visits in period (not digital purpose clicks).

## Tickets

Per `event_id`: REGISTERED / PURCHASED / VALIDATED / CANCELLED. Registration/purchase ≠ attendance. **Never** sum ticket counts with general counter entrances.

## Interest (QR / views)

Event views, artwork scans, QR-attributed views = digital interest / interactions, **not** zone load or physical presence.

### Activity inflation caps (Stage 9)

| Signal | Meaningful contribution rule |
|--------|------------------------------|
| EVENT_VIEWED | At most once per visitor+event per ~15 min window |
| EVENT_FAVORITED | Current membership state (personal stats + canvas day); toggle loops do not stack |
| EVENT_REGISTERED / PURCHASE_INTENT | At most one demo row per profile+event |
| ARTWORK_SCANNED | At most once per Moscow day per artwork |
| PURPOSE_SELECTED / ROUTE_SELECTED | On change (same value within window → duplicate) |
| EVENT_ATTENDED | Server/ticket only; dedupe by ticket source+external id |

Weights hierarchy for ranking: VIEW 1 &lt; FAVORITE 2 &lt; REGISTER/PURCHASE 3 &lt; ATTENDED 5.

## Dwell

Average of (ended_at − started_at) only when sample size ≥ `GES2_DWELL_MIN_SAMPLE` (default 5). Else unavailable.

## Segments & recommendations

- Segment size = unique observed profiles with that goal (overlap across goals possible).
- CRM-reachable = voluntary email + active MARKETING consent (counted separately).
- Marketer `GET /api/recommendations`: global recent activity ranking (Basic auth).
- Visitor `GET /api/visitor/recommendations`: cookie-scoped; sparse/guest/no PERSONALIZATION → non-personalized current lineup with honest Russian reasons.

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
| canvas `observedDigitalVisits` 0 | show 0 / omit emphasis — never invent |

## Collective canvas (`GET /api/canvas`)

| Field | Definition |
|-------|------------|
| `observedProfiles` | Unique digital profiles with voluntary saved activity that Moscow day (after small-group rules). **Live installation “участники” metric.** Not physical visitors, not sensor entrances. |
| `interactions` | Sum of published action buckets (aligned with suppression). |
| `observedDigitalVisits` | Rows in `visits` for that Moscow day. Includes `DEMO_SIMULATED` only when `dataMode=ARTIFICIAL`. Published as 0 when raw count is below the active small-group threshold. **Never summed** with `estimatedTotalVisits`. |
| `estimatedTotalVisits` | Sensor counter entrances for the day (null when none). Separate physical-flow metric. |

## What must not be mixed

Do **not** add counter entrances + tickets + digital visits into one “total attendance” number. Do **not** treat QR, GPS, or site open as guaranteed physical presence.
