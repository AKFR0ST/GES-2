import { useState } from 'react'
import type { PosterScene } from './buildPosterSvg'
import { exportPosterPng } from './exportPoster'
import { shareOrDownloadPng } from './sharePoster'
import type { PosterKind } from './posterMeta'
import './poster.css'

type PosterShareButtonProps = {
  scene: PosterScene | null
  kind: PosterKind
  isoDate: string
  className?: string
  label?: string
  disabled?: boolean
  /** Called only after a successful share or download — never on cancel/failure. */
  onSuccess?: () => void
}

export function PosterShareButton({
  scene,
  kind,
  isoDate,
  className,
  label = 'Постер PNG',
  disabled,
  onSuccess,
}: PosterShareButtonProps) {
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState<string | null>(null)

  async function onClick() {
    if (!scene || busy) return
    setBusy(true)
    setStatus(null)
    try {
      const { blob, filename } = await exportPosterPng(scene, kind, isoDate)
      const result = await shareOrDownloadPng(blob, filename)
      if (result === 'shared') {
        setStatus('Отправлено')
        onSuccess?.()
      } else if (result === 'downloaded') {
        setStatus('Скачано')
        onSuccess?.()
      } else {
        setStatus(null)
      }
    } catch (err) {
      setStatus(
        err instanceof Error
          ? err.message
          : 'Экспорт недоступен в этом браузере — сделайте скриншот',
      )
    } finally {
      setBusy(false)
    }
  }

  return (
    <span className="poster-share">
      <button
        type="button"
        className={className ?? 'btn btn-secondary'}
        disabled={disabled || busy || !scene}
        onClick={() => void onClick()}
      >
        {busy ? 'Готовим…' : label}
      </button>
      {status ? (
        <span className="poster-share-status" aria-live="polite">
          {status}
        </span>
      ) : null}
    </span>
  )
}
