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
  animClass,
  stroke,
}: {
  el: SvgPrimitive
  animClass: string
  stroke: string
}) {
  const className = animClass ? `portrait-el ${animClass}` : 'portrait-el'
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

function elementGeomKey(el: SvgPrimitive): string {
  switch (el.type) {
    case 'rect':
      return `${el.x}:${el.y}:${el.width}:${el.height}:${el.strokeWidth}:${el.fill}:${el.opacity ?? 1}`
    case 'line':
      return `${el.x1}:${el.y1}:${el.x2}:${el.y2}:${el.strokeWidth}:${el.opacity ?? 1}`
    case 'circle':
      return `${el.cx}:${el.cy}:${el.r}:${el.strokeWidth}:${el.fill}:${el.opacity ?? 1}`
    case 'path':
      return `${el.d}:${el.strokeWidth}:${el.fill}:${el.opacity ?? 1}`
  }
}

export function Portrait({ input, label = 'Персональный портрет', className }: PortraitProps) {
  const scene = generatePortrait(input, portraitRules)
  const prevGeomRef = useRef<Map<string, string>>(new Map())
  const [animById, setAnimById] = useState<Map<string, string>>(new Map())

  useEffect(() => {
    const nextAnim = new Map<string, string>()
    const nextGeom = new Map<string, string>()
    const hadPrior = prevGeomRef.current.size > 0

    for (const el of scene.elements) {
      const geom = elementGeomKey(el)
      nextGeom.set(el.id, geom)
      if (!hadPrior) continue
      const prev = prevGeomRef.current.get(el.id)
      if (prev == null) {
        nextAnim.set(el.id, 'portrait-el-enter')
      } else if (prev !== geom) {
        nextAnim.set(el.id, 'portrait-el-morph')
      }
    }

    prevGeomRef.current = nextGeom
    setAnimById(nextAnim)
    if (nextAnim.size === 0) return
    const timer = window.setTimeout(() => setAnimById(new Map()), 900)
    return () => window.clearTimeout(timer)
  }, [scene.structureSignature])

  return (
    <figure className={className ? `portrait ${className}` : 'portrait'}>
      <svg
        role="img"
        aria-label={label}
        viewBox={`0 0 ${scene.size} ${scene.size}`}
        width="100%"
        className="portrait-svg"
        data-portrait-revision={`${scene.structureSignature.length}:${scene.structureSignature.slice(-64)}`}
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
            animClass={animById.get(el.id) ?? ''}
            stroke={scene.foreground}
          />
        ))}
      </svg>
    </figure>
  )
}
