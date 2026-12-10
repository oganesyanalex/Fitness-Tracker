import { useMemo, useRef, useState } from 'react'
import { CalendarDays, ChevronLeft, ChevronRight, Dumbbell, Pencil, RotateCcw, Trophy } from 'lucide-react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { TrainingAnalytics } from '../application/training-analytics'
import { daysFrom, localDate, localDay, mondayOf } from '../domain/dates'
import { muscleGroups } from '../domain/training'
import type { MuscleGroup, WorkoutRecord } from '../domain/training'
import type { DraftRecord } from '../domain/training-session'
import { workoutManager } from '../infrastructure/services'
import { useHistory } from './analytics-data'
import { EmptyBlock, IconTile } from './components'
import { decimal, longDate, muscleLabels } from './labels'
import { Measurements } from './measurements'
import { RecordedSets, WorkoutDeleteButton, WorkoutEditModal } from './recorded-workout'
import { ActionError, clockText, LoadTraining, useAction } from './training-ui'

const monthTitle = new Intl.DateTimeFormat('ru-RU', { month: 'long', year: 'numeric' })
const days = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс']
const marker: Record<MuscleGroup, string> = {
  chest: '#b5f268', back: '#74c2d6', legs: '#c7a5fc', shoulders: '#e0bd69',
  biceps: '#79cda4', triceps: '#90aaf2', forearms: '#e3a2cc', abs: '#8fd6ca',
}

export default function CalendarPage({ draft }: { draft?: DraftRecord }) {
  const [params, setParams] = useSearchParams()
  const measurements = params.get('view') === 'measurements'
  return <div className="content-flow">
    <header className="page-heading page-heading-actions"><div><h1>Календарь</h1><p>Тренировки и замеры по датам</p></div>
      <div className="segments" role="group" aria-label="Режим календаря">
        <button type="button" aria-pressed={!measurements} onClick={() => setParams({})}>Тренировки</button>
        <button type="button" aria-pressed={measurements} onClick={() => setParams({ view: 'measurements' })}>Замеры</button>
      </div>
    </header>
    {measurements ? <Measurements /> : <WorkoutCalendar draft={draft} />}
  </div>
}

function WorkoutCalendar({ draft }: { draft?: DraftRecord }) {
  const { history, error } = useHistory()
  if (!history) return <LoadTraining error={error} />
  return <Calendar history={history} draft={draft} />
}

