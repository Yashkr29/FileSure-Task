import type { processFilings } from './processFilings'

export type Report = ReturnType<typeof processFilings>
export type Account = Report['accounts'][number]

const decimal = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 })
export function money(value?: number | null, exact = false) {
  if (value == null) return 'Unavailable'
  const abs = Math.abs(value)
  const unit = exact ? 1 : abs >= 1e7 ? 1e7 : abs >= 1e5 ? 1e5 : 1
  const suffix = unit === 1e7 ? ' Cr' : unit === 1e5 ? ' lakh' : ''
  return (value < 0 ? '−' : '') + '₹' + decimal.format(abs / unit) + suffix
}

export const percent = (n?: number | null) => n == null ? 'Unavailable' : n.toFixed(2) + '%'
export const date = (s: string | null) => s ? new Date(s).toLocaleDateString('en-GB', {
  year: 'numeric', month: 'short', day: 'numeric', timeZone: 'UTC',
}) : 'Date unavailable'
