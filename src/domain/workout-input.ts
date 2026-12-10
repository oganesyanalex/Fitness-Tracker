export function parseSetNumber(text: string, decimal: boolean, minimum: number): number | null | undefined {
  const value = text.trim()
  if (!value) return minimum === 0 ? null : undefined

  const format = decimal ? /^(?:\d+(?:[.,]\d*)?|[.,]\d+)$/ : /^\d+$/
  if (!format.test(value)) return undefined

  const parsed = Number(value.replace(',', '.'))
  if (!Number.isFinite(parsed) || parsed < minimum || (!decimal && !Number.isSafeInteger(parsed))) return undefined
  return parsed
}

export function formatSetNumber(value: number | null) {
  return value === null ? '' : String(value).replace('.', ',')
}
