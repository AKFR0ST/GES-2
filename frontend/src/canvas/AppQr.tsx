import { useEffect, useRef, useState } from 'react'
import QRCode from 'qrcode'
import { publicVisitorAppUrl } from '../config/publicOrigin'

type AppQrProps = {
  /** Override target URL (tests). Defaults to publicVisitorAppUrl(). */
  url?: string
  size?: number
  className?: string
}

/**
 * Offline QR (local `qrcode` lib). Regenerates only when the URL changes — no network poll.
 */
export function AppQr({ url, size = 200, className }: AppQrProps) {
  const target = url ?? publicVisitorAppUrl()
  const [dataUrl, setDataUrl] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const lastKey = useRef<string | null>(null)

  useEffect(() => {
    const key = `${target}|${size}`
    let cancelled = false
    // Always (re)generate on mount — Strict Mode remount must not stick on a cancelled first pass.
    lastKey.current = key
    void QRCode.toDataURL(target, {
      errorCorrectionLevel: 'M',
      margin: 2,
      width: size,
      color: { dark: '#000000', light: '#ffffff' },
    })
      .then((png) => {
        if (!cancelled) {
          setDataUrl(png)
          setError(null)
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'QR error')
        }
      })
    return () => {
      cancelled = true
      // Allow the next mount (Strict Mode) to regenerate for the same key.
      if (lastKey.current === key) lastKey.current = null
    }
  }, [target, size])

  return (
    <figure className={className ?? 'canvas-live-qr'}>
      {dataUrl ? (
        <img
          src={dataUrl}
          width={size}
          height={size}
          alt={`QR-код: ${target}`}
          className="canvas-live-qr-img"
        />
      ) : (
        <div
          className="canvas-live-qr-placeholder"
          style={{ width: size, height: size }}
          aria-hidden="true"
        />
      )}
      <figcaption className="canvas-live-qr-caption">Добавьте свой вклад</figcaption>
      {error ? (
        <p className="canvas-live-qr-error" role="status">
          QR недоступен
        </p>
      ) : null}
    </figure>
  )
}
