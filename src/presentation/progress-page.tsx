import { useMemo, useState } from 'react'
import { Activity, Target, Trophy } from 'lucide-react'
import { Link } from 'react-router'
import { measurementSeries, periods, TrainingAnalytics } from '../application/training-analytics'
import type { Period } from '../application/training-analytics'
import { localDate } from '../domain/dates'
import type { MuscleGroup, WorkoutRecord, MeasurementRecord } from '../domain/training'
import { metricKeys, metrics } from '../domain/wellness'
import type { Metric } from '../domain/wellness'
import { useHistory, useMeasurements } from './analytics-data'
import { EmptyBlock, IconTile } from './components'
import { DataChart } from './data-chart'
import { decimal, muscleLabels, shortDate } from './labels'
import { MuscleMap, muscleIntensity } from './muscle-map'
import { LoadTraining } from './training-ui'

const periodLabels: Record<Period, string> = { 1: '1 месяц', 3: '3 месяца', 12: '12 месяцев' }

export default function ProgressPage() {
  const { history, error } = useHistory()
  const measurements = useMeasurements()
  if (!history) return <LoadTraining error={error} />
  return <Progress history={history} measurements={measurements.measurements} measurementError={measurements.error} />
}

function Progress({ history, measurements, measurementError }: {
  history: WorkoutRecord[]; measurements?: MeasurementRecord[]; measurementError: string
}) {
  const [period, setPeriod] = useState<Period>(1)
  const [exercise, setExercise] = useState('')
  const [metric, setMetric] = useState<Metric>('weightKg')
  const [group, setGroup] = useState<MuscleGroup>()
  const analytics = useMemo(() => new TrainingAnalytics(history), [history])
  const exercises = useMemo(() => analytics.exercises(), [analytics])
  const exerciseId = exercises.some((item) => item.id === exercise) ? exercise : exercises[0]?.id
  const stats = useMemo(() => analytics.progress(period, exerciseId), [analytics, period, exerciseId])
  const bucket = period === 12 ? 'month' : 'week'
  const maxSets = Math.max(1, ...stats.workload.map((item) => item.sets))
  const sets = stats.workload.reduce((total, item) => total + item.sets, 0)
  const volume = stats.volume.reduce((total, item) => total + item.value, 0)
  const data = measurements ? measurementSeries(measurements, metric, stats.from, stats.until) : []

  return <div className="content-flow progress-page">
    <header className="page-heading page-heading-actions">
      <div><h1>Прогресс</h1><p>{shortDate.format(localDate(stats.from))} — {shortDate.format(localDate(stats.until))}</p></div>
      <div className="segments" role="group" aria-label="Период аналитики">
        {periods.map((value) => <button key={value} type="button" aria-pressed={value === period} onClick={() => setPeriod(value)}>{periodLabels[value]}</button>)}
      </div>
    </header>
    <div className="analytics-kpis">
      {[['Тренировки', stats.count], ['Рабочие подходы', sets], ['Объём', decimal.format(volume) + ' кг']].map(([label, value]) =>
        <section className="panel summary-stat" key={label}><h2>{label}</h2><strong>{value}</strong></section>)}
    </div>
    <section className="form-flow">
      <div className="panel-head"><div><h2>Динамика упражнения</h2><p>Максимальный вес и повторы в выполненных рабочих подходах</p></div>
        {exercises.length > 0 && <label className="field analytics-select"><span>Упражнение</span>
          <select value={exerciseId} onChange={(event) => setExercise(event.target.value)}>
            {exercises.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>
        </label>}
      </div>
      {exercises.length ? <div className="series-grid series-grid-three">
        <DataChart title="Рабочий вес" unit="кг" points={stats.weight} empty="За период нет рабочих подходов с указанным весом." />
        <DataChart title="Повторы за подход" unit="повт." points={stats.reps} />
        <DataChart title="Объём упражнения" unit="кг" points={stats.exerciseVolume} />
      </div> : <div className="panel standalone-empty"><EmptyBlock icon={Activity} title="Пока нет результатов по упражнениям">Завершите тренировку с рабочими подходами, чтобы увидеть динамику.</EmptyBlock></div>}
    </section>
    <section className="series-grid">
      <DataChart title="Частота тренировок" kind="bar" points={stats.counts} group={bucket} />
      <DataChart title="Тренировочный объём" unit="кг" kind="bar" points={stats.volume} group={bucket} />
    </section>
    <section className="progress-bottom">
      <article className="panel form-panel workload-panel">
        <div className="panel-head"><div><h2>Нагрузка по мышцам</h2><p>Рабочие подходы по основной группе</p></div><IconTile icon={Target} accent /></div>
        <div className="workload-content">
          <MuscleMap selected={group} onSelect={(value) => setGroup(group === value ? undefined : value)}
            color={(value) => muscleIntensity((stats.workload.find((item) => item.group === value)?.sets ?? 0) / maxSets)} />
          <div className="workload-list" aria-label="Частота тренировки мышц">
            <div className="workload-columns"><span>Мышцы</span><span>Трен.</span><span>Подх.</span></div>
            {stats.workload.map((item) => <button type="button" key={item.group} className="workload-row"
              aria-pressed={group === item.group} onClick={() => setGroup(group === item.group ? undefined : item.group)}>
              <span><i style={{ backgroundColor: muscleIntensity(item.sets / maxSets) }} />{muscleLabels[item.group]}</span>
              <span>{item.sessions}</span><strong>{item.sets}</strong>
            </button>)}
          </div>
        </div>
        <div className="intensity-scale"><span>Нет нагрузки</span><span aria-hidden="true">{[0, .25, .5, .75, 1].map((level) => <i key={level} style={{ backgroundColor: muscleIntensity(level) }} />)}</span><span>Больше подходов</span></div>
      </article>
      <article className="panel form-panel records-panel">
        <div className="panel-head"><div><h2>Личные рекорды</h2><p>Новые максимумы за выбранный период</p></div><IconTile icon={Trophy} /></div>
        {stats.records.length ? <ul className="record-list">{stats.records.map((record) => <li key={record.name + record.date + record.weight}>
          <span><strong>{record.name}</strong><small>{shortDate.format(localDate(record.date))}</small></span>
          <strong>{decimal.format(record.weight)} кг</strong>
        </li>)}</ul> : <p className="muted">За этот период новых рекордов нет.</p>}
      </article>
    </section>
    <section className="form-flow">
      <div className="panel-head">
        <div><h2>Изменения тела</h2><Link className="section-link" to="/calendar?view=measurements">Журнал замеров</Link></div>
        <label className="field analytics-select"><span>Показатель</span><select value={metric} onChange={(event) => setMetric(event.target.value as Metric)}>
          {metricKeys.map((key) => <option key={key} value={key}>{metrics[key].name}</option>)}
        </select></label>
      </div>
      {measurements ? <DataChart title={metrics[metric].name} unit={metrics[metric].unit} points={data} /> : <LoadTraining error={measurementError} />}
    </section>
  </div>
}
