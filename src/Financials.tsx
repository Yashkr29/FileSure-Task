import { lazy, Suspense, useState } from 'react'
import { ChartSpline, Table2, TriangleAlert } from 'lucide-react'
import { type Account, type Report, money, percent } from './display'
import { yearLabel } from './normalize'

const Charts = lazy(() => import('./Charts'))
export type Point = {
  label: string, account?: Account, revenue: number | null, profit: number | null, status: string
}

function pageOfYears(data: Report, offset: number) {
  const byYear = new Map(data.accounts.map(a => [a.year, a]))
  const end = data.accounts.at(-1)!.year - offset
  const first = data.accounts[0].year
  const points: Point[] = []
  for (let y = Math.max(first, end - 11); y <= end; y++) {
    const account = byYear.get(y)
    const label = yearLabel(y)
    const status = !account ? (data.missingYears.includes(label) ? 'Missing accounts' : 'Unresolved accounts')
      : account.unusual ? 'Check figures' : account.revised ? 'Revised' : 'Reported'
    points.push({ label, account, revenue: account?.revenueInr ?? null, profit: account?.profitInr ?? null, status })
  }
  return { points, older: end - first >= 12 }
}

function Table({ points }: { points: Point[] }) {
  return <div className="panel overflow-auto" tabIndex={0}>
    <table>
      <caption className="sr-only">Reported accounts in rupees by financial year</caption>
      <thead><tr>{['Financial year', 'Revenue', 'Profit / loss', 'Margin', 'Filing', 'Status'].map(h => <th key={h}>{h}</th>)}</tr></thead>
      <tbody>{points.map(({ label, account: a, status }) => <tr key={label}>
        <th scope="row">{label}</th>
        <td>{money(a?.revenueInr, true)}</td>
        <td className={(a?.profitInr ?? 0) < 0 ? 'loss' : ''}>{money(a?.profitInr, true)}</td>
        <td>{percent(a?.marginPercent)}</td>
        <td>{a?.id ?? '—'}</td>
        <td className={a?.unusual ? 'amber' : ''}>{status}</td>
      </tr>)}</tbody>
    </table>
  </div>
}

export default function Financials({ data }: { data: Report }) {
  const [table, setTable] = useState(false)
  const [offset, setOffset] = useState(0)
  if (!data.accounts.length) return <section className="wrap" id="financials">
    <h2>Financial <em>performance</em></h2><p className="mt-4">No usable accounts in these filings.</p>
  </section>
  const { points, older } = pageOfYears(data, offset)
  const flags = points.filter(p => p.account?.unusual)
  const gaps = points.filter(p => !p.account)
  const { profitableYears, lossYears } = data.metrics
  const firstProfit = data.accounts.find(a => (a.profitInr ?? 0) > 0)
  return <section className="wrap" id="financials">
    <div className="section-head">
      <h2>Financial <em>performance</em></h2>
      <div className="switch" role="group" aria-label="Display financials">
        <button aria-pressed={!table} onClick={() => setTable(false)}><ChartSpline/>Charts</button>
        <button aria-pressed={table} onClick={() => setTable(true)}><Table2/>Table</button>
      </div>
    </div>
    <div className="figures panel">
      <div><small>Revenue · FY {data.metrics.latest?.label}</small><strong>{money(data.metrics.latest?.revenueInr)}</strong>Before expenses</div>
      <div><small>Reported profit</small><strong>{money(data.metrics.latest?.profitInr)}</strong>After expenses</div>
      <div><small>Profit margin</small><strong>{percent(data.metrics.latest?.marginPercent)}</strong>Profit as a share of revenue</div>
    </div>
    {(offset > 0 || older) && <div className="flex gap-5 mb-4">
      <button disabled={!older} onClick={() => setOffset(offset + 12)}>← Earlier years</button>
      <button disabled={!offset} onClick={() => setOffset(offset - 12)}>Later years →</button>
    </div>}
    {table ? <Table points={points}/> : <Suspense fallback={<p role="status">Loading charts…</p>}>
      <Charts points={points}/>
    </Suspense>}
    <div className="notes">
      {firstProfit && <p>First reported profit · {money(firstProfit.profitInr)} in FY {firstProfit.label}</p>}
      {(profitableYears + lossYears > 0) && <p>Across all accounts, the company reported a profit in <b>{profitableYears} {profitableYears === 1 ? 'year' : 'years'}</b> and a loss in <b>{lossYears} {lossYears === 1 ? 'year' : 'years'}</b>.</p>}
      {gaps.map(p => <p key={p.label}>{p.status} for FY {p.label}. The gap does not mean zero.</p>)}
      {flags.map(p => <a href="#data-quality" className="amber" key={p.label}><TriangleAlert size={16}/>
        FY {p.label} differs sharply from nearby years. Review the reported figures →</a>)}
    </div>
  </section>
}
