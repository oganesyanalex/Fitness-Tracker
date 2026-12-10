import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { ChartPoint } from '../application/training-analytics'
import { localDate } from '../domain/dates'
import { decimal } from './labels'

const monthFormat = new Intl.DateTimeFormat('ru-RU', { month: 'short', year: '2-digit' })
const dateFormat = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'short' })
const dayMs = 86_400_000
const fullDate = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' })

export function DataChart({ title, points, unit, kind = 'line', group = 'day', empty = 'Пока нет данных за выбранный период.' }: {
  title: string; points: ChartPoint[]; unit?: string; kind?: 'line' | 'bar'; group?: 'day' | 'week' | 'month'; empty?: string
}) {
  function tick(value: string) {
    return (group === 'month' ? monthFormat : dateFormat).format(localDate(value))
  }
  function exact(value: string) {
    return (group === 'week' ? 'Неделя с ' : '') + (group === 'month' ? monthFormat : fullDate).format(localDate(value))
  }
  const isLine = kind === 'line'
  const data = points.map((point) => ({ ...point, dayNumber: Date.parse(point.date) / dayMs }))
  const days = [...new Set(data.map((point) => point.dayNumber))]
  const tickStep = Math.max(1, Math.ceil(days.length / 5))
  const ticks = days.filter((_, index) => index % tickStep === 0 || index === days.length - 1)
  const padding = days.length === 1 ? 1 : 0
  const domain: [number, number] = [(days[0] ?? 0) - padding, (days.at(-1) ?? 0) + padding]
  function dateKey(value: unknown) {
    return typeof value === 'number' ? new Date(value * dayMs).toISOString().slice(0, 10) : String(value)
  }
  const axes = <>
    <CartesianGrid vertical={false} stroke="#38434d" strokeDasharray="3 5" />
    <XAxis dataKey={isLine ? 'dayNumber' : 'date'} type={isLine ? 'number' : 'category'}
      domain={isLine ? domain : undefined} ticks={isLine ? ticks : undefined}
      tickFormatter={(value) => tick(dateKey(value))} stroke="#aab2c0" axisLine={false} tickLine={false} minTickGap={16} />
    <YAxis tickFormatter={(value) => decimal.format(Number(value))} stroke="#aab2c0" axisLine={false} tickLine={false}
      width={43} domain={kind === 'line' ? ['auto', 'auto'] : [0, 'auto']} allowDecimals={kind === 'line' || unit === 'кг'} />
    <Tooltip labelFormatter={(value) => exact(dateKey(value))}
      formatter={(value) => [decimal.format(Number(value)) + (unit ? ' ' + unit : ''), title]}
      contentStyle={{ background: '#101318', border: '1px solid #424d58', borderRadius: 10 }} />
  </>
  const margin = { top: 10, right: 12, left: 0, bottom: 1 }

  return <section className="panel series-panel">
    <h3>{title}</h3>
    {points.length ? <>
      <div className="series-chart" aria-label={title}>
        <ResponsiveContainer minWidth={0} width="100%" height="100%">
          {kind === 'bar'
            ? <BarChart data={data} margin={margin}>{axes}<Bar dataKey="value" fill="#A6E365" radius={[4, 4, 0, 0]} maxBarSize={34} isAnimationActive={false} /></BarChart>
            : <LineChart data={data} margin={margin}>{axes}<Line dataKey="value" type="linear" stroke="#B5F268" strokeWidth={2.5}
              dot={{ r: 3.5, fill: '#B5F268', stroke: '#263224', strokeWidth: 1.5 }} activeDot={{ r: 6 }} isAnimationActive={false} /></LineChart>}
        </ResponsiveContainer>
      </div>
      <details className="chart-values">
        <summary>Значения · {points.length}</summary>
        <dl>{points.map(({ date, value }, index) => <div key={date + ':' + index}><dt>{exact(date)}</dt>
          <dd>{decimal.format(value)}{unit ? ' ' + unit : ''}</dd></div>)}</dl>
      </details>
    </> : <div className="series-empty">{empty}</div>}
  </section>
}
