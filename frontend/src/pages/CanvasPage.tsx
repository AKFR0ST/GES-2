import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { getCanvasAggregate, type CanvasAggregate } from '../api/client'
import { CollectiveCanvas } from '../canvas/CollectiveCanvas'
import { generateCanvas, type CanvasInput } from '../canvas/canvasGenerator'
import { features } from '../features'
import { PosterShareButton } from '../poster/PosterShareButton'
import { formatPosterDateRu, moscowTodayIso } from '../poster/posterMeta'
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
    observedDigitalVisits: data.observedDigitalVisits ?? 0,
    revision: data.revision,
  }
}

export function CanvasPage() {
  const [selectedDate, setSelectedDate] = useState(() => moscowTodayIso())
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
      const data = await getCanvasAggregate(selectedDate)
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
  }, [selectedDate])

  useEffect(() => {
    document.documentElement.classList.add('canvas-route')
    return () => document.documentElement.classList.remove('canvas-route')
  }, [])

  useEffect(() => {
    revisionRef.current = null
    setStatus('loading')
    setStatusText('Загрузка холста…')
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
  const posterScene = useMemo(
    () => (frame ? generateCanvas(toInput(frame)) : null),
    [frame],
  )
  const posterDate = frame?.date ?? selectedDate

  return (
    <section className="canvas-page" ref={pageRef}>
      <div className="canvas-chrome">
        <div className="canvas-chrome-copy">
          <h1>Живой холст ГЭС-2</h1>
          <p>
            Коллективная композиция из добровольных цифровых действий. Это не
            подсчёт физических визитов.
          </p>
          <label className="canvas-date-label">
            День (Москва)
            <input
              type="date"
              className="canvas-date-input"
              value={selectedDate}
              max={moscowTodayIso()}
              onChange={(e) => setSelectedDate(e.target.value)}
            />
          </label>
          {frame ? (
            <ul className="canvas-meta">
              <li>Дата (Москва): {formatPosterDateRu(frame.date)}</li>
              <li>Наблюдаемые действия: {frame.interactions}</li>
              <li>
                Наблюдаемые профили: {frame.observedProfiles}{' '}
                <span className="canvas-metric-note">
                  (уникальные цифровые профили с добровольной активностью за день)
                </span>
              </li>
              <li>
                Цифровые визиты: {frame.observedDigitalVisits ?? 0}{' '}
                <span className="canvas-metric-note">
                  (1 профиль × день МСК; DEMO_SIMULATED только в демо-режиме; не сумма со
                  счётчиком)
                </span>
              </li>
              {frame.estimatedTotalVisits != null ? (
                <li>
                  Входы по счётчику (отдельно): {frame.estimatedTotalVisits} — не сумма с
                  цифровыми визитами и билетами
                </li>
              ) : null}
              <li>
                <Link to="/canvas/live" className="text-link">
                  Режим инсталляции →
                </Link>
              </li>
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
          {features.poster ? (
            <PosterShareButton
              scene={posterScene}
              kind="collective"
              isoDate={posterDate}
              className="canvas-btn canvas-btn-secondary"
              label="Постер дня PNG"
            />
          ) : null}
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
