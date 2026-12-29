import { normalize, yearLabel, type Filing, type Issue } from './normalize'

function selectAccounts(filings: Filing[], issues: Issue[]) {
  const byYear = new Map<number, Filing[]>()
  for (const f of filings) {
    if (f.form !== 'Accounts' || f.year === null) continue
    const group = byYear.get(f.year) ?? []
    group.push(f)
    byYear.set(f.year, group)
  }

  const years = [...byYear.keys()].sort((a, b) => a - b)
  const accounts = []
  const missingYears: string[] = []
  if (years.length) {
    for (let y = years[0]; y < years[years.length - 1]; y++) {
      if (byYear.has(y)) continue
      missingYears.push(yearLabel(y))
      issues.push({ code: 'missing-year', rows: [], message: 'No accounts supplied for FY ' + yearLabel(y) })
    }
  }

  for (const year of years) {
    const group = byYear.get(year)!
    const rows = group.map(f => f.index)
    const revisions = group.filter(f => f.revised)
    const label = yearLabel(year)
    if (group.some(f => f.conflict) || (group.length > 1 && revisions.length !== 1)) {
      issues.push({ code: 'ambiguous-year', rows, message: 'Cannot select reliable accounts for FY ' + label })
      continue
    }
    const chosen = revisions[0] ?? group[0]
    if (group.length > 1) {
      issues.push({ code: 'revised', rows, message: 'Using explicitly revised accounts for FY ' + label })
    }
    const { revenueInr, profitInr } = chosen
    const marginPercent = revenueInr !== null && revenueInr > 0 && profitInr !== null
      ? profitInr / revenueInr * 100 : null
    accounts.push({ ...chosen, year, label, marginPercent, unusual: false })
  }
  return { accounts, missingYears }
}

// A local dip or spike of at least 10x against BOTH adjacent years merits review.
// Never infer a different unit, interpolate gaps or compare opposite signs.
const REVIEW_FACTOR = 10
function unusual(value: number | null, before: number | null, after: number | null) {
  if (value === null || before === null || after === null || !before || !after) return false
  if (Math.sign(before) !== Math.sign(after)) return false
  if (value && Math.sign(value) !== Math.sign(before)) return false
  const low = Math.min(Math.abs(before), Math.abs(after))
  const high = Math.max(Math.abs(before), Math.abs(after))
  return Math.abs(value) * REVIEW_FACTOR <= low || Math.abs(value) >= high * REVIEW_FACTOR
}

function checkLoans(timeline: Filing[], issues: Issue[]) {
  const firstSeen = new Map<string, Filing>()
  for (const f of timeline) {
    if (f.conflict || !f.filed || !f.lender || f.amountInr === null || f.amountInr <= 0) continue
    if (f.form !== 'Loan registered' && f.form !== 'Loan repaid') continue
    const key = JSON.stringify([f.lender.toLowerCase(), f.amountInr])
    const first = firstSeen.get(key)
    if (!first) firstSeen.set(key, f)
    else if (first.form === 'Loan repaid' && f.form === 'Loan registered') {
      if (first.filed! < f.filed) {
        issues.push({
          code: 'possible-loan-chronology', rows: [first.index, f.index],
          message: 'A repayment was filed before registration for the same lender and amount. Loan identity is unknown.',
        })
      }
      firstSeen.set(key, f)
    }
  }
}

export function processFilings(input: unknown) {
  const data = normalize(input)
  const { filings, issues } = data
  const timeline = [...filings].sort((a, b) => {
    if (!a.filed || !b.filed) return Number(!a.filed) - Number(!b.filed)
    return a.filed.localeCompare(b.filed)
  })
  const { accounts, missingYears } = selectAccounts(filings, issues)
  for (let i = 1; i < accounts.length - 1; i++) {
    const prev = accounts[i - 1], current = accounts[i], next = accounts[i + 1]
    if (prev.year + 2 !== next.year) continue
    const fields = (['revenueInr', 'profitInr'] as const)
      .filter(key => unusual(current[key], prev[key], next[key]))
    if (fields.length) {
      current.unusual = true
      issues.push({
        code: 'unusual-amount', rows: [current.index],
        message: 'Check FY ' + current.label + ' against adjacent years. Reported values retained for ' +
          fields.map(key => key.replace('Inr', '')).join(' and ') + '.',
      })
    }
  }
  checkLoans(timeline, issues)

  const latest = accounts.at(-1) ?? null
  const incorporation = timeline.find(f => !f.conflict && f.form === 'Incorporation' && f.filed)
  const latestReturn = filings.reduce<Filing | null>((last, f) => {
    if (f.conflict || f.form !== 'Annual return' || f.year === null || f.shareholders === null) return last
    return f.year > (last?.year ?? 0) ? f : last
  }, null)
  const metrics = {
    accountYears: accounts.length,
    latest,
    initialCapitalInr: incorporation?.capitalInr ?? null,
    shareholders: latestReturn?.shareholders ?? null,
    shareholderYear: latestReturn?.year == null ? null : yearLabel(latestReturn.year),
    profitableYears: accounts.filter(f => (f.profitInr ?? 0) > 0).length,
    lossYears: accounts.filter(f => (f.profitInr ?? 0) < 0).length,
  }
  return { ...data, timeline, accounts, missingYears, metrics }
}
