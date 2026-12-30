import { lazy, Suspense, useState } from 'react'
import { ChartSpline, Table2, TriangleAlert, ChevronLeft, ChevronRight, FileText } from 'lucide-react'
import { type Account, type Report, date, money, percent } from './display'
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
  return points
}

function Table({ points, selected }: { points: Point[], selected: string }) {
  return <div className="panel overflow-auto" tabIndex={0}>
    <table>
      <caption className="sr-only">Reported accounts in rupees by financial year</caption>
      <thead><tr>{['Financial year', 'Revenue', 'Profit / loss', 'Margin', 'Filing', 'Status'].map(h => <th key={h}>{h}</th>)}</tr></thead>
      <tbody>{points.map(({ label, account: a, status }) => <tr key={label} aria-current={label === selected ? 'true' : undefined}>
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
  const [choice, setChoice] = useState<number | null>(null)
  if (!data.accounts.length) return <section className="wrap" id="financials">
    <h2>Financial <em>performance</em></h2><p className="mt-4">No usable accounts in these filings.</p>
  </section>
  const first = data.accounts[0].year
  const last = data.accounts[data.accounts.length - 1].year
  const year = choice ?? last
  const points = pageOfYears(data, Math.floor((last - year) / 12) * 12)
  const point = points.find(p => p.label === yearLabel(year))!
  const a = point.account
  const margin = a?.marginPercent
  const events = data.timeline.filter(f => f.year === year)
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
    <div className="snapshot panel">
      <div className="fy-header">
        <div className="selector">
          <button disabled={year === first} aria-label="Previous financial year" onClick={() => setChoice(year - 1)}><ChevronLeft size={18}/></button>
          <select value={year} aria-label="Financial year" onChange={e => setChoice(Number(e.target.value))}>
            {Array.from({ length:last - first + 1 }, (_, i) =>
              <option key={i} value={last-i}>FY {yearLabel(last-i)}</option>)}
          </select>
          <button disabled={year === last} aria-label="Next financial year" onClick={() => setChoice(year + 1)}><ChevronRight size={18}/></button>
        </div>
        <small>INR · 1 Cr = 1 crore = 100 lakh</small>
      </div>
      <div aria-live="polite" aria-atomic="true" key={year}>
        {a ? <div className="figures">
          <div><b>Revenue</b><strong>{money(a.revenueInr)}</strong>Income before expenses</div>
          <div><b>Reported {(a.profitInr ?? 0) < 0 ? 'loss' : 'profit'}</b>
            <strong className={(a.profitInr ?? 0) < 0 ? 'loss' : ''}>{money(a.profitInr)}</strong>
            {a.profitInr == null ? 'No result supplied' : a.profitInr < 0 ? 'Expenses exceeded income' : 'Income left after expenses'}</div>
          <div><b>Profit margin</b><strong>{percent(margin)}</strong>
            {margin == null ? 'Requires profit and positive revenue' :
              money(Math.abs(margin),true) + (margin < 0 ? ' lost' : ' kept') + ' per ₹100 in revenue'}</div>
        </div> : <p className="empty-fy">{point.status} for FY {point.label}. Revenue, profit and margin are unavailable.</p>}
        {a?.unusual && <a href="#data-quality" className="flag amber"><TriangleAlert size={16}/>Figures need verification. See Filing Explorer →</a>}
        <div className="fy-events">
          <FileText size={17}/>
          <div>{events.slice(0, 5).map(f => <p key={f.index}>
            <b>{f.revised ? 'Revised ' : ''}{f.form ?? 'Unknown form'}</b> · {f.id || 'No ID'} · {date(f.filed)}
            {f.form === 'Accounts' && (a?.index === f.index ? ' · Used in figures' : ' · Reference only')}
            {f.shareholders != null && ' · ' + f.shareholders + ' shareholders'}
          </p>)}
          {!events.length && <p>No filings identify this financial year.</p>}
          {events.length > 5 && <a href="#filings" className="underline">Browse all source filings</a>}</div>
        </div>
      </div>
    </div>
    {table ? <Table points={points} selected={point.label}/> : <Suspense fallback={<p role="status">Loading charts…</p>}>
      <Charts points={points} selected={point.label}/>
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
