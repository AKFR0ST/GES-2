import { useCallback, useEffect, useRef, useState } from 'react'
import { getCanvasAggregate, type CanvasAggregate } from '../api/client'
import { AppQr } from '../canvas/AppQr'
import { CollectiveCanvas } from '../canvas/CollectiveCanvas'
import type { CanvasInput } from '../canvas/canvasGenerator'
import { formatPosterDateRu, moscowTodayIso } from '../poster/posterMeta'
import '../canvas/canvas.css'

const POLL_MS = 2500

/** Participant metric shown on the live installation (see caption under the count). */
export const PARTICIPANT_METRIC_DEFINITION =
  'Уникальные цифровые профили с добровольной сохранённой активностью за московский день (после порога малого группы). Не физические посетители и не входы по счётчику.'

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

export function CanvasLivePage() {
  const [frame, setFrame] = useState<CanvasAggregate | null>(null)
  const [paused, setPaused] = useState(false)
  const [bootError, setBootError] = useState<string | null>(null)
  const revisionRef = useRef<string | null>(null)
  const hasFrameRef = useRef(false)
  const inFlightRef = useRef(false)
  const pageRef = useRef<HTMLElement | null>(null)
  const today = moscowTodayIso()

  const poll = useCallback(async () => {
    if (inFlightRef.current) return
    inFlightRef.current = true
    try {
      const data = await getCanvasAggregate(today)
      if (revisionRef.current === data.revision) {
        setPaused(false)
        setBootError(null)
        return
      }
      revisionRef.current = data.revision
      hasFrameRef.current = true
      setFrame(data)
      setPaused(false)
      setBootError(null)
    } catch (err) {
      // Keep last successful artwork — never blank white on network loss.
      if (!hasFrameRef.current) {
        setBootError(err instanceof Error ? err.message : 'Нет связи с сервером')
      }
      setPaused(true)
    } finally {
      inFlightRef.current = false
    }
  }, [today])

  useEffect(() => {
    document.documentElement.classList.add('canvas-route', 'canvas-live-route')
    return () =>
      document.documentElement.classList.remove('canvas-route', 'canvas-live-route')
  }, [])

  useEffect(() => {
    void poll()
    const timer = window.setInterval(() => {
      void poll()
    }, POLL_MS)
    return () => window.clearInterval(timer)
  }, [poll])

  const artificial = frame?.dataMode === 'ARTIFICIAL'
  const dateLabel = formatPosterDateRu(frame?.date ?? today)

  return (
    <section className="canvas-live" ref={pageRef} data-testid="canvas-live">
      <div className="canvas-live-art" aria-live="polite">
        {frame ? (
          <CollectiveCanvas
            input={toInput(frame)}
            label="Живой холст ГЭС-2"
            className="collective-canvas-live"
          />
        ) : (
          <div className="canvas-live-waiting" role="status">
            <p>{bootError ? 'Ожидание связи…' : 'Загрузка холста…'}</p>
            {bootError ? <p className="canvas-live-waiting-detail">{bootError}</p> : null}
          </div>
        )}
      </div>

      <aside className="canvas-live-hud">
        <div className="canvas-live-hud-copy">
          <h1 className="canvas-live-title">Живой холст ГЭС-2</h1>
          <p className="canvas-live-date">{dateLabel}</p>
          <p className="canvas-live-participants">
            <span className="canvas-live-participants-count">
              {frame?.observedProfiles ?? '—'}
            </span>
            <span className="canvas-live-participants-label">участников</span>
          </p>
          <p className="canvas-live-metric-hint" title={PARTICIPANT_METRIC_DEFINITION}>
            Цифровые профили дня · не физические визиты
          </p>
          {artificial ? (
            <p className="canvas-live-demo-badge">Демо · искусственные данные</p>
          ) : null}
        </div>
        <AppQr size={168} />
      </aside>

      {paused ? (
        <p className="canvas-live-paused" role="status">
          Обновления приостановлены
        </p>
      ) : null}
    </section>
  )
}
