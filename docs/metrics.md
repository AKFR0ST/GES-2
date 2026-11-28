# Metrics definitions

All marketer KPIs come from PostgreSQL aggregates for a Moscow calendar period (`Europe/Moscow` day bounds; DB timestamps UTC). The UI must not hardcode fake numbers. Demo/emulator corrections are labeled.

## Period

- Query: `from` / `to` inclusive Moscow dates.
- Empty period: counts are 0; ratios and estimates that need a denominator are null / «н/д» — not invented zeros for coverage.

## Counter entrances (BUG-13)

| Field | Definition | Denominator / notes |
|-------|------------|---------------------|
| Raw counter entrances | `SUM(entrances)` of sensor intervals whose **Moscow start day** falls in the period | **Not** unique people |
| Day / period attribution | Whole interval attributed to the Moscow calendar day of `interval_start` | Same rule for dashboard period totals, daily series, and collective canvas |
| Adjacent periods | An interval is never counted fully in two adjacent periods | Spans that overlap a period but start outside it are excluded and reported as `intervalsAttributedOutsidePeriod` |
| Overlaps (same source) | New/updated overlapping intervals are **rejected** on import; legacy overlaps set `intervalOverlapDetected` and a quality caveat | Do not treat raw sum as clean unique entries |
| Multi-source | Sources may be summed with labels (`multiSourceUnmerged=true`) but **not** auto-merged as alternate measures of the same entrance | Unique-physical / coverage ratios withheld when linkage is unknown — no fake merged estimate |
| Missed readings | Days without sensor rows stay **null**, not 0 visitors | Period coverage quality: `FULL` / `PARTIAL` / `NONE` |
| Missed-entry share `p` | From research calibration JSON when present | Demo file may set undercount `p` |
| Corrected estimate | Only if error nature is **undercount-only** and `0 ≤ p < 1`: `raw / (1 - p)` | Other natures → no formula |
| Sensitivity low/high | `raw/(1-pMax)` and `raw/(1-pMin)` when bounds exist | **Not** a confidence interval |
| DEMO mark | Emulator calibration → `demoCorrection=true` | Say DEMO aloud |

**Attribution rule (documented prototype):** assign the whole interval to its start day everywhere (dashboard + canvas). Do not split multi-day intervals across days.

## Observed digital visits

| Field | Definition |
|-------|------------|
| Observed visits | Rows in `visits` with `visit_date` in period **excluding** `DEMO_SIMULATED` (real operational KPI) |
| Demo simulated visits | Rows with evidence `DEMO_SIMULATED` — Stage 11.1 jury simulation only; separate field `demoSimulatedVisits` |
| Unique observed profiles | `COUNT(DISTINCT visitor_id)` among non-demo observed visits |
| Repeat profiles share | Profiles with ≥2 distinct visit dates in period / unique profiles (non-demo only); UI shows numerator/denominator |
| Evidence breakdown | Counts by `DEMO_SIMULATED` / `SELF_REPORTED` / `PROBABLE_PRESENCE` / `TICKET_VALIDATED` |

**Rule:** one profile × one Moscow calendar date = **one** observed visit. Same-day repeats only raise evidence, never the visit count. Under-counts same-day physical re-entries.

**`DEMO_SIMULATED` honesty:** server-gated jury check-in (`demo` profile + `GES2_DEMO_CHECKIN_ENABLED`). Never counted as real physical presence; never raises real-presence confidence; does not inflate coverage / unique physical / segment operational KPIs. Demo visits still move demo analytics (`demoSimulatedVisits` + evidence breakdown). Say DEMO aloud. Label Stage 11.1 DEMO on the dashboard; do not mix into real-audience operational KPIs.

## Unique physical visitors

`corrected_or_raw / avgVisitFrequency` **only** when a justified `avgVisitFrequency` is configured **and** counter sources are not an unlinked multi-source sum. Otherwise status «Недостаточно данных» — cookies and digital profiles are **not** substituted.

## Digital coverage / reach

Prefer **comparable periods only**:

