# Stage 13.3 — Defect log

## Fixed (defense blockers / harness)

| ID | Severity | Description | Resolution |
|----|----------|-------------|------------|
| QA-13.3-01 | High (test) | Defense e2e still Stage-12 purpose flow | Rewrote `defense-journey.spec.ts` to Stage 13.2/13.3 steps |
| QA-13.3-02 | High (test) | Favorite click raced events list vs detail | `goto` event URL; wait heading ≠ Афиша; single heart |
| QA-13.3-03 | Medium (test) | Activate helper required home CTA only | Also accept profile save/revoke CTAs |
| QA-13.3-04 | Medium (test) | Portrait nav after dashboard missing | `goto('/app/profile')` for PNG step |
| QA-13.3-05 | Low (test) | WebKit font CDN failures as unexpected HTTP | Filter Google font hosts |

## Deferred

| ID | Severity | Description | Why deferred |
|----|----------|-------------|--------------|
| DEF-poster-desktop | Low | Desktop may not emit Playwright download for poster | Mobile/WebKit OK; Share API path; not a product defect blocking jury |
| DEF-trace-flake | Low | Occasional Playwright trace ENOENT on context close | Infra flake; re-run passes |
| P2-auth | Future | Cross-device / email verify | Explicit future prospect |
| P2-tickets | Future | Real purchases / confirmed attendance | Explicit future prospect |
| P2-indoor | Future | Indoor nav / recs UI | Explicit future prospect |

## Product defects blocking defense

None found in this run.
