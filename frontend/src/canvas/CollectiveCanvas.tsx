import { useEffect, useRef, useState } from 'react'
import type { SvgPrimitive } from '../portrait/svgPrimitives'
import { generateCanvas, type CanvasInput } from './canvasGenerator'
import { canvasRules } from './canvasRules'
import './canvas.css'

type CollectiveCanvasProps = {
  input: CanvasInput
  label?: string
}

function Primitive({
  el,
  isNew,
  stroke,
}: {
  el: SvgPrimitive
  isNew: boolean
  stroke: string
}) {
  const className = isNew ? 'canvas-el canvas-el-enter' : 'canvas-el'
  const opacity = el.opacity ?? 1
  switch (el.type) {
    case 'rect':
      return (
        <rect
          id={el.id}
          className={className}
          x={el.x}
          y={el.y}
          width={el.width}
          height={el.height}
          fill={el.fill}
          stroke={stroke}
          strokeWidth={el.strokeWidth}
          opacity={opacity}
        />
      )
    case 'line':
      return (
        <line
          id={el.id}
          className={className}
          x1={el.x1}
          y1={el.y1}
          x2={el.x2}
          y2={el.y2}
          stroke={stroke}
          strokeWidth={el.strokeWidth}
          opacity={opacity}
        />
      )
    case 'circle':
      return (
        <circle
          id={el.id}
          className={className}
          cx={el.cx}
          cy={el.cy}
          r={el.r}
          fill={el.fill}
          stroke={stroke}
          strokeWidth={el.strokeWidth}
          opacity={opacity}
        />
      )
    case 'path':
      return (
        <path
          id={el.id}
          className={className}
          d={el.d}
          fill={el.fill}
          stroke={stroke}
          strokeWidth={el.strokeWidth}
          opacity={opacity}
        />
      )
  }
}

export function CollectiveCanvas({
  input,
  label = 'Коллективный холст',
}: CollectiveCanvasProps) {
  const scene = generateCanvas(input, canvasRules)
  const elementKey = scene.elements.map((el) => el.id).join('|')
  const prevIdsRef = useRef<Set<string>>(new Set())
  const [newIds, setNewIds] = useState<Set<string>>(new Set())

  useEffect(() => {
    const current = new Set(elementKey ? elementKey.split('|') : [])
    const added = new Set<string>()
    for (const id of current) {
      if (!prevIdsRef.current.has(id) && prevIdsRef.current.size > 0) {
        added.add(id)
      }
    }
    prevIdsRef.current = current
    setNewIds(added)
    if (added.size === 0) return
    const timer = window.setTimeout(() => setNewIds(new Set()), 900)
    return () => window.clearTimeout(timer)
  }, [elementKey])

  return (
    <figure className="collective-canvas">
      <svg
        role="img"
        aria-label={label}
        viewBox={`0 0 ${scene.size} ${scene.size}`}
        className="collective-canvas-svg"
      >
        <title>{label}</title>
        <rect
          x={0}
          y={0}
          width={scene.size}
          height={scene.size}
          fill={scene.background}
        />
        <g opacity={scene.opacity}>
          {scene.elements.map((el) => (
            <Primitive
              key={el.id}
              el={el}
              isNew={newIds.has(el.id)}
              stroke={scene.foreground}
            />
          ))}
        </g>
      </svg>
    </figure>
  )
}
