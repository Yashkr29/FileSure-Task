import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { processFilings } from '../src/processFilings'

const source = JSON.parse(readFileSync('public/data/filings.json', 'utf8'))
const result = processFilings(source)
const account = {
  form: 'Accounts', id: 'a', filed: '2021-01-01', financial_year: '2019-20',
  unit: 'rupees', revenue: 100, profit: -10,
}

it('reports the latest financial year and exact INR values', () => {
  expect(result.uniqueIds).toBe(18)
  expect(result.metrics).toMatchObject({
    accountYears: 8, initialCapitalInr: 100_000, shareholders: 5, shareholderYear: '2022-23',
    profitableYears: 6, lossYears: 2,
    latest: { id: 'S1266', label: '2024-25', revenueInr: 112_460_000, profitInr: 10_230_000 },
  })
  expect(result.metrics.latest?.marginPercent).toBeCloseTo(9.0966, 3)
  expect(processFilings({ filings: [...source.filings].reverse() }).metrics.latest?.id).toBe('S1266')
})

it('uses the explicit revision, retains both filings and leaves a gap', () => {
  expect(result.accounts.map(f => f.year)).toEqual([2016, 2017, 2018, 2019, 2021, 2022, 2023, 2024])
  expect(result.missingYears).toEqual(['2020-21'])
  expect(result.accounts.find(f => f.year === 2021)).toMatchObject({
    id: 'S1171', revenueInr: 41_290_000, profitInr: 2_980_000,
  })
  expect(result.timeline.find(f => f.id === 'S1166')).toMatchObject({ revenueInr: 40_290_000 })
  expect(result.issues.find(i => i.code === 'revised')?.rows).toEqual([12, 13])
})

it('flags the unusual amounts without changing the reported unit or amounts', () => {
  expect(result.accounts.filter(f => f.unusual)).toMatchObject([
    { id: 'S1239', revenueInr: 891_000, profitInr: 77_000 },
  ])
  expect(result.source[17]).toMatchObject({ unit: 'lakhs', revenue: 8.91, profit: 0.77 })
  expect(result.issues.find(i => i.code === 'unusual-amount')?.rows).toEqual([17])
})

it('flags potential chronology only when the lender and amount match', () => {
  expect(result.issues.find(i => i.code === 'possible-loan-chronology')?.rows).toEqual([14, 8])
  const loans = [source.filings[8], source.filings[14]]
  for (const change of [{ lender: 'Other' }, { amount_inr: 123 }, { filed: '2023-01-01' }]) {
    expect(processFilings({ filings: [loans[0], { ...loans[1], ...change }] }).issues).toEqual([])
  }
})

it('orders events by filing date and selects accounts by FY independently', () => {
  const data = processFilings({ filings: [
    account, { ...account, id: 'b', financial_year: '2017-18', filed: '2022-10-01' },
    { ...account, id: 'c', financial_year: '2018-19', filed: 'bad' },
  ] })
  expect(data.timeline.map(f => f.id)).toEqual(['a', 'b', 'c'])
  expect(data.metrics.latest?.id).toBe('a')
  expect(data.metrics.latest?.marginPercent).toBe(-10)
})

it('does not pick an arbitrary conflicting or ambiguous account', () => {
  for (const id of ['a', 'b']) {
    const data = processFilings({ filings: [account, { ...account, id, revenue: 200 }] })
    expect(data.filings).toHaveLength(2)
    expect(data.metrics.latest).toBeNull()
    expect(data.issues.map(i => i.code)).toContain('ambiguous-year')
  }
})

it('handles empty and partially valid datasets without fabricating amounts', () => {
  expect(processFilings({ filings: [] }).metrics).toMatchObject({ latest: null, accountYears: 0 })
  const data = processFilings({ filings: [null, false, 42, {}, { ...account, revenue: 0, profit: null }] })
  expect(data.metrics.latest).toMatchObject({ marginPercent: null, revenueInr: 0, profitInr: null })
  expect(data.issues.length).toBeGreaterThan(0)
  expect(processFilings({ filings: [{ ...account, revenue: null }] }).metrics.latest)
    .toMatchObject({ marginPercent: null, revenueInr: null, profitInr: -10 })
  for (const input of [undefined, null, [], 'x', {}, { filings: 12 }])
    expect(() => processFilings(input)).toThrow('Expected a filings array')
})
