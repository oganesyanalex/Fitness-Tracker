import { useState } from 'react'
import type { FormEvent } from 'react'
import { ArrowRight, CalendarDays, Check, Copy, Dumbbell, Layers3, Pencil, Plus, Trash2 } from 'lucide-react'
import { Link, useLocation, useNavigate, useParams } from 'react-router'
import type { Questionnaire } from '../domain/profile'
import type { ProgramDay, ProgramRecord } from '../domain/training'
import { moveItem } from '../domain/training-session'
import { ProgramSelector } from '../application/training-library'
import { trainingLibrary } from '../infrastructure/services'
import { EmptyBlock, IconTile, Modal } from './components'
import { ExercisePicker } from './catalog'
import { ActionError, BackLink, LoadTraining, Reorder, useAction, useLibrary } from './training-ui'
import type { Library } from './training-ui'

const selector = new ProgramSelector()

export function ProgramsPage({ answers, start }: { answers?: Questionnaire; start: (programId: string) => void }) {
  const library = useLibrary()
  const action = useAction()
  const navigate = useNavigate()
  const [deleting, setDeleting] = useState<ProgramRecord>()
  if (!library.data) return <LoadTraining error={library.error} />
  const data = library.data
  const recommended = selector.select(answers)

  return <div className="content-flow">
    <BackLink to="/profile">Профиль</BackLink>
    <header className="page-heading page-heading-actions">
      <div><h1>Программы</h1><p>Шаблоны и собственные тренировочные планы</p></div>
      <Link to="/programs/new" className="button button-primary"><Plus size={19} />Создать программу</Link>
    </header>
    {answers?.limitations && <p className="training-notice">Вы указали ограничения в анкете. Перед тренировкой самостоятельно проверьте, подходят ли вам упражнения и нагрузка.</p>}
    <ActionError error={!deleting ? action.error : undefined} />
    <div className="program-grid">
      {data.programs.map((program) => {
        const active = program.id === data.settings.activeProgramId
        const custom = program.source === 'custom'
        return <article className="panel program-card" key={program.id}>
          <div className="program-card-top"><IconTile icon={Layers3} accent={active || recommended === program.id} />
            <div className="tags">
              {active && <span className="tag tag-accent"><Check size={14} />Активная</span>}
              {recommended === program.id && <span className="tag tag-accent">По анкете</span>}
              {custom && <span className="tag">Своя</span>}
            </div>
          </div>
          <div><h2>{program.name}</h2><p>{program.description || 'Собственный тренировочный план'}</p></div>
          <details className="program-details">
            <summary><CalendarDays size={17} />Тренировочные дни <span>{program.days.length}</span></summary>
            <div className="program-days">
              {program.days.map((day) => <section key={day.id}><h3>{day.name}</h3><ol>
                {day.exercises.map((item, index) => <li key={index}>
                  <span>{data.exercises.find((exercise) => exercise.id === item.exerciseId)?.name ?? 'Упражнение недоступно'}</span>
                  <small>{item.sets} × {item.minReps}–{item.maxReps}{item.targetKg !== undefined ? ' · ' + item.targetKg + ' кг' : ''}{item.restSeconds ? ' · отдых ' + item.restSeconds + ' с' : ''}</small>
                </li>)}
              </ol></section>)}
            </div>
          </details>
          <div className="card-actions">
            <button className="button button-primary" onClick={() => start(program.id)}>Начать<ArrowRight size={16} /></button>
            {!active && <button className="button button-secondary" disabled={action.busy} onClick={() => void action.run(async () => {
              await trainingLibrary.activate(program.id)
              await library.refresh()
            })}>Сделать активной</button>}
          </div>
          <div className="program-tools">
            <button className="section-link" onClick={() => navigate('/programs/new', { state: { copyId: program.id } })}><Copy size={16} />Копировать</button>
            {custom && <>
              <Link className="section-link" to={'/programs/' + program.id}><Pencil size={16} />Редактировать</Link>
              <button className="section-link danger-link" onClick={() => setDeleting(program)}><Trash2 size={16} />Удалить</button>
            </>}
          </div>
        </article>
      })}
    </div>
    {deleting && <Modal title="Удалить программу?" close={() => setDeleting(undefined)} busy={action.busy}>
      <p className="muted">{deleting.name}. Завершённые тренировки останутся в истории.</p>
      <ActionError error={action.error} />
      <div className="modal-actions"><button className="button button-secondary" disabled={action.busy} onClick={() => setDeleting(undefined)}>Отмена</button>
        <button className="button button-danger" disabled={action.busy} onClick={() => void action.run(async () => {
          await trainingLibrary.removeProgram(deleting.id)
          await library.refresh()
          setDeleting(undefined)
        })}>Удалить программу</button></div>
    </Modal>}
  </div>
}

function newDay(index: number): ProgramDay {
  return { id: crypto.randomUUID(), name: 'День ' + (index + 1), exercises: [] }
}

export function ProgramEditor() {
  const { programId } = useParams()
  const location = useLocation()
  const library = useLibrary()
  if (!library.data) return <LoadTraining error={library.error} />
  const original = library.data.programs.find((program) => program.id === programId && program.source === 'custom')
  const copyId = (location.state as { copyId?: string } | null)?.copyId
  const copy = library.data.programs.find((program) => program.id === copyId)
  if ((programId && !original) || (copyId && !copy)) return <div className="content-flow">
    <BackLink to="/programs">Программы</BackLink><div className="panel standalone-empty"><EmptyBlock icon={Layers3} title="Программа не найдена">Выберите другой план из списка.</EmptyBlock></div>
  </div>
  return <Editor key={location.key} library={library.data} original={original} copy={copy} />
}