function Calendar({ history, draft }: { history: WorkoutRecord[]; draft?: DraftRecord }) {
  const now = new Date()
  const today = localDay(now)
  const [month, setMonth] = useState(() => new Date(now.getFullYear(), now.getMonth(), 1))
  const [selected, setSelected] = useState(today)
  const [group, setGroup] = useState<MuscleGroup>()
  const [editing, setEditing] = useState<WorkoutRecord>()
  const details = useRef<HTMLElement>(null)
  const analytics = useMemo(() => new TrainingAnalytics(history), [history])
  const summary = useMemo(() => analytics.month(month, group), [analytics, month, group])
  const day = summary.dates.get(selected)
  const first = mondayOf(month)
  const lastDay = new Date(month.getFullYear(), month.getMonth() + 1, 0)
  const weeks = Math.ceil(((month.getDay() + 6) % 7 + lastDay.getDate()) / 7)
  const cells = Array.from({ length: weeks * 7 }, (_, index) => daysFrom(first, index))

  function changeMonth(offset: number) {
    const next = new Date(month.getFullYear(), month.getMonth() + offset, 1)
    setMonth(next)
    setSelected(next.getFullYear() === now.getFullYear() && next.getMonth() === now.getMonth() ? today : localDay(next))
  }

  function select(date: string) {
    setSelected(date)
    if (summary.dates.has(date) && window.matchMedia('(max-width: 760px)').matches) {
      requestAnimationFrame(() => details.current?.scrollIntoView({ block: 'start' }))
    }
  }

  return <div className="content-flow">
    <div className="analytics-kpis">
      {[['Тренировки', summary.count], ['Дни с тренировками', summary.days], ['Объём', decimal.format(summary.volume) + ' кг']].map(([label, value]) =>
        <section className="panel summary-stat" key={label}><h2>{label}</h2><strong>{value}</strong></section>)}
    </div>
    <div className="calendar-layout">
      <section className="panel calendar-panel">
        <div className="calendar-heading">
          <div className="calendar-month-controls">
            <button className="icon-button" aria-label="Предыдущий месяц" onClick={() => changeMonth(-1)}><ChevronLeft size={20} /></button>
            <h2 aria-live="polite">{monthTitle.format(month)}</h2>
            <button className="icon-button" aria-label="Следующий месяц" disabled={month >= new Date(now.getFullYear(), now.getMonth(), 1)}
              onClick={() => changeMonth(1)}><ChevronRight size={20} /></button>
          </div>
          <button className="section-link" onClick={() => {
            setMonth(new Date(now.getFullYear(), now.getMonth(), 1))
            setSelected(today)
          }}>Сегодня</button>
        </div>
        <div className="calendar-grid">
          {days.map((label) => <span className="calendar-weekday" key={label}>{label}</span>)}
          {cells.map((date) => {
            const key = localDay(date)
            const entry = summary.dates.get(key)
            const isCurrent = date.getMonth() === month.getMonth()
            return isCurrent
              ? <button key={key} className={'calendar-cell' + (entry ? ' calendar-has-workout' : '')}
                aria-pressed={selected === key} aria-current={key === today ? 'date' : undefined}
                aria-label={longDate.format(date) + (entry ? ' · тренировок: ' + entry.entries.length : '')}
                onClick={() => select(key)}>
                <span>{date.getDate()}</span>
                {entry && <span className="calendar-markers" aria-hidden="true">
                  {entry.groups.slice(0, 4).map((value) => <i key={value} style={{ backgroundColor: marker[value] }} />)}
                  {entry.groups.length > 4 && <small>+</small>}
                </span>}
              </button>
              : <span key={key} className="calendar-cell calendar-outside" aria-hidden="true">{date.getDate()}</span>
          })}
        </div>
        <label className="field calendar-filter"><span>Мышечная группа</span><select value={group ?? ''} onChange={(event) => setGroup(event.target.value as MuscleGroup || undefined)}>
          <option value="">Все мышцы</option>{muscleGroups.map((value) => <option key={value} value={value}>{muscleLabels[value]}</option>)}
        </select></label>
        <div className="calendar-legend" aria-label="Метки мышц">{muscleGroups.map((value) =>
          <span key={value}><i style={{ backgroundColor: marker[value] }} />{muscleLabels[value]}</span>)}</div>
      </section>
      <section ref={details} className="panel form-panel calendar-detail">
        <div className="panel-head"><div><h2>{longDate.format(localDate(selected))}</h2><p>{day ? 'Завершено тренировок: ' + day.entries.length : 'Нет завершённых тренировок'}</p></div>
          <IconTile icon={CalendarDays} accent={Boolean(day)} /></div>
        {day ? day.entries.map((record) => <CalendarEntry key={record.id} record={record} history={history} draft={draft} edit={() => setEditing(record)} />)
          : <EmptyBlock icon={Dumbbell} title="История за этот день пуста">{group ? 'Попробуйте выбрать другую группу мышц.' : 'Выберите дату с цветной меткой.'}</EmptyBlock>}
        <Link className="section-link" to="/history">Все тренировки</Link>
      </section>
    </div>
    {editing && <WorkoutEditModal record={editing} close={() => setEditing(undefined)} />}
  </div>
}

function CalendarEntry({ record, history, draft, edit }: {
  record: WorkoutRecord; history: WorkoutRecord[]; draft?: DraftRecord; edit: () => void
}) {
  const { workout, records } = workoutManager.summarize(record, history)
  const duration = Math.floor((Date.parse(record.finishedAt ?? record.startedAt) - Date.parse(record.startedAt)) / 1000)
  const navigate = useNavigate()
  const action = useAction()

  return <article className="calendar-entry">
    <div className="panel-head"><div><Link className="calendar-entry-name" to={'/history/' + record.id}>{record.name}</Link>
      <p>{clockText(duration)} · {workout.setCount} подх. · {decimal.format(workout.volumeKg)} кг</p></div></div>
    <RecordedSets workout={workout} />
    {record.note && <p className="summary-note">{record.note}</p>}
    {record.rating && <p className="muted">Оценка: {record.rating} из 5</p>}
    {records.length > 0 && <ul className="tags" aria-label="Новые личные рекорды">{records.map((entry, index) => <li key={index} className="tag tag-accent">
      <Trophy size={13} />{entry.name} · {decimal.format(entry.weightKg)} кг
    </li>)}</ul>}
    <div className="card-actions">
      <button className="button button-secondary" onClick={edit}><Pencil size={16} />Изменить</button>
      {draft ? <Link className="button button-secondary" to="/workout">К текущей тренировке</Link>
        : <button className="button button-primary" disabled={action.busy} onClick={() => void action.run(async () => {
          await workoutManager.repeat(record)
          navigate('/workout')
        })}><RotateCcw size={16} />Повторить</button>}
      <WorkoutDeleteButton record={record} />
    </div>
    <ActionError error={action.error} />
  </article>
}
