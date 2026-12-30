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

function Finding({ issue, data }: { issue: Issue, data: Report }) {
  const [open, setOpen] = useState(false)
  const [limit, setLimit] = useState(5)
  const resolved = issue.code === 'duplicate' || issue.code === 'revised'
  const missing = issue.code === 'missing-year'
  const Icon = resolved ? CheckCircle2 : missing ? CircleDashed : TriangleAlert
  return <details className="finding" onToggle={e => setOpen(e.currentTarget.open)}>
    <summary>
      <Icon className={resolved ? 'green' : missing ? '' : 'amber'}/>
      <div><b>{titles[issue.code]}</b><p>{issue.message}</p></div>
      <small className={resolved ? 'green' : missing ? '' : 'amber'}>{resolved ? 'Resolved' : missing ? 'Unavailable' : 'Review'}</small>
      <ChevronDown/>
    </summary>
    {missing && <p className="p-5">No zero or estimated value was added. The charts leave this year blank.</p>}
    {open && <div className="grid gap-3 sm:grid-cols-2">
      {issue.rows.slice(0, limit).map(i => <Raw key={i} row={data.source[i]}/>)}
      {issue.rows.length > limit && <button className="more" onClick={() => setLimit(limit + 5)}>More records</button>}
    </div>}
  </details>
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
  const [limit, setLimit] = useState(10)
  return <>
    <section className="wrap" id="data-quality">
      <div className="section-head"><h2>Data <em>quality</em></h2>
        <small>All amounts converted to INR · 1 crore = 100 lakh</small>
      </div>
      <div className="panel list">
        {!data.issues.length && <p className="py-5">No issues detected in the supplied records.</p>}
        {data.issues.slice(0, limit).map((issue, i) => <Finding key={i} issue={issue} data={data}/>)}
        {data.issues.length > limit && <button className="more" onClick={() => setLimit(limit + 10)}>More findings</button>}
      </div>
    </section>
    <Sources data={data}/>
    <footer><div className="wrap">
      <Brand/><p>{data.note} Hero image is illustrative.</p>
      <a href="#overview">Back to top <ArrowUp size={16}/></a>
    </div></footer>
  </>
}
