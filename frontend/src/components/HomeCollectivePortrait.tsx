import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { getCanvasAggregate, visitorStatus, type CanvasAggregate } from '../api/client'
import { CollectiveCanvas } from '../canvas/CollectiveCanvas'
import type { CanvasInput } from '../canvas/canvasGenerator'
import { useVisitor } from '../visitor/VisitorContext'
import '../canvas/canvas.css'
import './floorPlan.css'

const POLL_MS = 3000

function toInput(data: CanvasAggregate): CanvasInput {
  return {
    seed: data.seed,
    interactions: data.interactions,
    observedProfiles: data.observedProfiles,
    countsByCategory: data.countsByCategory ?? {},
    countsByAction: data.countsByAction ?? {},
    estimatedTotalVisits: data.estimatedTotalVisits,
    observedDigitalVisits: data.observedDigitalVisits ?? 0,
    revision: data.revision,
  }
}

/**
 * Compact collective portrait for /app — same /api/canvas + CollectiveCanvas as /canvas,
 * without touching the /canvas/live installation shell.
 */
export function HomeCollectivePortrait() {
  const { visitor, portraitInput } = useVisitor()
  const identity = visitorStatus(visitor)
  const hasPortrait =
    identity !== 'GUEST' &&
    (portraitInput.visits > 0 ||
      Object.values(portraitInput.countsByAction).some((n) => n > 0))
  const ctaLabel = hasPortrait ? 'Мой портрет' : 'Создать личный портрет'
  const titleId = useId()
  const [frame, setFrame] = useState<CanvasAggregate | null>(null)
  const [pollStatus, setPollStatus] = useState<'loading' | 'live' | 'error'>('loading')
  const [statusText, setStatusText] = useState('Загрузка коллективного портрета…')
  const revisionRef = useRef<string | null>(null)
  const inFlightRef = useRef(false)

  const poll = useCallback(async () => {
    if (inFlightRef.current) return
    inFlightRef.current = true
    try {
      const data = await getCanvasAggregate()
      if (revisionRef.current === data.revision) {
        setPollStatus('live')
        setStatusText('Актуально')
        return
      }
      revisionRef.current = data.revision
      setFrame(data)
      setPollStatus('live')
      setStatusText('Обновлено')
    } catch (err) {
      setPollStatus('error')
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
    void poll()
    const timer = window.setInterval(() => {
      void poll()
    }, POLL_MS)
    return () => window.clearInterval(timer)
  }, [poll])

  return (
    <section
      className="section home-canvas-block"
      aria-labelledby={titleId}
      data-testid="home-collective-portrait"
    >
      <h2 id={titleId}>Коллективный портрет</h2>
      <p className="muted">
        Общий холст дня — агрегаты без идентификаторов. Отдельная инсталляция:{' '}
        <Link className="text-link" to="/canvas/live">
          /canvas/live
        </Link>
        .
      </p>

      <p className="muted home-canvas-status" role="status" data-testid="home-canvas-status">
        {pollStatus === 'loading' && !frame ? statusText : statusText}
      </p>

      {frame ? (
        <div className="home-canvas-frame" data-testid="home-canvas-frame">
          <CollectiveCanvas input={toInput(frame)} label="Коллективный портрет дня" />
        </div>
      ) : pollStatus === 'error' ? (
        <p className="muted">Не удалось загрузить коллективный портрет.</p>
      ) : (
        <p className="muted">Загрузка…</p>
      )}

      <div className="actions">
        <Link className="btn" to="/app/profile" data-testid="create-personal-portrait">
          {ctaLabel}
        </Link>
      </div>
    </section>
  )
}
