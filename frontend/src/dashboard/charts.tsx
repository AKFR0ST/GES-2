/** Monochrome SVG charts — hatching/shades, text labels (not color-only). */

type SeriesPoint = { date: string; observedVisits: number; rawEntrances: number | null }

export function AttendanceChart({ series }: { series: SeriesPoint[] }) {
  const width = 640
  const height = 180
  const pad = 28
  const maxVisits = Math.max(1, ...series.map((p) => p.observedVisits))
  const maxEntrances = Math.max(
    1,
    ...series.map((p) => (p.rawEntrances == null ? 0 : p.rawEntrances)),
  )
  const maxY = Math.max(maxVisits, maxEntrances)
  const innerW = width - pad * 2
  const innerH = height - pad * 2
  const n = Math.max(1, series.length)
  const barW = innerW / n

  return (
    <svg
      className="dash-chart"
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label="Динамика посещаемости"
    >
      <defs>
        <pattern id="hatch-entrances" patternUnits="userSpaceOnUse" width="6" height="6">
          <path d="M0,6 L6,0" stroke="#000" strokeWidth="1" />
        </pattern>
      </defs>
      <line x1={pad} y1={pad} x2={pad} y2={height - pad} stroke="#000" />
      <line x1={pad} y1={height - pad} x2={width - pad} y2={height - pad} stroke="#000" />
      {series.map((point, i) => {
        const x = pad + i * barW
        const hObs = (point.observedVisits / maxY) * innerH
        const entrances = point.rawEntrances
        const hEnt = entrances == null ? 0 : (entrances / maxY) * innerH
        return (
          <g key={point.date}>
            {entrances != null ? (
              <rect
                x={x + 2}
                y={height - pad - hEnt}
                width={Math.max(2, barW * 0.35)}
                height={hEnt}
                fill="url(#hatch-entrances)"
                stroke="#000"
              />
            ) : null}
            <rect
              x={x + barW * 0.4}
              y={height - pad - hObs}
              width={Math.max(2, barW * 0.45)}
              height={hObs}
              fill="#000"
            />
            <text
              x={x + barW / 2}
              y={height - 8}
              textAnchor="middle"
              fontSize="9"
              fill="#000"
            >
              {point.date.slice(5)}
            </text>
          </g>
        )
      })}
      <text x={pad} y={14} fontSize="10" fill="#000">
        ■ наблюдаемые визиты · ▨ сырые входы счётчика (нет данных = пусто)
      </text>
    </svg>
  )
}

export function GoalsChart({ distribution }: { distribution: Record<string, number> }) {
  const entries = Object.entries(distribution)
  const total = entries.reduce((s, [, v]) => s + v, 0) || 1
  const width = 640
  const rowH = 22
  const height = Math.max(80, entries.length * rowH + 20)
  const barMax = 420

  return (
    <svg
      className="dash-chart"
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label="Распределение целей"
    >
      <defs>
        <pattern id="hatch-unknown" patternUnits="userSpaceOnUse" width="5" height="5">
          <path d="M0,0 L5,5" stroke="#000" strokeWidth="1" />
        </pattern>
      </defs>
      {entries.map(([goal, count], i) => {
        const y = 10 + i * rowH
        const w = (count / total) * barMax
        const isUnknown = goal === 'UNKNOWN'
        return (
          <g key={goal}>
            <text x={0} y={y + 12} fontSize="11" fill="#000">
              {goal}
            </text>
            <rect
              x={90}
              y={y}
              width={Math.max(count === 0 ? 0 : 2, w)}
              height={14}
              fill={isUnknown ? 'url(#hatch-unknown)' : i % 2 === 0 ? '#000' : '#777'}
              stroke="#000"
            />
            <text x={100 + w} y={y + 12} fontSize="11" fill="#000">
              {count}
            </text>
          </g>
        )
      })}
    </svg>
  )
}
