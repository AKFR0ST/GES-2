type StatusBannerProps = {
  loading?: boolean
  error?: string | null
  onDismissError?: () => void
}

/**
 * Stage 12: only surface errors. Success/flash and global «Сохранение…» were removed
 * so the visitor UI does not shift on every action — loading lives on the acting control.
 */
export function StatusBanner({ loading, error, onDismissError }: StatusBannerProps) {
  if (!loading && !error) return null

  return (
    <div className="status-stack" aria-live="polite">
      {loading ? <p className="status-line visually-hidden">Загрузка…</p> : null}
      {error ? (
        <p className="status-line status-error" role="alert">
          {error}
          {onDismissError ? (
            <button type="button" className="btn-text" onClick={onDismissError}>
              Скрыть
            </button>
          ) : null}
        </p>
      ) : null}
    </div>
  )
}
