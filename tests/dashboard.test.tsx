import { renderToStaticMarkup } from 'react-dom/server'
import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import Overview from '../src/Overview'
import Financials from '../src/Financials'
import Timeline from '../src/Timeline'
import Records from '../src/Records'
import { processFilings } from '../src/processFilings'
import { money } from '../src/display'

function render(input: unknown) {
  const data = processFilings(input)
  return renderToStaticMarkup(<>
    <Overview data={data}/>
    <Timeline data={data}/>
    <Financials data={data}/>
    <Records data={data}/>
  </>)
}

it('distinguishes rounded dashboard amounts from exact INR amounts', () => {
  expect(money(112_460_000)).toBe('₹11.25 Cr')
  expect(money(112_460_000, true)).toBe('₹11,24,60,000')
  expect(money(-310_000)).toBe('−₹3.1 lakh')
  expect(money(0)).toBe('₹0')
  expect(money(null)).toBe('Unavailable')
})

it('shows the financial story and review warnings for the original filings', () => {
  const html = render(JSON.parse(readFileSync('public/data/filings.json', 'utf8')))
  for (const value of ['Tarangini Packaging', '₹11.25 Cr', '9.10%', 'First reported profit',
    'Revised accounts', 'Meera Joshi, Farah Khan', 'Loan dates out of order', 'Unusual financial figures'])
    expect(html).toContain(value)
})

it('renders missing data safely and escapes source text', () => {
  const html = render({ company: '<script>alert(1)</script>', filings: [null, {}] })
  expect(html).toContain('No accounts')
  expect(html).toContain('No financial accounts available')
  expect(html).not.toMatch(/<script>|NaN|undefined|₹0/)
})
