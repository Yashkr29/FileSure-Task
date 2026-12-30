import { useMemo, useState } from 'react'
import { ArrowUp, CheckCircle2, ChevronDown, CircleDashed, Download, Search, TriangleAlert } from 'lucide-react'
import type { Report } from './display'
import { text, type Issue } from './normalize'
import { Brand } from './Overview'

const titles = {
  'duplicate': 'Duplicate filing',
  'revised': 'Revised accounts',
  'missing-year': 'Missing financial year',
  'possible-loan-chronology': 'Loan dates out of order',
  'unusual-amount': 'Unusual financial figures',
  'ambiguous-year': 'Competing accounts',
  'conflict': 'Conflicting filing ID',
  'invalid': 'Invalid or missing information',
}

function Raw({ row }: { row: unknown }) {
  let json
  try { json = JSON.stringify(row, null, 2) }
  catch { json = 'Unable to display this record. Download the source file to inspect it.' }
  return <pre>{json}</pre>
}

const actions: Record<Issue['code'],string> = {
  'duplicate': 'We standardized the dates and counted the matching records once. Both originals are available below.',
  'revised': 'We used the account explicitly marked Revised and kept the earlier figures for reference.',
  'missing-year': 'We left a gap in both charts. No zero or estimated value was added.',
  'unusual-amount': 'We kept the amounts in the reported unit and marked them on the charts. Only the source documents can confirm the unit.',
  'possible-loan-chronology': 'We kept both dates. A shared lender and amount cannot establish loan identity, so no debt balance was inferred.',
  'conflict': 'All conflicting rows remain visible and are excluded from the calculations.',
  'ambiguous-year': 'No version was selected for this year. The accounts require review.',
  'invalid': 'We flagged the affected record and kept its original contents for review.',
}

function statusOf(issue: Issue) {
  if (issue.code === 'duplicate' || issue.code === 'revised') return 'Resolved'
  return issue.code === 'missing-year' ? 'Missing Data' : 'Needs Verification'
}

function Finding({ issue, data }: { issue: Issue, data: Report }) {
  const [open, setOpen] = useState(false)
  const [limit, setLimit] = useState(4)
  const status = statusOf(issue)
  const resolved = status === 'Resolved'
  const missing = status === 'Missing Data'
  const Icon = resolved ? CheckCircle2 : missing ? CircleDashed : TriangleAlert
  const original = issue.rows.slice(0, limit).map(index => record(data.source[index]))
  const problem = issue.code === 'duplicate' ? 'The same filing appears with two date formats or equivalent values.'
    : issue.code === 'revised' ? 'More than one set of accounts covers the same financial year.'
    : issue.message
  return <article className="finding panel">
    <span className={'status ' + (resolved ? 'resolved' : missing ? 'missing' : 'review')}><Icon size={15}/>{status}</span>
    <h3>{titles[issue.code]}</h3>
    <p>{problem}</p>
    <button aria-expanded={open} onClick={() => setOpen(!open)}>
      {open ? 'Close details' : 'Investigate'} <ChevronDown size={16}/>
    </button>
    {open && <div className="evidence">
      <h4>As filed</h4>
      {missing && <p>No accounts supplied for this financial year.</p>}
      {original.map((f,i) => <div key={issue.rows[i]} className="original">
        <b>{text(f.id) ?? 'Row ' + (issue.rows[i] + 1)} · {text(f.form) || 'Unknown form'} {text(f.note)}</b>
        <p>{text(f.filed) || 'Date unavailable'} {text(f.financial_year) && ' · FY ' + text(f.financial_year)}</p>
        {['revenue', 'profit', 'amount_inr', 'lender'].map(field => {
          const value = f[field]
          if (typeof value !== 'number' && typeof value !== 'string') return null
          const unit = field === 'amount_inr' ? 'INR' : field === 'lender' ? '' : text(f.unit)
          return <p key={field}>{field === 'amount_inr' ? 'Amount' : field[0].toUpperCase() + field.slice(1)} · {value} {unit}</p>
        })}
        <details><summary>Original JSON <ChevronDown/></summary><Raw row={data.source[issue.rows[i]]}/></details>
      </div>)}
      {issue.rows.length > limit && <button className="more" onClick={() => setLimit(limit + 4)}>More records</button>}
      <h4>How it was handled</h4><p>{actions[issue.code]}</p>
    </div>}
  </article>
}

