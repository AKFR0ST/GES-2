import { useCallback, useEffect, useId, useMemo, useState } from 'react'
import './floorPlan.css'
import {
  OFFICIAL_FLOOR_LABELS,
  OFFICIAL_FLOOR_PLAN_URL,
  officialFloorPlanUrl,
  zonesForFloor,
  type FloorPlanZone,
} from './floorPlanZones'

const IFRAME_LOAD_TIMEOUT_MS = 12_000

type EmbedState = 'loading' | 'ready' | 'blocked' | 'link-only'

type FloorPlanProps = {
  /** Prefer iframe when the official site still allows framing. */
  preferEmbed?: boolean
}

export function FloorPlan({ preferEmbed = true }: FloorPlanProps) {
  const titleId = useId()
  const [floorFilter, setFloorFilter] = useState<string | 'all'>('all')
  const [activeZoneId, setActiveZoneId] = useState<string | null>(null)
  const [embedState, setEmbedState] = useState<EmbedState>(preferEmbed ? 'loading' : 'link-only')
  const [iframeSrc, setIframeSrc] = useState(OFFICIAL_FLOOR_PLAN_URL)

  const zones = useMemo(() => zonesForFloor(floorFilter), [floorFilter])

  useEffect(() => {
    if (!preferEmbed || embedState === 'link-only' || embedState === 'blocked') return
    if (embedState === 'ready') return
    const timer = window.setTimeout(() => {
      setEmbedState((prev) => (prev === 'loading' ? 'blocked' : prev))
    }, IFRAME_LOAD_TIMEOUT_MS)
    return () => window.clearTimeout(timer)
  }, [preferEmbed, embedState, iframeSrc])

  const onIframeLoad = useCallback(() => {
    setEmbedState((prev) => (prev === 'blocked' || prev === 'link-only' ? prev : 'ready'))
  }, [])

  const onIframeError = useCallback(() => {
    setEmbedState('blocked')
  }, [])

  function selectZone(zone: FloorPlanZone) {
    setActiveZoneId(zone.id)
    const url = officialFloorPlanUrl(zone.id)
    if (embedState === 'ready' || embedState === 'loading') {
      setEmbedState('loading')
      setIframeSrc(url)
      return
    }
    window.open(url, '_blank', 'noopener,noreferrer')
  }

  function useLinkOnly() {
    setEmbedState('link-only')
  }

  const showFrame = preferEmbed && embedState !== 'link-only' && embedState !== 'blocked'
  const showFallback = embedState === 'blocked' || embedState === 'link-only'

  return (
    <section className="section floor-plan" aria-labelledby={titleId} data-testid="floor-plan">
      <h2 id={titleId}>План здания</h2>
      <p className="muted floor-plan-lead">
        Официальная интерактивная схема Дома культуры ГЭС-2 на ges-2.org. Мы не рисуем
        собственную геометрию и не отмечаем вашу GPS-позицию на карте.
      </p>

      <div className="floor-plan-actions">
        <a
          className="btn"
          href={officialFloorPlanUrl(activeZoneId)}
          target="_blank"
          rel="noopener noreferrer"
          data-testid="floor-plan-open-official"
        >
          Открыть официальный план
        </a>
        {showFrame ? (
          <button type="button" className="btn btn-secondary" onClick={useLinkOnly}>
            Только ссылка
          </button>
        ) : preferEmbed && embedState === 'link-only' ? (
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => {
              setIframeSrc(officialFloorPlanUrl(activeZoneId))
              setEmbedState('loading')
            }}
          >
            Показать встроенную карту
          </button>
        ) : null}
      </div>

      <div className="floor-plan-floors" role="group" aria-label="Этажи по официальной схеме">
        <button
          type="button"
          className={floorFilter === 'all' ? 'btn btn-selected' : 'btn btn-secondary'}
          onClick={() => setFloorFilter('all')}
        >
          Все зоны
        </button>
        {OFFICIAL_FLOOR_LABELS.map((label) => (
          <button
            key={label}
            type="button"
            className={floorFilter === label ? 'btn btn-selected' : 'btn btn-secondary'}
            onClick={() => setFloorFilter(label)}
            data-testid={`floor-filter-${label}`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="floor-plan-zones" role="list" aria-label="Зоны официального плана">
        {zones.map((zone) => (
          <button
            key={zone.id}
            type="button"
            role="listitem"
            className={
              activeZoneId === zone.id ? 'floor-plan-zone floor-plan-zone-active' : 'floor-plan-zone'
            }
            onClick={() => selectZone(zone)}
            data-testid={`floor-zone-${zone.id}`}
          >
            {zone.title}
            <span className="floor-plan-zone-floor">{zone.floorLabel}</span>
          </button>
        ))}
      </div>

      {showFrame ? (
        <div className="floor-plan-frame-wrap" data-testid="floor-plan-frame">
          {embedState === 'loading' ? (
            <div className="floor-plan-status" role="status">
              <p>Загружаем официальный план…</p>
            </div>
          ) : null}
          <iframe
            className={
              embedState === 'ready'
                ? 'floor-plan-iframe'
                : 'floor-plan-iframe floor-plan-iframe-hidden'
            }
            title="Официальный план здания ГЭС-2"
            src={iframeSrc}
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
            onLoad={onIframeLoad}
            onError={onIframeError}
            data-testid="floor-plan-iframe"
          />
        </div>
      ) : null}

      {showFallback ? (
        <div className="floor-plan-fallback" data-testid="floor-plan-fallback">
          <h3>Официальный план на ges-2.org</h3>
          <p className="muted">
            {embedState === 'blocked'
              ? 'Встраивание недоступно (сайт не ответил или запретил показ во фрейме). Откройте план по ссылке — без обхода ограничений безопасности.'
              : 'Карта открывается на официальном сайте. Зоны ниже ведут к якорям на ges-2.org/floor-plan.'}
          </p>
          <a
            className="btn"
            href={officialFloorPlanUrl(activeZoneId)}
            target="_blank"
            rel="noopener noreferrer"
          >
            Перейти к плану здания
          </a>
        </div>
      ) : null}

      <p className="muted floor-plan-note">
        Источник: {OFFICIAL_FLOOR_PLAN_URL}. Масштаб и прокрутка — как на официальной странице
        (отдельного zoom/pan API нет). Материалы сайта защищены авторским правом; SVG-схемы не
        копируются в наше приложение.
      </p>
    </section>
  )
}
