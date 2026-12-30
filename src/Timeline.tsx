import { useMemo, useState } from 'react'
import { ArrowLeft, ArrowRight, ChevronDown, Users, Check, UserRound } from 'lucide-react'
import { date, money, type Report } from './display'
import { yearLabel, type Filing } from './normalize'

import { buildJourney } from './journey'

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

function People({ data }: { data: Report }) {
  const directors = new Set<string>()
  for (const f of data.timeline) {
    if (!f.filed || f.conflict) continue
    if (f.form === 'Incorporation') f.directors.forEach(name => directors.add(name))
    if (f.name && f.form === 'Director joined') directors.add(f.name)
    if (f.name && f.form === 'Director left') directors.delete(f.name)
  }
  const { shareholders, shareholderYear } = data.metrics
  return <aside className="people panel">
      <div><UserRound/><div><small>Directors in the latest available records</small><b>{[...directors].join(', ') || 'Unavailable'}</b></div></div>
      <div><Users/><div><small>Shareholders {shareholderYear && '· FY ' + shareholderYear}</small><b>{shareholders ?? 'Unavailable'}</b></div></div>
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

function Years({ data, entries }: { data: Report, entries:Filing[] }) {
  const [filter, setFilter] = useState<keyof typeof categories>('All events')
  const [limit, setLimit] = useState(12)
  const forms: string[] = categories[filter]
  const groups = new Map<string, Filing[]>()
  for (const f of entries) {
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
  return <div className="years panel">
    <div className="year-head">
      <b>Filing milestones</b>
      <select aria-label="Filter timeline" value={filter} onChange={e => {
        setFilter(e.target.value as keyof typeof categories)
        setLimit(12)
      }}>
        {Object.keys(categories).map(c => <option key={c}>{c}</option>)}
      </select>
    </div>
        <small>By filing date · Select a year to see its filings</small>
        {[...groups].slice(0, limit).map(([year, entries]) =>
          <Year key={filter + year} year={year} entries={entries} review={review} selected={selected}/>)}
        {groups.size === 0 && <p>No matching filings.</p>}
        {groups.size > limit && <button className="more" onClick={() => setLimit(limit + 12)}>Show more years</button>}
      </div>
}
export default function Timeline({ data }: { data: Report }) {
  const chapters = useMemo(() => buildJourney(data), [data])
  const [current, setCurrent] = useState(0)
  const [visited, setVisited] = useState([0])
  const [all, setAll] = useState(false)
  const chapter = chapters[current]
  function visit(index: number) {
    setCurrent(index)
    setVisited(prev => prev.includes(index) ? prev : [...prev, index])
    setAll(false)
  }
  return <section className="wrap" id="timeline">
    <div className="section-head">
      <h2>The Company <em>Journey</em></h2>
      {chapter && <div className="progress">
        <span aria-live="polite">{visited.length} of {chapters.length} chapters explored</span>
        <progress value={visited.length} max={chapters.length} aria-label="Chapters explored"/>
      </div>}
    </div>
    {chapter && <div className="chapters" role="group" aria-label="Choose a chapter">
      {chapters.map((item, i) => <button key={item.icon} className={'chapter tone-' + item.icon}
        aria-pressed={i === current} aria-controls="story" onClick={() => visit(i)}>
        <span className="chapter-number">Chapter 0{i + 1}</span>
        <img src={'/chapter-' + item.icon + '.webp'} width="130" height="130" alt=""/>
        <strong>{item.title}</strong>
        <span className="dates">{item.years}</span>
        <span className="chapter-mark">{visited.includes(i) ? <Check size={16} aria-label="Explored"/> : <ArrowRight size={16}/>}</span>
      </button>)}
    </div>}
    <div id="story" className="journey grid gap-5">
      <div>
        <article className="story panel">
          <div key={current} aria-live="polite">
            <small>{chapter ? chapter.years + ' · Filing years' : 'Filing years unavailable'}</small>
            <h3>{chapter?.title ?? 'No dated milestones'}</h3>
            <p>{chapter?.story}</p>
            {!data.accounts.length && <p>No financial accounts available.</p>}
          </div>
          {chapters.length > 1 && <div className="story-buttons">
            <button disabled={!current} onClick={() => visit(current - 1)}><ArrowLeft size={16}/> Previous</button>
            {current < chapters.length - 1 ?
              <button onClick={() => visit(current + 1)}>Next chapter <ArrowRight size={16}/></button>
              : <a href="#financials">Financials <ArrowRight size={16}/></a>}
          </div>}
        </article>
      </div>
      <div className="milestones">
        <Years key={all ? 'all' : current} entries={all || !chapter ? data.timeline : chapter.events} data={data}/>
        {chapter && <button className="all-years" onClick={() => setAll(!all)} aria-pressed={all}>
          {all ? 'Return to chapter' : 'View all filing years'} <ChevronDown size={16}/>
        </button>}
      </div>
    </div>
    <People data={data}/>
  </section>
}
