import { useState } from 'react'
import { ArrowUpRight, CalendarDays, ChartNoAxesCombined, CircleHelp, FileStack, Layers, Landmark, Menu, Percent, Wallet, X, type LucideIcon } from 'lucide-react'
import { date, money, percent, type Report } from './display'

export function Brand() {
  return <a className="brand" href="#overview"><Layers size={29} strokeWidth={2.6}/>FileSure</a>
}

function Header() {
  const [open, setOpen] = useState(false)
  return <header className="wrap flex items-center justify-between" onKeyDown={e => {
    if (e.key === 'Escape') setOpen(false)
  }}>
    <Brand/>
    <nav className={open ? 'open' : ''} aria-label="Sections" onClick={() => setOpen(false)}>
      {['Overview', 'Financials', 'Timeline', 'Data quality'].map(label =>
        <a key={label} href={'#' + label.toLowerCase().replace(' ', '-')}>{label}</a>)}
    </nav>
    <a className="pill filings-link" href="#filings" onClick={() => setOpen(false)}>View filings <ArrowUpRight size={17}/></a>
    <button className="menu" aria-label="Toggle menu" aria-expanded={open} onClick={() => setOpen(!open)}>
      {open ? <X/> : <Menu/>}
    </button>
  </header>
}

function Metric({ icon: Icon, label, value, period, help }: {
  icon: LucideIcon, label: string, value: string, period: string, help: string
}) {
  const [active, setActive] = useState(false)
  return <article className="metric panel">
    <div className="flex items-center gap-2.5">
      <span className="symbol"><Icon size={19}/></span>
      <h2>{label}</h2>
      <button aria-expanded={active} aria-label={'Explain ' + label} className="explain"
        onClick={() => setActive(!active)} onBlur={() => setActive(false)}
        onKeyDown={e => { if (e.key === 'Escape') setActive(false) }}>
        <CircleHelp size={16}/>
      </button>
    </div>
    {active && <p className="hint">{help}</p>}
    <strong className={value.length > 14 ? 'long' : ''}>{value}</strong>
    <small>{period}</small>
  </article>
}

export default function Overview({ data }: { data: Report }) {
  const { latest, initialCapitalInr } = data.metrics
  const incorporated = data.timeline.find(f => f.form === 'Incorporation' && f.filed && !f.conflict)
  const name = data.company || 'Company overview'
  const suffix = name.match(/\s+(private limited)$/i)?.[1]
  const period = latest ? 'FY ' + latest.label + (latest.unusual ? ' · Check figures' : '') : 'No accounts'
  return <>
    <div className="hero" id="overview">
      <Header/>
      <div className="wrap intro">
        <div className="eyebrow">Company overview</div>
        <h1>{suffix ? <>{name.slice(0, -suffix.length)}<em>{suffix}</em></> : name}</h1>
        <div className="metadata flex flex-wrap items-center">
          {incorporated && <span><CalendarDays/>Incorporated {date(incorporated.filed)}</span>}
          <a href="#filings"><FileStack/>{data.uniqueIds} unique filing IDs</a>
        </div>
      </div>
    </div>
    <div className="wrap cards grid grid-cols-2 lg:grid-cols-4">
      <Metric label="Revenue" icon={ChartNoAxesCombined} value={money(latest?.revenueInr)}
        period={period} help={'Revenue is income before expenses. Reported amount in rupees — ' + money(latest?.revenueInr, true)}/>
      <Metric label="Reported profit" icon={Wallet} value={money(latest?.profitInr)}
        period={period} help={'What remained after expenses. A negative amount means a loss. Reported amount — ' + money(latest?.profitInr, true)}/>
      <Metric label="Profit margin" icon={Percent} value={percent(latest?.marginPercent)}
        period={period} help={latest?.marginPercent == null ? 'Requires profit and positive revenue.' :
          'For every ₹100 of revenue, the company reported ' + money(Math.abs(latest.marginPercent), true) + (latest.marginPercent < 0 ? ' in losses.' : ' in profit.')}/>
      <Metric label="Initial capital" icon={Landmark} value={money(initialCapitalInr)}
        period="At incorporation" help={'Capital listed when the company was formed — ' + money(initialCapitalInr, true)}/>
    </div>
  </>
}