- Numerator: observed digital visits on days that also have counter attribution.
- Denominator: estimated flow on those same days (raw or corrected with the same factor as the period counter).
- `periodCoverageQuality`: `FULL` / `PARTIAL` / `NONE` (days with counter / days in period) — shown separately from the ratio.
- Partial coverage → status `PRELIMINARY` (or `ANOMALY` if &gt;100%). Do **not** silently compare full-period digital visits to physical flow for partially covered sensors.
- Null if no denominator. Values **&gt;100%** are marked as anomaly, not clamped.
- Multi-source without linkage → ratio unavailable (no fake merged denominator).

## Goals / JTBD

- Primary purpose bound to the visit only with explicit check-in confirmation (`confirmPurpose=true`).
- `PURPOSE_SELECTED` activities are **intent / digital interest**, not physical visit goals — do not present that sample as whole-audience JTBD.
- Empty / skipped purpose → **UNKNOWN**.
- Family composition is not a goal.
- Demo vocabulary (`ART`, `LEISURE`, `WORK`, `SOCIAL`, `EVENT`, `OTHER`, `UNKNOWN`) until case-owner data — API `demoVocabulary=true`.
- Denominator for goal distribution = observed visits in period (not digital purpose clicks).
- **`leisureShareAmongObserved`**: `LEISURE / observedVisits` — digital-sample share only; **never** present as whole physical audience share. UI must show denominator.
- **`unknownShareAmongObserved`**: `UNKNOWN / observedVisits` with explicit denominator.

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

Per segment (JTBD from visit-linked goals):

| Field | Meaning |
|-------|---------|
| name | Human-readable segment name |
| sizeUniqueProfiles | Observed digital audience size (unique profiles with that goal) |
| typicalInterests | Event tags when data exists; empty if none — **no invented demographics** |
| crmReachable | Voluntary email + active MARKETING consent (count only) |
| marketingAction | Possible marketing action |
| recommendedEvents | Suggested event types / formats |
| overlapNote | Transparent overlap: a profile may appear in multiple goals across days |

- Do **not** invent physical segment size from a tiny digital sample without a model.
- Marketer `GET /api/recommendations`: global recent activity ranking (Basic auth).
- Visitor `GET /api/visitor/recommendations`: cookie-scoped; sparse/guest/no PERSONALIZATION → non-personalized current lineup with honest Russian reasons.

## Auto-insights

Each insight has: **observation**, **numericBasis**, **dataLimitation**, **proposedAction**, optional **hypothesisCheck**.

- No invented causality; no growth claims without a comparable prior period; state small-sample limits.
- GigaChat may polish wording only — must not compute or invent metrics; `numericBasis` stays from SQL templates.
- Without credentials / on error → structured template fallback.

## CRM CSV

Columns: `email,segments,marketing_consent_updated_at`. Only voluntary email + granted MARKETING. Withdrawn consent excludes the row. Demo contacts use `@example.invalid`. Personal contacts are **not** shown on the shared defense dashboard screen.

## Auth

Basic Auth protects `/api/analytics/**`, `/api/recommendations`, `/api/crm/**`, `/api/import/**`. Password only on the server.

## Format substitution (UI)

| API null / missing | UI |
|--------------------|----|
| numeric null | `н/д` |
| share null | `н/д` |
| unique physical unavailable | status text (e.g. «Недостаточно данных») |
| empty popular events | «Нет данных за период.» |
| canvas `estimatedTotalVisits` null | omit / not shown as physical visits |
| canvas `observedDigitalVisits` 0 | show 0 / omit emphasis — never invent |
| every percentage | show explicit denominator |

## Collective canvas (`GET /api/canvas`)

| Field | Definition |
|-------|------------|
| `observedProfiles` | Unique digital profiles with voluntary saved activity that Moscow day (after small-group rules). **Live installation “участники” metric.** Not physical visitors, not sensor entrances. |
| `interactions` | Sum of published action buckets (aligned with suppression). |
| `observedDigitalVisits` | Rows in `visits` for that Moscow day. Includes `DEMO_SIMULATED` only when `dataMode=ARTIFICIAL`. Published as 0 when raw count is below the active small-group threshold. **Never summed** with `estimatedTotalVisits`. |
| `estimatedTotalVisits` | Sensor counter entrances for the day via **start-day attribution** (null when none). Separate physical-flow metric; aligned with dashboard BUG-13. |

## What must not be mixed

Do **not** add counter entrances + tickets + digital visits into one “total attendance” number. Do **not** treat QR, GPS, or site open as guaranteed physical presence. Do **not** present digital-sample leisure share as whole physical audience share.