function Editor({ library, original, copy }: { library: Library; original?: ProgramRecord; copy?: ProgramRecord }) {
  const [program, setProgram] = useState<ProgramRecord>(() => original
    ?? (copy ? trainingLibrary.copyProgram(copy) : { id: crypto.randomUUID(), name: '', description: '', days: [newDay(0)], source: 'custom' }))
  const [picker, setPicker] = useState<string>()
  const action = useAction()
  const navigate = useNavigate()

  function change(update: (value: ProgramRecord) => void) {
    setProgram((value) => {
      const next = structuredClone(value)
      update(next)
      return next
    })
  }

  function editDay(id: string, update: (day: ProgramDay) => void) {
    change((value) => {
      const day = value.days.find((item) => item.id === id)
      if (day) update(day)
    })
  }

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    void action.run(async () => {
      await trainingLibrary.saveProgram(program, Boolean(original))
      navigate('/programs')
    })
  }

  return <div className="content-flow">
    <BackLink to="/programs">Программы</BackLink>
    <header className="page-heading"><h1>{original ? 'Редактирование программы' : copy ? 'Копия программы' : 'Новая программа'}</h1><p>Упражнения идут в порядке, заданном для каждого дня</p></header>
    <form className="form-flow" onSubmit={save}>
      <section className="panel form-panel">
        <label className="field"><span>Название программы</span><input required maxLength={80} value={program.name} onChange={(event) => {
          const name = event.target.value
          change((value) => { value.name = name })
        }} /></label>
        <label className="field"><span>Описание <small>необязательно</small></span><textarea maxLength={800} rows={2} value={program.description} onChange={(event) => {
          const description = event.target.value
          change((value) => { value.description = description })
        }} /></label>
      </section>
      {program.days.map((day, dayIndex) => <section className="panel form-panel" key={day.id}>
        <div className="program-day-head">
          <label className="field"><span>День {dayIndex + 1}</span><input required maxLength={80} value={day.name} onChange={(event) => {
            const name = event.target.value
            editDay(day.id, (next) => { next.name = name })
          }} /></label>
          <Reorder index={dayIndex} length={program.days.length} move={(direction) => change((next) => moveItem(next.days, dayIndex, direction))} />
          <button className="icon-button danger-link" type="button" aria-label="Удалить день" disabled={program.days.length === 1}
            onClick={() => change((next) => { next.days.splice(dayIndex, 1) })}><Trash2 size={17} /></button>
        </div>
        {!day.exercises.length && <p className="muted">Добавьте упражнение из каталога.</p>}
        {day.exercises.map((item, index) => <div className="prescription" key={index}>
          <div className="prescription-head">
            <strong>{index + 1}. {library.exercises.find((exercise) => exercise.id === item.exerciseId)?.name}</strong>
            <Reorder index={index} length={day.exercises.length} move={(direction) => editDay(day.id, (next) => moveItem(next.exercises, index, direction))} />
            <button type="button" className="icon-button danger-link" aria-label="Удалить упражнение" onClick={() => editDay(day.id, (next) => { next.exercises.splice(index, 1) })}><Trash2 size={17} /></button>
          </div>
          <div className="prescription-fields">
            {([
              ['sets', 'Подходы', 1, 20], ['minReps', 'От повторов', 1, 200], ['maxReps', 'До повторов', 1, 200],
              ['targetKg', 'Вес, кг', 0, undefined], ['restSeconds', 'Отдых, с', 5, 600],
            ] as const).map(([key, label, min, max]) => <label className="field" key={key}><span>{label}</span>
              <input type="number" min={min} max={max} step={key === 'targetKg' ? 'any' : '1'} value={item[key] ?? ''}
                required={key !== 'targetKg' && key !== 'restSeconds'} onChange={(event) => {
                  const nextValue = event.target.value === '' ? undefined : event.target.valueAsNumber
                  editDay(day.id, (next) => {
                    const row = next.exercises[index]
                    if (!row) return
                    if (key === 'targetKg' || key === 'restSeconds') row[key] = nextValue
                    else row[key] = nextValue ?? 0
                  })
                }} />
            </label>)}
          </div>
        </div>)}
        <button className="button button-secondary" type="button" onClick={() => setPicker(day.id)}><Dumbbell size={17} />Добавить упражнение</button>
      </section>)}
      <ActionError error={action.error} />
      <div className="card-actions">
        <button className="button button-secondary" type="button" onClick={() => change((value) => { value.days.push(newDay(value.days.length)) })}><Plus size={17} />Добавить день</button>
        <button className="button button-primary" type="submit" disabled={action.busy}><Check size={18} />Сохранить программу</button>
      </div>
    </form>
    {picker && <ExercisePicker library={library} close={() => setPicker(undefined)} select={(exercise) => {
      editDay(picker, (day) => { day.exercises.push({ exerciseId: exercise.id, sets: 3, minReps: 8, maxReps: 12 }) })
    }} />}
  </div>
}
