# Stage 13.3 — Implemented feature list (verified)

Snapshot of what the defense prototype already exposes after Stages 13.1–13.2, verified in 13.3.

## Visitor `/app`

- 3-tab navigation: Карта / Афиша / Профиль  
- Official GES-2 floor plan embed with deep-link fallback  
- Guest catalog without registration  
- Voluntary personalization (TEMPORARY cookie profile)  
- Soft link prompts on favorite/register/ticket  
- Demo check-in without GPS when server gate is on  
- Collective portrait CTA → `/app/profile`  
- Compat redirects: `/app/portrait`, `/app/favorites` → profile  

## Profile

- Empty white canvas until first saved action  
- Personal SVG portrait from seed + activity  
- Save profile modal: familiarity + email + PERSONAL_DATA consent → LINKED  
- Linked sections: favorites, visits, attended events, stats, settings  
- PNG save / share when canvas non-empty  
- Consent revoke / delete contact  

## Public canvas

- `/canvas` and `/canvas/live` collective artwork (aggregates only)  
- Not linked from visitor chrome  

## Dashboard

- Basic-auth marketer hub  
- Stage 13.2 familiarity distribution + TEMPORARY→LINKED funnel  
- Demo vs real KPI honesty labels  

## Explicitly not implemented (prospects)

- Full auth / magic link / cross-device restore  
- Real ticket commerce  
- Indoor navigation / personal recommendations UI  
- Production certification / live venue feeds  
