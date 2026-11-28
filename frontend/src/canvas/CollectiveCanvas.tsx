import { useEffect, useRef, useState } from 'react'
import type { SvgPrimitive } from '../portrait/svgPrimitives'
import { generateCanvas, type CanvasInput } from './canvasGenerator'
import { canvasRules } from './canvasRules'
import './canvas.css'

type CollectiveCanvasProps = {
  input: CanvasInput
  label?: string
  /** Extra class on the figure (e.g. live installation scale). */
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
  const className = animClass ? `canvas-el ${animClass}` : 'canvas-el'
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

function fingerprint(el: SvgPrimitive): string {
  switch (el.type) {
    case 'rect':
      return `${el.x}|${el.y}|${el.width}|${el.height}|${el.opacity ?? 1}|${el.strokeWidth}`
    case 'line':
      return `${el.x1}|${el.y1}|${el.x2}|${el.y2}|${el.opacity ?? 1}|${el.strokeWidth}`
    case 'circle':
      return `${el.cx}|${el.cy}|${el.r}|${el.opacity ?? 1}|${el.strokeWidth}`
    case 'path':
      return `${el.d}|${el.opacity ?? 1}|${el.strokeWidth}`
  }
}

export function CollectiveCanvas({
  input,
  label = 'Коллективный холст',
  className,
}: CollectiveCanvasProps) {
  const scene = generateCanvas(input, canvasRules)
  const revision = input.revision ?? scene.structureSignature
  const prevRevisionRef = useRef<string | null>(null)
  const prevFingerprintsRef = useRef<Map<string, string>>(new Map())
  const [animIds, setAnimIds] = useState<Map<string, string>>(new Map())
  const elementsRef = useRef(scene.elements)
  elementsRef.current = scene.elements

  useEffect(() => {
    const elements = elementsRef.current
    const current = new Map(elements.map((el) => [el.id, fingerprint(el)]))
    const prevRev = prevRevisionRef.current
    const prevFp = prevFingerprintsRef.current

    // Unchanged revision → never re-animate (no spurious pulses on poll).
    if (prevRev != null && prevRev === revision) {
      prevFingerprintsRef.current = current
      return
    }

    const nextAnim = new Map<string, string>()
    if (prevRev != null) {
      for (const el of elements) {
        const before = prevFp.get(el.id)
        if (before == null) {
          nextAnim.set(el.id, 'canvas-el-enter')
        } else if (before !== fingerprint(el)) {
          nextAnim.set(el.id, 'canvas-el-pulse')
        }
      }
    }

    prevRevisionRef.current = revision
    prevFingerprintsRef.current = current
    setAnimIds(nextAnim)
    if (nextAnim.size === 0) return
    const timer = window.setTimeout(() => setAnimIds(new Map()), 900)
    return () => window.clearTimeout(timer)
  }, [revision, scene.structureSignature])

  return (
    <figure
      className={['collective-canvas', className].filter(Boolean).join(' ')}
      data-canvas-revision={revision}
      data-canvas-signature={scene.structureSignature}
    >
      <svg
        role="img"
        aria-label={label}
        viewBox={`0 0 ${scene.size} ${scene.size}`}
        className="collective-canvas-svg"
      >
        <title>{label}</title>
        <rect x={0} y={0} width={scene.size} height={scene.size} fill={scene.background} />
        <g opacity={scene.opacity} className={animIds.size > 0 ? 'canvas-scene-update' : undefined}>
          {scene.elements.map((el) => (
            <Primitive
              key={el.id}
              el={el}
              animClass={animIds.get(el.id) ?? ''}
              stroke={scene.foreground}
            />
          ))}
        </g>
      </svg>
    </figure>
  )
}
