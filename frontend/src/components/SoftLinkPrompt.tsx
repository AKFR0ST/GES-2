type Props = {
  visible: boolean
  onSave: () => void
  onLater: () => void
}

/** Soft, non-blocking prompt after favorite/register/ticket while TEMPORARY. */
export function SoftLinkPrompt({ visible, onSave, onLater }: Props) {
  if (!visible) return null
  return (
    <div className="soft-link-prompt" role="status" data-testid="soft-link-prompt">
      <p>
        Сохраните профиль, чтобы не потерять портрет и избранное в этом браузере.
      </p>
      <div className="actions">
        <button type="button" className="btn" data-testid="soft-link-save" onClick={onSave}>
          Сохранить профиль
        </button>
        <button
          type="button"
          className="btn btn-secondary"
          data-testid="soft-link-later"
          onClick={onLater}
        >
          Позже
        </button>
      </div>
    </div>
  )
}
