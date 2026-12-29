import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { normalize } from '../src/normalize'

const original = readFileSync('public/data/filings.json', 'utf8')
const account = {
  id: 'example', form: 'Accounts', filed: '2020-02-29', financial_year: '2018-19',
  revenue: 1.1, profit: -0.2, unit: 'lakhs',
}

describe('normalization', () => {
  it('preserves all 19 source rows and resolves the equivalent duplicate by date', () => {
    const data = JSON.parse(original)
    const result = normalize(data)
    expect(data).toEqual(JSON.parse(original))
    expect(result.source).toHaveLength(19)
    expect(result.uniqueIds).toBe(18)
    expect(result.filings).toHaveLength(18)
    expect(result.filings.filter(f => f.id === 'S1081')).toMatchObject([
      { filed: '2019-10-29', year: 2018, revenueInr: 21_470_000 },
    ])
    expect(result.issues).toMatchObject([{ code: 'duplicate', rows: [6, 7] }])
  })

  it('normalizes every monetary field and preserves losses', () => {
    const { filings } = normalize(JSON.parse(original))
    const get = (id: string) => filings.find(f => f.id === id)
    expect(get('S1014')).toMatchObject({ revenueInr: 1_840_000, profitInr: -310_000 })
    expect(get('S1042')).toMatchObject({ revenueInr: 9_640_000, profitInr: 410_000 })
    expect(get('S1204')).toMatchObject({ revenueInr: 63_800_000, profitInr: 5_400_000 })
    expect(get('S1001')?.capitalInr).toBe(100_000)
    expect(get('S1077')?.raisedInr).toBe(4_500_000)
    expect(get('S1102')?.amountInr).toBe(12_000_000)
    expect(get('S1190')?.amountInr).toBe(12_000_000)
  })

  it('keeps distinct variants of one ID, including changed metadata', () => {
    const result = normalize({ filings: [
      account, { ...account, profit: 2 }, { ...account, note: 'Revised' }, account,
    ] })
    expect(result.uniqueIds).toBe(1)
    expect(result.filings.map(f => f.conflict)).toEqual([true, true, true])
    expect(result.issues).toContainEqual(expect.objectContaining({ code: 'conflict', rows: [0, 1, 2] }))
  })

  it('validates calendar dates and year labels independently', () => {
    const { filings } = normalize({ filings: [
      account, { ...account, id: 'b', filed: '29/02/2021' },
      { ...account, id: 'c', financial_year: '2020-22' },
    ] })
    expect(filings).toMatchObject([
      { filed: '2020-02-29', year: 2018 }, { filed: null, year: 2018 },
      { filed: '2020-02-29', year: null },
    ])
  })

  it('supports decimal strings and rejects unsafe, blank, sub-paise or unknown amounts', () => {
    const values = ['12.34', 1e300, ' ', '0.001', null, NaN, Infinity, '10 USD', true, {}]
    const result = normalize({ filings: values.map((revenue, i) => ({
      ...account, id: String(i), unit: 'rupees', revenue,
    })) })
    expect(result.filings.map(f => f.revenueInr)).toEqual([12.34, ...Array(9).fill(null)])
    expect(result.filings.every(f => f.profitInr === -0.2)).toBe(true)
    expect(normalize({ filings: [{ ...account, unit: 'millions' }] }).filings[0])
      .toMatchObject({ revenueInr: null, profitInr: null })
  })
})
