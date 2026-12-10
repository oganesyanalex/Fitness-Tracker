import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { DashboardStats } from '../application/progress-analyzer'

const weekdays = new Intl.DateTimeFormat('ru-RU', { weekday: 'short' })

export default function ActivityChart({ week }: { week: DashboardStats['week'] }) {
  const data = week.map((day) => ({ label: weekdays.format(day.date), count: day.count, today: day.today }))
  return <div className="activity-chart" role="img" aria-label={data.map((day) => day.label + ': ' + day.count).join(', ')}>
    <ResponsiveContainer width="100%" height="100%" minWidth={0}>
      <BarChart data={data} margin={{ top: 12, right: 2, left: 0, bottom: 0 }}>
        <CartesianGrid vertical={false} stroke="#363e48" strokeDasharray="4 5" />
        <XAxis dataKey="label" stroke="#aab2c0" axisLine={false} tickLine={false} />
        <YAxis allowDecimals={false} stroke="#aab2c0" axisLine={false} tickLine={false} width={24} />
        <Tooltip formatter={(value) => [value, 'Тренировки']} cursor={{ fill: '#ffffff08' }}
          contentStyle={{ background: '#101318', border: '1px solid #3b444e', borderRadius: 10 }} />
        <Bar dataKey="count" radius={[5, 5, 0, 0]} maxBarSize={30}>
          {data.map((day) => <Cell key={day.label} fill={day.today ? '#B5F268' : '#527B56'} />)}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  </div>
}
