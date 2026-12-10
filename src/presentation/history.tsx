import { useState } from 'react'
import { ArrowRight, Check, Dumbbell, History, Pencil, RotateCcw, Trophy } from 'lucide-react'
import { Link, useLocation, useNavigate, useParams } from 'react-router'
import type { WorkoutRecord } from '../domain/training'
import type { DraftRecord } from '../domain/training-session'
import { workoutManager } from '../infrastructure/services'
import { useHistory } from './analytics-data'
import { RecordedSets, WorkoutDeleteButton, WorkoutEditModal } from './recorded-workout'
import { EmptyBlock, IconTile } from './components'
import { decimal, shortDate } from './labels'
import { muscleLabels } from './labels'
import { ActionError, BackLink, clockText, LoadTraining, useAction } from './training-ui'

export function HistoryPage({ draft }: { draft?: DraftRecord }) {
  const { workoutId } = useParams()
  const location = useLocation()
  const { history, error } = useHistory()

  if (!history) return <LoadTraining error={error} />
  const record = history.find((item) => item.id === workoutId)
  if (record) return <WorkoutSummary record={record} history={history} draft={draft}
    completed={Boolean((location.state as { completed?: boolean } | null)?.completed)} />

  if (workoutId) return <div className="panel standalone-empty">
    <EmptyBlock icon={History} title="Тренировка не найдена">Откройте список сохранённых тренировок.</EmptyBlock>
    <Link className="button button-secondary" to="/history">К истории</Link>
  </div>

  return <div className="content-flow">
    <BackLink to="/">Главная</BackLink>
    <header className="page-heading"><h1>История тренировок</h1><p>Завершённые тренировки</p></header>
    {!history.length ? <section className="panel standalone-empty">
      <EmptyBlock icon={History} title="История пока пуста">Завершённая тренировка появится здесь.</EmptyBlock>
      <Link className="button button-secondary" to="/">На главную</Link>
    </section> : <div className="history-list">
      {history.map((entry) => <Link className="panel history-row" to={'/history/' + entry.id} key={entry.id}>
        <IconTile icon={Dumbbell} accent /><span><strong>{entry.name}</strong><small>{entry.finishedAt && shortDate.format(new Date(entry.finishedAt))}</small></span>
        <ArrowRight size={18} aria-hidden />
      </Link>)}
    </div>}
  </div>
}

function WorkoutSummary({ record, history, draft, completed }: {
  record: WorkoutRecord; history: WorkoutRecord[]; draft?: DraftRecord; completed: boolean
}) {
  const { workout, records, muscleSets } = workoutManager.summarize(record, history)
  const navigate = useNavigate()
  const action = useAction()
  const [editing, setEditing] = useState<WorkoutRecord>()
  const duration = record.finishedAt ? Math.floor((Date.parse(record.finishedAt) - Date.parse(record.startedAt)) / 1000) : 0
  return <div className="content-flow">
    <BackLink to="/history">История тренировок</BackLink>
    <header className="page-heading page-heading-actions">
      <div><h1>{record.name}</h1><p>{record.finishedAt && new Date(record.finishedAt).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' })}</p></div>
      {completed && <span className="tag tag-accent"><Check size={15} />Тренировка сохранена</span>}
    </header>
    <div className="summary-stats">
      {[['Длительность', clockText(duration)], ['Упражнения', workout.completedExercises.length],
        ['Подходы', workout.setCount], ['Объём', decimal.format(workout.volumeKg) + ' кг']].map(([label, value]) =>
        <section className="panel summary-stat" key={label}><h2>{label}</h2><strong>{value}</strong></section>)}
    </div>
    <div className="summary-grid">
      <section className="panel form-panel">
        <div className="panel-head"><h2>Подходы</h2><IconTile icon={Dumbbell} /></div>
        <RecordedSets workout={workout} />
      </section>
      <div className="form-flow">
        <section className="panel form-panel">
          <div className="panel-head"><h2>Личные рекорды</h2><IconTile icon={Trophy} accent={records.length > 0} /></div>
          {records.length ? <ul className="muscle-summary">{records.map((item, index) => <li key={index}>{item.name}<strong>{decimal.format(item.weightKg)} кг</strong></li>)}</ul>
            : <p className="muted">В этой тренировке нет новых рекордов.</p>}
        </section>
        <section className="panel form-panel">
          <div className="panel-head"><h2>Нагрузка по мышцам</h2></div>
          <ul className="muscle-summary">{muscleSets.map(([group, count]) => <li key={group}>{muscleLabels[group]}<strong>{count} подх.</strong></li>)}</ul>
        </section>
        {(record.note || record.rating) && <section className="panel form-panel">
          <div className="panel-head"><h2>Самочувствие</h2>{record.rating && <span className="tag tag-accent">{record.rating} из 5</span>}</div>
          {record.note && <p className="summary-note">{record.note}</p>}
        </section>}
      </div>
    </div>
    <div className="card-actions">
      {draft ? <Link className="button button-primary" to="/workout">К текущей тренировке<ArrowRight size={17} /></Link>
        : <button className="button button-primary" disabled={action.busy} onClick={() => void action.run(async () => {
          await workoutManager.repeat(record)
          navigate('/workout')
        })}><RotateCcw size={17} />Повторить тренировку</button>}
      <button className="button button-secondary" onClick={() => setEditing(record)}><Pencil size={17} />Изменить запись</button>
      <WorkoutDeleteButton record={record} onDeleted={() => navigate('/history', { replace: true })} />
      <Link className="button button-secondary" to="/">На главную</Link>
    </div>
    <ActionError error={action.error} />
    {editing && <WorkoutEditModal record={editing} close={() => setEditing(undefined)} />}
  </div>
}
