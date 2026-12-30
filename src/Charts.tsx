import { Area, AreaChart, Bar, BarChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { money } from './display'
import type { Point } from './Financials'

const pine = '#326c48', green = '#5a8752', red = '#bd583f', amber = '#bd6805'
const tick = { fontSize: 11, fill: '#4e6053', fontWeight: 550 }

type ChartProps = { points: Point[], selected: string }

function Plot({ points, revenue, selected }: ChartProps & { revenue: boolean }) {
  const key = revenue ? 'revenue' : 'profit'
  const max = Math.max(...points.map(p => Math.abs(p[key] ?? 0)))
  const unit = max >= 1e7 && revenue ? 1e7 : max >= 1e5 ? 1e5 : 1
  const desc = unit === 1e7 ? '₹ crore' : unit === 1e5 ? '₹ lakh' : '₹'
  const axes = <>
    <CartesianGrid vertical={false} stroke="#dce6d5" strokeDasharray="4 4"/>
    <XAxis dataKey="label" tickFormatter={s => '’' + s.slice(2, 4) + '–' + s.slice(5)}
      tick={tick} minTickGap={7} tickMargin={12} height={36} axisLine={false} tickLine={false}/>
    <YAxis width={42} tick={tick} tickLine={false} axisLine={false} tickCount={5}
      domain={['auto', 'auto']} tickFormatter={n => Number((n / unit).toPrecision(3)).toString()}/>
    <ReferenceLine x={selected} stroke="#789660" strokeDasharray="3 4" strokeWidth={1.5}/>
    <ReferenceLine y={0} stroke="#bcc8d7"/>
    <Tooltip filterNull={false} cursor={revenue ? { stroke:'#c0d8ae' } : { fill:'#e8efde' }} isAnimationActive={false}
      content={({active, label}) => {
        const p = points.find(point => point.label === label)
        if (!active || !p) return null
        return <div className="plot-tip"><b>FY {label}</b>
          {p.account && <p>{money(p[key], true)}</p>}
          <div>{p.status} {p.account?.id}</div>
        </div>
      }}/>
  </>
  const margin = { top:12, right:22, bottom:0, left:0 }
  return <article className="panel plot">
    <div className="plot-head">
      <h3>{revenue ? 'Revenue' : 'Profit & loss'}</h3>
      <span>{desc}</span>
    </div>
    <div className="graph">
      {!points.some(p => p[key] != null) ? <p className="p-4">No reported figures</p> :
      <ResponsiveContainer height="100%" width="100%" minWidth={0}>
        {revenue ? <AreaChart data={points} margin={margin}>
          <defs><linearGradient id="sales" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={pine} stopOpacity=".25"/>
            <stop offset="100%" stopColor={pine} stopOpacity=".015"/>
          </linearGradient></defs>
          {axes}
          <Area dataKey="revenue" type="monotone" stroke={pine} strokeWidth={3} fill="url(#sales)"
            isAnimationActive={false} connectNulls={false}
            dot={({cx, cy, payload}: {cx?: number, cy?: number, payload?: Point}) => {
              const flag = payload?.account?.unusual
              return <circle key={payload?.label} cx={cx} cy={cy} r={payload?.revenue == null ? 0 : flag ? 6 : 4}
                fill={flag ? amber : 'white'} stroke={flag ? '#fff2ca' : pine} strokeWidth={2.5}/>
            }}/>
        </AreaChart> : <BarChart data={points} margin={margin}>
          {axes}
          <Bar dataKey="profit" maxBarSize={34} isAnimationActive={false}
            shape={({x, y, width, height, payload}) => {
              const point = payload as Point
              const negative = (point.profit ?? 0) < 0
              if (!point.profit) return <g/>
              return <g>
                <rect x={x} y={Math.min(y, y + height)} width={width} height={Math.abs(height)}
                  rx={4} fill={negative ? red : green}/>
                {point.account?.unusual && <circle cx={x + width / 2} cy={negative ? Math.max(y, y + height) : Math.min(y, y + height)} r={5} fill={amber}/>}
              </g>
            }}/>
        </BarChart>}
      </ResponsiveContainer>}
    </div>
  </article>
}

export default function Charts({ points, selected }: ChartProps) {
  return <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
    <Plot points={points} selected={selected} revenue/>
    <Plot points={points} selected={selected} revenue={false}/>
  </div>
}
