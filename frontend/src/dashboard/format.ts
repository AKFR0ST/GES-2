/** Shared dashboard number/share formatters — null → «н/д», never invent 0%. */

export function fmt(n: number | null | undefined, digits = 1): string {
  if (n == null || Number.isNaN(n)) return 'н/д'
  return n.toLocaleString('ru-RU', { maximumFractionDigits: digits })
}

export function fmtShare(n: number | null | undefined): string {
  if (n == null || Number.isNaN(n)) return 'н/д'
  return `${(n * 100).toLocaleString('ru-RU', { maximumFractionDigits: 1 })}%`
}

/** Percentage with explicit denominator in the label (honest sample framing). */
export function fmtShareWithDenom(
  share: number | null | undefined,
  numerator: number,
  denominator: number,
  unit: string,
): string {
  if (denominator <= 0 || share == null || Number.isNaN(share)) return 'н/д'
  return `${fmtShare(share)} (${numerator}/${denominator} ${unit})`
}
