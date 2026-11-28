# Stage 13.2 — Visitor profile, identity & navigation

## Summary

Three-tab visitor nav (Карта / Афиша / Профиль), server-derived `GUEST | TEMPORARY | LINKED` identity, voluntary `POST /api/visitor/link-profile`, soft save-profile prompts on event actions, linked cabinet sections, and optional dashboard familiarity/funnel metrics. No fake full auth; no merge/deploy in this stage.

## Feedback table

| Комментарий | Реализовано | Как | Ограничения |
|-------------|-------------|-----|-------------|
| На главной три раздела: карта, афиша, профиль | Да | Bottom nav → `/app`, `/app/events`, `/app/profile` | `/canvas` и `/dashboard` вне visitor nav |
| В профиле смотреть личный портрет без полной регистрации | Да | `ProfilePage` + Stage 12 empty canvas; TEMPORARY cookie UUID | Не cross-device |
| Предложить сохранить профиль | Да | CTA + modal «Сохраните свои впечатления» | Браузерная привязка; честный copy |
| При избранном / записи / билете — сохранить профиль | Да | Soft prompt + pending whitelist | Не после каждого повтора в сессии |
| Форма: знакомство, email, согласие на ПДн | Да | `FIRST_TIME\|RETURNING\|UNKNOWN`, email, `PERSONAL_DATA` off by default | Не 152-ФЗ compliance claim |
| После сохранения — избранное, посещения, статистика | Да (P1) | Linked sections + `GET /api/visitor/history` + stats | EVENT_ATTENDED только реальные attended |
| Общий портрет под картой + кнопка личного | Да | Stage 13.1 `FloorPlan` + `HomeCollectivePortrait` CTA → profile | `/canvas/live` не переписан |
| Полноценный вход по email / magic link | Нет (P2) | Документировано как перспектива | Не имитируется |

## API changes

| Method | Path | Notes |
|--------|------|-------|
| GET | `/api/visitor` | Response adds `status`, `familiarity`, `profileLinkedAt`; consents include `PERSONAL_DATA` |
| POST | `/api/visitor/link-profile` | Cookie-bound; transactional; no visitorId body; no MARKETING auto; idempotent |
| GET | `/api/visitor/history` | Cookie-bound visits + EVENT_ATTENDED |
| GET | `/api/analytics` | Adds `familiarity`, `linkFunnel` (P1) |

Liquibase: additive `005-visitor-profile-link.yaml` (`familiarity`, `profile_linked_at`).

## Honest gaps

- No email verification, magic link, or cross-device restore
- Legacy `PUT /api/visitor/contact` emails do **not** auto-LINKED
- Soft prompt is session-scoped dismiss, not a CRM nurture flow
- Dashboard funnel counts cookie profiles, not unique people

## Screenshots

- `docs/stage-13-2-app-map-w390.png`
- `docs/stage-13-2-profile-guest-w390.png`
- `docs/stage-13-2-link-modal-w390.png`

## Verification

```bash
cd backend && ./mvnw test
cd frontend && npm ci && npm test && npm run build
E2E_BASE_URL=http://127.0.0.1:5173 E2E_ADMIN_PASSWORD=test-admin-password \
  npx playwright test e2e/visitor-profile.spec.ts e2e/visitor.spec.ts e2e/floor-plan.spec.ts e2e/hero-cta.spec.ts \
  --project=desktop-chromium --project=mobile-390
```

Playwright local (2026-11-29 Europe/Moscow): 11 passed / 11 skipped / 0 failed.
