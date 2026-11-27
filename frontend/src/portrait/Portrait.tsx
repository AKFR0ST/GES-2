import { useEffect, useRef, useState } from 'react'
import {
  generatePortrait,
  type PortraitInput,
  type SvgPrimitive,
} from './portraitGenerator'
import { portraitRules } from './portraitRules'
import './portrait.css'

type PortraitProps = {
  input: PortraitInput
  label?: string
  className?: string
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
  const className = isNew ? 'portrait-el portrait-el-enter' : 'portrait-el'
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
          opacity={el.opacity ?? 1}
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
          opacity={el.opacity ?? 1}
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
          opacity={el.opacity ?? 1}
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
          opacity={el.opacity ?? 1}
        />
      )
  }
}

export function Portrait({ input, label = 'Персональный портрет', className }: PortraitProps) {
  const scene = generatePortrait(input, portraitRules)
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
    <figure className={className ? `portrait ${className}` : 'portrait'}>
      <svg
        role="img"
        aria-label={label}
        viewBox={`0 0 ${scene.size} ${scene.size}`}
        width="100%"
        height="auto"
        className="portrait-svg"
      >
        <title>{label}</title>
        <rect
          x={0}
          y={0}
          width={scene.size}
          height={scene.size}
          fill={scene.background}
        />
        {scene.elements.map((el) => (
          <Primitive
            key={el.id}
            el={el}
            isNew={newIds.has(el.id)}
            stroke={scene.foreground}
          />
        ))}
      </svg>
    </figure>
  )
}
