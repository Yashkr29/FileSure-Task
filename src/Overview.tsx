import { useRef, useState } from 'react'
import { ArrowRight, ArrowUpRight, ChartNoAxesCombined, Menu, Plus, X } from 'lucide-react'
import { date, money, type Report } from './display'

export function Brand() {
  return <a className="brand" href="#overview"><img width="33" height="35" src="/mark.svg" alt=""/>FileSure</a>
}

function Header() {
  const [open, setOpen] = useState(false)
  const menu = useRef<HTMLButtonElement>(null)
  return <header className="wrap flex items-center justify-between" onKeyDown={e => {
    if (e.key === 'Escape' && open) { setOpen(false); menu.current?.focus() }
  }} onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false) }}>
    <Brand/>
    <button ref={menu} className="menu" aria-label="Toggle navigation" aria-controls="navigation"
      aria-expanded={open} onClick={() => setOpen(!open)}>
      {open ? <X/> : <Menu/>}
    </button>
    <nav id="navigation" className={open ? 'open' : ''} aria-label="Sections" onClick={() => setOpen(false)}>
      <a href="#overview">Overview</a>
      <a href="#timeline">Journey</a>
      <a href="#financials">Financials</a>
      <a href="#data-quality">Filing Explorer</a>
    </nav>
    <a className="pill filings-link" href="#filings" onClick={() => setOpen(false)}>View filings <ArrowUpRight size={17}/></a>
  </header>
}

function Model({ data }: { data: Report }) {
  const [active, setActive] = useState<number | null>(null)
  const start = data.timeline.find(f => f.form === 'Incorporation' && !f.conflict)
  const allotment = data.timeline.find(f => f.form === 'Share allotment' && !f.conflict)
  const facts = [
    start && ['Incorporation', date(start.filed), 'Initial capital · ' + money(start.capitalInr)],
    allotment && ['Share allotment', date(allotment.filed), 'Amount raised · ' + money(allotment.raisedInr)],
  ]
  return <figure className="model" onKeyDown={e => { if (e.key === 'Escape') setActive(null) }}>
    <img src="/packaging.webp" width="1350" height="900" fetchPriority="high"
      alt="Concept model of a packaging factory with cartons, a conveyor and a truck"/>
    {facts.map((fact,i) => fact && <button key={i} type="button" className={'pin pin-' + i}
      aria-expanded={active === i} aria-label={fact[0]} onBlur={() => setActive(null)}
      onClick={() => setActive(active === i ? null : i)}>
      <Plus size={19} strokeWidth={2.8}/>
      {active === i && <span role="status"><b>{fact[0]}</b>{fact[1]}<br/>{fact[2]}</span>}
    </button>)}
    <figcaption>Concept illustration</figcaption>
  </figure>
}

export default function Overview({ data }: { data: Report }) {
  const { latest, initialCapitalInr } = data.metrics
  const start = data.timeline.find(f => f.form === 'Incorporation' && f.filed && !f.conflict)
  const name = data.company || 'Company overview'
  const suffix = name.match(/\s+(private limited)$/i)?.[1]
  return <div className="hero" id="overview">
    <Header/>
    <div className="wrap intro">
      <div className="copy">
        <div className="eyebrow">Company story <span>·</span> {data.uniqueIds} unique filing IDs</div>
        <h1>{suffix ? <>{name.slice(0, -suffix.length)}<em>{suffix}</em></> : name}</h1>
        <p>{start && initialCapitalInr != null && <>The company started in {start.filed!.slice(0,4)} with <b>{money(initialCapitalInr)}</b> in capital. </>}
          {latest?.revenueInr != null ? <>In FY {latest.label}, it reported <b>{money(latest.revenueInr)}</b> in revenue{latest.profitInr != null &&
            <> and {latest.profitInr < 0 ? 'a loss of ' : ''}<b>{money(Math.abs(latest.profitInr))}</b>{latest.profitInr >= 0 && ' in profit'}</>}.{latest.unusual && ' These figures need verification.'}</> :
            latest ? 'Latest revenue unavailable.' : 'No accounts available.'}</p>
        <div className="actions flex items-center flex-wrap">
          <a className="pill" href="#timeline">Explore journey <ArrowRight size={18}/></a>
          <a className="link" href="#financials"><ChartNoAxesCombined size={19}/>View financials</a>
        </div>
      </div>
      <Model data={data}/>
    </div>
  </div>
}
