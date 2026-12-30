import { Area, AreaChart, Bar, BarChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { money } from './display'
import type { Point } from './Financials'

const blue = '#2866ee', green = '#099675', red = '#df585b', amber = '#d9800b'
const tick = { fontSize: 11, fill: '#57677d', fontWeight: 550 }

function Plot({ points, revenue }: { points: Point[], revenue: boolean }) {
  const key = revenue ? 'revenue' : 'profit'
  const max = Math.max(...points.map(p => Math.abs(p[key] ?? 0)))
  const unit = max >= 1e7 && revenue ? 1e7 : max >= 1e5 ? 1e5 : 1
  const desc = unit === 1e7 ? '₹ crore' : unit === 1e5 ? '₹ lakh' : '₹'
  const axes = <>
    <CartesianGrid vertical={false} stroke="#dee5ed" strokeDasharray="4 4"/>
    <XAxis dataKey="label" tickFormatter={s => '’' + s.slice(2, 4) + '–' + s.slice(5)}
      tick={tick} minTickGap={7} tickMargin={12} height={36} axisLine={false} tickLine={false}/>
    <YAxis width={42} tick={tick} tickLine={false} axisLine={false} tickCount={5}
      domain={['auto', 'auto']} tickFormatter={n => Number((n / unit).toPrecision(3)).toString()}/>
    <ReferenceLine y={0} stroke="#bcc8d7"/>
    <Tooltip filterNull={false} cursor={revenue ? { stroke:'#b3cafa' } : { fill:'#edf2fc' }} isAnimationActive={false}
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
            <stop offset="0%" stopColor={blue} stopOpacity=".25"/>
            <stop offset="100%" stopColor={blue} stopOpacity=".015"/>
          </linearGradient></defs>
          {axes}
          <Area dataKey="revenue" type="monotone" stroke={blue} strokeWidth={3} fill="url(#sales)"
            isAnimationActive={false} connectNulls={false}
            dot={({cx, cy, payload}: {cx?: number, cy?: number, payload?: Point}) => {
              const flag = payload?.account?.unusual
              return <circle key={payload?.label} cx={cx} cy={cy} r={payload?.revenue == null ? 0 : flag ? 6 : 4}
                fill={flag ? amber : 'white'} stroke={flag ? '#fff2ca' : blue} strokeWidth={2.5}/>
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

export default function Charts({ points }: { points: Point[] }) {
  return <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
    <Plot points={points} revenue/>
    <Plot points={points} revenue={false}/>
  </div>
}
