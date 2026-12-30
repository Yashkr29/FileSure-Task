import { useState } from 'react'
import { ChevronDown, Users, BookOpen, UserRound } from 'lucide-react'
import { date, money, type Report } from './display'
import { yearLabel, type Filing } from './normalize'

const categories = {
  'All events': [],
  'Accounts': ['Accounts', 'Annual return'],
  'Leadership': ['Director joined', 'Director left', 'Incorporation'],
  'Funding': ['Share allotment'],
  'Loans': ['Loan registered', 'Loan repaid'],
}

function describe(f: Filing) {
  const fy = f.year == null ? '' : ' · FY ' + yearLabel(f.year)
  if (f.conflict) return (f.form ?? 'Unknown filing') + fy + ' · Conflicting ID'
  switch (f.form) {
    case 'Accounts': return (f.revised ? 'Revised accounts' : 'Accounts') + fy
    case 'Incorporation': return 'Company incorporated'
    case 'Director joined': return (f.name ?? 'Director') + ' joined the board'
    case 'Director left': return (f.name ?? 'Director') + ' left the board'
    case 'Share allotment': return f.raisedInr == null ? f.form : money(f.raisedInr) + ' raised through shares'
    default: return (f.form ?? 'Unknown filing') + fy
  }
}

function details(f: Filing) {
  if (f.conflict) return 'Excluded from calculations'
  switch (f.form) {
    case 'Accounts': return 'Revenue ' + money(f.revenueInr) + ' · ' +
      (f.profitInr != null && f.profitInr < 0 ? 'Loss ' + money(-f.profitInr) : 'Profit ' + money(f.profitInr))
    case 'Incorporation': return 'Initial capital ' + money(f.capitalInr) + (f.directors.length ? ' · ' + f.directors.join(', ') : '')
    case 'Annual return': return 'Shareholders · ' + (f.shareholders ?? 'Unavailable')
    case 'Share allotment': return 'Shares allotted · ' + (f.shares?.toLocaleString('en-IN') ?? 'Unavailable')
    case 'Loan registered':
    case 'Loan repaid': return (f.lender ?? 'Lender unavailable') + ' · ' + money(f.amountInr)
    default: return ''
  }
}

function Story({ data }: { data: Report }) {
  const directors = new Set<string>()
  for (const f of data.timeline) {
    if (!f.filed || f.conflict) continue
    if (f.form === 'Incorporation') f.directors.forEach(name => directors.add(name))
    if (f.name && f.form === 'Director joined') directors.add(f.name)
    if (f.name && f.form === 'Director left') directors.delete(f.name)
  }
  const { latest, shareholders, shareholderYear } = data.metrics
  const first = data.accounts[0]
  const profit = data.accounts.find(a => (a.profitInr ?? 0) > 0)
  return <aside>
    <div className="story panel">
      <BookOpen size={24}/>
      <h3>In <em>brief</em></h3>
      {first && <p>Accounts begin in FY {first.label}.
        {first.revenueInr != null && ' Revenue was ' + money(first.revenueInr) + '.'}
        {first.profitInr != null && (first.profitInr === 0 ? ' The company broke even.' :
          ' The company reported a ' + (first.profitInr < 0 ? 'loss' : 'profit') + ' of ' + money(Math.abs(first.profitInr)) + '.')}</p>}
      {profit && profit !== first && <p>The first reported profit came in FY {profit.label}.</p>}
      {latest && latest !== first && latest.revenueInr != null && <p>In FY {latest.label}, revenue reached {money(latest.revenueInr)}.{latest.unusual && ' This figure needs review.'}</p>}
      {!first && <p>No financial accounts available.</p>}
    </div>
    <div className="people panel">
      <div><UserRound/><div><small>Directors in the latest available records</small><b>{[...directors].join(', ') || 'Unavailable'}</b></div></div>
      <div><Users/><div><small>Shareholders {shareholderYear && '· FY ' + shareholderYear}</small><b>{shareholders ?? 'Unavailable'}</b></div></div>
    </div>
  </aside>
}

function headline(f: Filing, selected: Map<number, string>) {
  return selected.get(f.index) ?? describe(f)
}

function Year({ year, entries, review, selected }: {
  year:string, entries:Filing[], review:Set<number>, selected:Map<number, string>
}) {
  const [limit, setLimit] = useState(15)
  const lead = entries.find(f => f.revised) ?? entries.find(f => f.form === 'Director joined')
    ?? entries.find(f => f.form !== 'Accounts' && f.form !== 'Annual return') ?? entries[0]
  return <details className="year">
    <summary>
      <b>{year}</b><span>{headline(lead, selected)}
      {entries.length > 1 && <small> +{entries.length - 1} more</small>}</span>
      <ChevronDown/>
    </summary>
    {entries.slice(0, limit).map(f => <article key={f.index}>
      <small>{date(f.filed)} · {f.id ?? 'No ID'}</small>
      <h4>{describe(f)}</h4><p>{details(f)}</p>
      {review.has(f.index) && <a className="amber" href="#data-quality">Check filing notes →</a>}
    </article>)}
    {limit < entries.length && <button className="more" onClick={() => setLimit(limit + 15)}>More events</button>}
  </details>
}

export default function Timeline({ data }: { data: Report }) {
  const [filter, setFilter] = useState<keyof typeof categories>('All events')
  const [limit, setLimit] = useState(12)
  const forms: string[] = categories[filter]
  const groups = new Map<string, Filing[]>()
  for (const f of data.timeline) {
    if (forms.length && !forms.includes(f.form ?? '')) continue
    const year = f.filed?.slice(0, 4) ?? 'Undated'
    const entries = groups.get(year) ?? []
    entries.push(f)
    groups.set(year, entries)
  }
  const review = new Set(data.issues.filter(i => i.code !== 'duplicate').flatMap(i => i.rows))
  const selected = new Map<number, string>()
  const firstProfit = data.accounts.find(a => (a.profitInr ?? 0) > 0)
  for (const a of data.accounts) {
    const fy = ' · FY ' + a.label
    if (a.unusual) selected.set(a.index, 'Unusual figures reported' + fy)
    else if (a.revised) selected.set(a.index, 'Revised accounts' + fy)
    else if (a === firstProfit) selected.set(a.index, 'First reported profit of ' + money(a.profitInr) + fy)
    else if (a.profitInr != null && a.profitInr < 0) selected.set(a.index, money(-a.profitInr) + ' loss' + fy)
    else if (a.revenueInr != null) selected.set(a.index, money(a.revenueInr) + ' in revenue' + fy)
  }
  return <section className="wrap" id="timeline">
    <div className="section-head">
      <h2>Company <em>timeline</em></h2>
      <select aria-label="Filter timeline" value={filter} onChange={e => {
        setFilter(e.target.value as keyof typeof categories)
        setLimit(12)
      }}>
        {Object.keys(categories).map(c => <option key={c}>{c}</option>)}
      </select>
    </div>
    <div className="journey grid gap-5">
      <Story data={data}/>
      <div className="years panel">
        <small>By filing date · Select a year to see its filings</small>
        {[...groups].slice(0, limit).map(([year, entries]) =>
          <Year key={filter + year} year={year} entries={entries} review={review} selected={selected}/>)}
        {groups.size === 0 && <p>No matching filings.</p>}
        {groups.size > limit && <button className="more" onClick={() => setLimit(limit + 12)}>Show more years</button>}
      </div>
    </div>
  </section>
}
