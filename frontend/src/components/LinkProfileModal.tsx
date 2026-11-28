import { useEffect, useId, useRef, useState } from 'react'
import type { VisitorFamiliarity } from '../api/client'

const FAMILIARITY_OPTIONS: Array<{ value: VisitorFamiliarity; label: string }> = [
  { value: 'FIRST_TIME', label: 'Впервые' },
  { value: 'RETURNING', label: 'Уже бывал(а)' },
  { value: 'UNKNOWN', label: 'Не хочу указывать' },
]

type Props = {
  open: boolean
  saving: boolean
  onClose: () => void
  onSubmit: (input: {
    email: string
    familiarity: VisitorFamiliarity
    personalDataConsent: boolean
  }) => Promise<boolean>
}

function isValidEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim())
}

export function LinkProfileModal({ open, saving, onClose, onSubmit }: Props) {
  const titleId = useId()
  const emailId = useId()
  const consentId = useId()
  const firstFieldRef = useRef<HTMLInputElement | null>(null)
  const [email, setEmail] = useState('')
  const [familiarity, setFamiliarity] = useState<VisitorFamiliarity | null>(null)
  const [consent, setConsent] = useState(false)
  const [localError, setLocalError] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    setEmail('')
    setFamiliarity(null)
    setConsent(false)
    setLocalError(null)
    const timer = window.setTimeout(() => firstFieldRef.current?.focus(), 50)
    return () => window.clearTimeout(timer)
  }, [open])

  if (!open) return null

  async function submit() {
    setLocalError(null)
    if (!familiarity) {
      setLocalError('Выберите, знакомы ли вы с ГЭС-2.')
      return
    }
    if (!isValidEmail(email)) {
      setLocalError('Укажите корректный email.')
      return
    }
    if (!consent) {
      setLocalError('Нужно согласие на обработку персональных данных.')
      return
    }
    const ok = await onSubmit({
      email: email.trim(),
      familiarity,
      personalDataConsent: true,
    })
    if (ok) onClose()
  }

  return (
    <div className="modal-backdrop" role="presentation" data-testid="link-profile-modal">
      <div
        className="modal-sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        <h2 id={titleId}>Сохраните свои впечатления</h2>
        <p className="muted">
          В прототипе контакт привязывается к текущему профилю в этом браузере. Вход с других
          устройств появится в полной версии.
        </p>

        <fieldset className="link-familiarity">
          <legend>Знакомы ли вы с ГЭС-2?</legend>
          <div className="chip-grid" role="radiogroup" aria-label="Знакомство с ГЭС-2">
            {FAMILIARITY_OPTIONS.map((option) => (
              <button
                key={option.value}
                type="button"
                role="radio"
                aria-checked={familiarity === option.value}
                className={
                  familiarity === option.value ? 'btn btn-selected' : 'btn btn-secondary'
                }
                disabled={saving}
                data-testid={`familiarity-${option.value}`}
                onClick={() => setFamiliarity(option.value)}
              >
                {option.label}
              </button>
            ))}
          </div>
        </fieldset>

        <label className="field-label" htmlFor={emailId}>
          Email
        </label>
        <input
          ref={firstFieldRef}
          id={emailId}
          className="field-input"
          type="email"
          autoComplete="email"
          inputMode="email"
          value={email}
          disabled={saving}
          data-testid="link-profile-email"
          onChange={(e) => setEmail(e.target.value)}
        />

        <label className="consent-row" htmlFor={consentId}>
          <input
            id={consentId}
            type="checkbox"
            checked={consent}
            disabled={saving}
            data-testid="link-profile-consent"
            onChange={(e) => setConsent(e.target.checked)}
          />
          <span>
            Согласие на обработку персональных данных для сохранения профиля и истории в этом
            браузере. Это не согласие на маркетинг и не заявляет полное соответствие 152-ФЗ.
          </span>
        </label>

        {localError ? (
          <p className="muted" role="alert">
            {localError}
          </p>
        ) : null}

        <div className="actions modal-actions">
          <button
            type="button"
            className="btn"
            disabled={saving}
            data-testid="link-profile-submit"
            onClick={() => void submit()}
          >
            Сохранить профиль
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            disabled={saving}
            data-testid="link-profile-later"
            onClick={onClose}
          >
            Позже
          </button>
        </div>
      </div>
    </div>
  )
}
