import { useEffect, useRef, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { getArtwork, type Artwork } from '../../api/client'
import { useVisitor } from '../../visitor/VisitorContext'

export function ArtworkPage() {
  const { id = '' } = useParams()
  const [searchParams] = useSearchParams()
  const fromQr = searchParams.get('source') === 'qr'
  const { canRecord, saveAction, saving } = useVisitor()
  const [artwork, setArtwork] = useState<Artwork | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const recordedRef = useRef(false)

  useEffect(() => {
    let cancelled = false
    setLoadError(null)
    recordedRef.current = false
    void getArtwork(id)
      .then((data) => {
        if (!cancelled) setArtwork(data)
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setLoadError(err instanceof Error ? err.message : 'Объект не найден')
        }
      })
    return () => {
      cancelled = true
    }
  }, [id])

  useEffect(() => {
    if (!artwork || !canRecord || recordedRef.current) return
    recordedRef.current = true
    void saveAction({
      type: fromQr ? 'ARTWORK_SCANNED' : 'ARTWORK_VIEWED',
      targetId: artwork.id,
      properties: fromQr ? { source: 'qr', demo: true } : undefined,
      successMessage: fromQr
        ? 'QR-переход записан как просмотр объекта (не подтверждение визита)'
        : undefined,
    })
  }, [artwork, canRecord, fromQr, saveAction])

  if (loadError) {
    return (
      <section className="page">
        <h1>Объект</h1>
        <p role="alert">{loadError}</p>
        <Link to="/app">На главную</Link>
      </section>
    )
  }

  if (!artwork) {
    return (
      <section className="page">
        <h1>Объект</h1>
        <p>Загрузка…</p>
      </section>
    )
  }

  return (
    <section className="page">
      <p className="muted">
        <Link to="/app">Главная</Link> / объект
      </p>
      <h1>{artwork.title}</h1>
      {fromQr ? (
        <p className="demo-banner">
          Открыто по QR-ссылке <code>?source=qr</code>. Это обычная ссылка, не сканер и не
          доказательство физического присутствия.
        </p>
      ) : null}
      <p className="event-card-meta">
        {artwork.category} · зона {artwork.zone}
      </p>
      <p>{artwork.description}</p>
      {artwork.tags.length > 0 ? (
        <p className="event-card-tags">
          {artwork.tags.map((tag) => (
            <span key={tag} className="tag">
              {tag}
            </span>
          ))}
        </p>
      ) : null}
      {!canRecord ? (
        <p className="muted">
          Страница доступна без профиля. Персональная аналитика появится после сохранения портрета.
        </p>
      ) : saving ? (
        <p className="muted">Обновление статистики…</p>
      ) : null}
      <p className="muted">
        Пример QR-ссылки:{' '}
        <Link to={`/app/artworks/${artwork.id}?source=qr`}>
          /app/artworks/{artwork.id}?source=qr
        </Link>
      </p>
    </section>
  )
}
