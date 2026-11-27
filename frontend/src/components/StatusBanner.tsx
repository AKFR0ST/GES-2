type StatusBannerProps = {
  loading?: boolean
  saving?: boolean
  error?: string | null
  flash?: string | null
  onDismissError?: () => void
}

export function StatusBanner({
  loading,
  saving,
  error,
  flash,
  onDismissError,
}: StatusBannerProps) {
  return (
    <div className="status-stack" aria-live="polite">
      {loading ? <p className="status-line">Загрузка…</p> : null}
      {saving ? <p className="status-line">Сохранение…</p> : null}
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
      {flash ? <p className="status-line status-flash">{flash}</p> : null}
    </div>
  )
}
