type Row = Record<string, unknown>

export type Issue = {
  code: 'invalid' | 'duplicate' | 'conflict' | 'revised' | 'ambiguous-year'
      | 'missing-year' | 'unusual-amount' | 'possible-loan-chronology'
  message: string
  // Zero-based positions in the original array, even for duplicate or missing IDs.
  rows: number[]
}

const isRow = (value: unknown): value is Row =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

export const text = (value: unknown) =>
  typeof value === 'string' ? value.trim() || null : null

function date(value: unknown) {
  const iso = text(value)?.replace(/^(\d{2})\/(\d{2})\/(\d{4})$/, '$3-$2-$1')
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null
  const parsed = new Date(iso)
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().startsWith(iso) ? iso : null
}

export function yearLabel(start: number) {
  return String(start) + '-' + String(start + 1).slice(-2)
}

function financialYear(value: unknown) {
  const label = text(value)
  if (!label || !/^[1-9]\d{3}-\d{2}$/.test(label)) return null
  const start = Number(label.slice(0, 4))
  return yearLabel(start) === label ? start : null
}

const units = new Map([['rupees', 0], ['lakhs', 5], ['crores', 7]])

// Shift decimal digits before converting to a number. Reject sub-paise amounts
// and values that cannot safely round-trip through an INR number.
function inr(value: unknown, places: number | undefined) {
  const raw = typeof value === 'number' ? String(value) : text(value)
  if (places === undefined || !raw || raw.length > 64) return null
  const match = /^(-?)(\d+)(?:\.(\d+))?(?:[eE]([+-]?\d+))?$/.exec(raw)
  if (!match) return null
  const [, sign, whole, fraction = '', exponent = '0'] = match
  const shift = places + 2 + Number(exponent) - fraction.length
  const digits = whole + fraction
  if (shift > 16 || shift < -digits.length) return null
  if (shift < 0 && /[1-9]/.test(digits.slice(shift))) return null
  const paise = Number(sign + (shift < 0 ? digits.slice(0, shift) : digits + '0'.repeat(shift)))
  const amount = paise / 100
  return Number.isSafeInteger(paise) && Math.round(amount * 100) === paise ? amount : null
}

function normalizeRow(raw: Row, index: number, issues: Issue[]) {
  const warn = (message: string) => issues.push({ code: 'invalid', rows: [index], message })
  const id = text(raw.id)
  const form = text(raw.form)
  const filed = date(raw.filed)
  const year = financialYear(raw.financial_year)
  const accounts = form === 'Accounts'
  const loan = form === 'Loan registered' || form === 'Loan repaid'
  if (!id) warn('Missing filing ID')
  if (!form) warn('Missing form')
  if (!filed) warn('Invalid or missing filing date')
  if (year === null && (accounts || form === 'Annual return' || raw.financial_year != null))
    warn('Invalid or missing financial year')

  function money(key: string, required: boolean, places: number | undefined) {
    if (!required && !(key in raw)) return null
    const amount = inr(raw[key], places)
    if (amount === null) warn('Missing or unsupported amount: ' + key)
    return amount
  }

  function count(key: string, required: boolean) {
    if (!required && !(key in raw)) return null
    const n = raw[key]
    if (typeof n === 'number' && Number.isSafeInteger(n) && n >= 0) return n
    warn('Invalid count: ' + key)
    return null
  }

  const places = units.get(text(raw.unit)?.toLowerCase() ?? '')
  if (accounts && places === undefined) warn('Unknown monetary unit')
  const lender = text(raw.lender)
  if (loan && !lender) warn('Missing lender')
  const names: unknown[] = Array.isArray(raw.directors) ? raw.directors : []
  const directors = names.map(text).filter(v => v !== null)
  if (form === 'Incorporation' && (!directors.length || directors.length !== names.length))
    warn('Missing or invalid directors')
  const name = text(raw.name)
  if ((form === 'Director joined' || form === 'Director left') && !name) warn('Missing director name')

  return {
    index, id, form, filed, year, lender, directors, name,
    revised: text(raw.note)?.toLowerCase() === 'revised',
    revenueInr: money('revenue', accounts, places),
    profitInr: money('profit', accounts, places),
    capitalInr: money('capital_inr', form === 'Incorporation', 0),
    raisedInr: money('raised_inr', form === 'Share allotment', 0),
    amountInr: money('amount_inr', loan, 0),
    shares: count('shares', form === 'Share allotment'),
    shareholders: count('shareholders', form === 'Annual return'),
    conflict: false,
  }
}

export type Filing = ReturnType<typeof normalizeRow>
export const MAX_ROWS = 50_000

// Compare every source field, including extra metadata, after date normalization.
// If comparison fails (e.g. deeply nested metadata), preserve both rows for review.
function signature(row: Row, filing: Filing) {
  try {
    return JSON.stringify(Object.keys(row).sort().map(key =>
      [key, key === 'filed' ? filing.filed ?? row[key] : row[key]]),
      (_, v) => {
        if (typeof v === 'number' && !Number.isFinite(v)) throw new Error('Invalid number')
        return v
      })
  } catch {
    return 'uncomparable-' + filing.index
  }
}

export function normalize(input: unknown) {
  if (!isRow(input) || !Array.isArray(input.filings)) throw new Error('Expected a filings array')
  const source: unknown[] = input.filings
  if (source.length > MAX_ROWS) throw new Error('Too many filings')
  const issues: Issue[] = []
  const filings: Filing[] = []
  const groups = new Map<string, Map<string, Filing>>()
  source.forEach((row, index) => {
    if (!isRow(row)) {
      issues.push({ code: 'invalid', rows: [index], message: 'Expected a filing object' })
      return
    }
    const filing = normalizeRow(row, index, issues)
    if (filing.id) {
      const variants = groups.get(filing.id) ?? new Map<string, Filing>()
      const key = signature(row, filing)
      const existing = variants.get(key)
      if (existing) {
        issues.push({ code: 'duplicate', rows: [existing.index, index], message: 'Equivalent filing excluded' })
        return
      }
      variants.set(key, filing)
      groups.set(filing.id, variants)
    }
    filings.push(filing)
  })

  for (const variants of groups.values()) {
    if (variants.size < 2) continue
    const rows = []
    for (const filing of variants.values()) {
      filing.conflict = true
      rows.push(filing.index)
    }
    issues.push({ code: 'conflict', rows, message: 'Different filings share an ID. Excluded from calculations.' })
  }
  return {
    company: text(input.company), note: text(input.note), source, filings, issues,
    uniqueIds: groups.size,
  }
}