function record(row: unknown) {
  return typeof row === 'object' && row !== null ? row as Record<string, unknown> : {}
}

function SourceRow({ row, index, statuses }: { row: unknown, index:number, statuses?: string[] }) {
  const [open, setOpen] = useState(false)
  const f = record(row)
  return <details className="source" onToggle={e => setOpen(e.currentTarget.open)}>
    <summary><b>{text(f.id) || 'Row ' + (index + 1)}</b>
      <span>{text(f.form) || 'Unknown form'}{text(f.financial_year) && ' · FY ' + text(f.financial_year)}</span>
      <small>{text(f.filed) || 'Undated'}</small>
      <ChevronDown/>
    </summary>
    {statuses && <p className="mb-3">{statuses.join(' · ')}</p>}
    {open && <Raw row={row}/>}
  </details>
}

function Sources({ data }: { data: Report }) {
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(0)
  const status = useMemo(() => {
    const map = new Map<number, string[]>()
    for (const issue of data.issues) for (const i of issue.rows) {
      const notes = map.get(i) ?? []
      notes.push(issue.message)
      map.set(i, notes)
    }
    return map
  }, [data])
  const query = search.trim().toLowerCase()
  const results = data.source.map((row, index) => ({ row, index })).filter(({row}) => {
    if (!query) return true
    const f = record(row)
    return [f.id, f.form, f.financial_year, f.filed].some(v => text(v)?.toLowerCase().includes(query))
  })
  const start = page * 8
  return <section id="filings" className="wrap">
    <div className="section-head">
      <h2>Source <em>filings</em></h2>
      <a className="download" href={import.meta.env.BASE_URL + 'data/filings.json'} download><Download size={17}/>Download JSON</a>
    </div>
    <div className="panel list">
      <label className="search"><Search size={19}/><input type="search" aria-label="Search filings" placeholder="Search by ID, form, FY or filing date"
        value={search} onChange={e => { setSearch(e.target.value); setPage(0) }}/></label>
      {results.slice(start, start + 8).map(({row, index}) =>
        <SourceRow key={index} row={row} index={index} statuses={status.get(index)}/>)}
      <div className="pages">
        <small aria-live="polite">{results.length ? (start + 1) + '–' + Math.min(start + 8, results.length) + ' of ' + results.length + ' records' : 'No filings found'}</small>
        <button disabled={!page} onClick={() => setPage(page - 1)}>Previous</button>
        <button disabled={start + 8 >= results.length} onClick={() => setPage(page + 1)}>Next</button>
      </div>
    </div>
  </section>
}

export default function Records({ data }: { data: Report }) {
  const [limit, setLimit] = useState(6)
  const [filter, setFilter] = useState('All findings')
  const issues = filter === 'All findings' ? data.issues : data.issues.filter(i => statusOf(i) === filter)
  return <>
    <section className="wrap" id="data-quality">
      <div className="section-head">
        <h2>Filing <em>Explorer</em></h2>
        <select aria-label="Filter findings" value={filter} onChange={e => { setFilter(e.target.value); setLimit(6) }}>
          {['All findings', 'Resolved', 'Missing Data', 'Needs Verification'].map(name =>
            <option key={name} value={name}>{name} ({name === 'All findings' ? data.issues.length : data.issues.filter(i => statusOf(i) === name).length})</option>)}
        </select>
      </div>
      {!issues.length && <p>No matching findings.</p>}
      <div className="findings">
        {issues.slice(0, limit).map((issue,i) => <Finding key={filter+i} issue={issue} data={data}/>)}
      </div>
      {issues.length > limit && <button className="more" onClick={() => setLimit(limit + 6)}>More findings</button>}
    </section>
    <Sources data={data}/>
    <footer><div className="wrap">
      <Brand/><p>{data.note} Illustrations are conceptual.</p>
      <a href="#overview">Back to top <ArrowUp size={16}/></a>
    </div></footer>
  </>
}
