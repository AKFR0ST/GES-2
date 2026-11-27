import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { getCanvasAggregate, type CanvasAggregate } from '../api/client'
import { CollectiveCanvas } from '../canvas/CollectiveCanvas'
import type { CanvasInput } from '../canvas/canvasGenerator'
import '../canvas/canvas.css'

const POLL_MS = 2500

function toInput(data: CanvasAggregate): CanvasInput {
  return {
    seed: data.seed,
    interactions: data.interactions,
    observedProfiles: data.observedProfiles,
    countsByCategory: data.countsByCategory ?? {},
    countsByAction: data.countsByAction ?? {},
    estimatedTotalVisits: data.estimatedTotalVisits,
  }
}

function formatDateRu(isoDate: string): string {
  const [y, m, d] = isoDate.split('-').map(Number)
  if (!y || !m || !d) return isoDate
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('ru-RU', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  })
}

export function CanvasPage() {
  const [frame, setFrame] = useState<CanvasAggregate | null>(null)
  const [status, setStatus] = useState<'loading' | 'live' | 'error'>('loading')
  const [statusText, setStatusText] = useState('Загрузка холста…')
  const revisionRef = useRef<string | null>(null)
  const inFlightRef = useRef(false)
  const pageRef = useRef<HTMLElement | null>(null)

  const poll = useCallback(async () => {
    if (inFlightRef.current) return
    inFlightRef.current = true
    try {
      const data = await getCanvasAggregate()
      if (revisionRef.current === data.revision) {
        setStatus('live')
        setStatusText('Актуально')
        return
      }
      revisionRef.current = data.revision
      setFrame(data)
      setStatus('live')
      setStatusText('Обновлено')
    } catch (err) {
      setStatus('error')
      setStatusText(
        err instanceof Error
          ? `Сбой связи — показан предыдущий кадр. ${err.message}`
          : 'Сбой связи — показан предыдущий кадр.',
      )
    } finally {
      inFlightRef.current = false
    }
  }, [])

  useEffect(() => {
    document.documentElement.classList.add('canvas-route')
    return () => document.documentElement.classList.remove('canvas-route')
  }, [])

  useEffect(() => {
    void poll()
    const timer = window.setInterval(() => {
      void poll()
    }, POLL_MS)
    return () => window.clearInterval(timer)
  }, [poll])

  const toggleFullscreen = async () => {
    const node = pageRef.current
    if (!node) return
    try {
      if (!document.fullscreenElement) {
        await node.requestFullscreen()
      } else {
        await document.exitFullscreen()
      }
    } catch {
      setStatusText('Полноэкранный режим недоступен в этом браузере')
    }
  }

  const artificial = frame?.dataMode === 'ARTIFICIAL'

  return (
    <section className="canvas-page" ref={pageRef}>
      <div className="canvas-chrome">
        <div className="canvas-chrome-copy">
          <h1>Живой холст ГЭС-2</h1>
          <p>
            Коллективная композиция из добровольных цифровых действий. Это не
            подсчёт физических визитов.
          </p>
          {frame ? (
            <ul className="canvas-meta">
              <li>Дата (Москва): {formatDateRu(frame.date)}</li>
              <li>Наблюдаемые действия: {frame.interactions}</li>
              <li>Наблюдаемые профили: {frame.observedProfiles}</li>
              {frame.estimatedTotalVisits != null ? (
                <li>
                  Входы по счётчику (отдельно): {frame.estimatedTotalVisits} — не сумма с
                  цифровыми визитами и билетами
                </li>
              ) : null}
              {artificial ? (
                <li>
                  <span className="canvas-badge">Демо · искусственные данные</span>
                </li>
              ) : null}
            </ul>
          ) : null}
          <p
            className={
              status === 'error' ? 'canvas-status canvas-status-error' : 'canvas-status'
            }
            aria-live="polite"
          >
            {statusText}
          </p>
        </div>
        <div className="canvas-actions">
          <button type="button" className="canvas-btn" onClick={() => void toggleFullscreen()}>
            На весь экран
          </button>
          <Link to="/app" className="canvas-btn canvas-btn-secondary">
            В приложение
          </Link>
        </div>
      </div>
      <div className="canvas-stage">
        {frame ? (
          <CollectiveCanvas input={toInput(frame)} />
        ) : (
          <p className="canvas-status">Ожидание первого кадра…</p>
        )}
      </div>
    </section>
  )
}
