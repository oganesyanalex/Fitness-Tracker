import { useEffect, useId, useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import { ArrowRight, BookOpen, Check, ChevronDown, Circle, Dumbbell, Plus, Repeat2, Trash2 } from 'lucide-react'
import { Link, useNavigate } from 'react-router'
import { Workout } from '../domain/training'
import type { ExerciseRecord, SetRecord, WorkoutExerciseRecord } from '../domain/training'
import { formatSetNumber, parseSetNumber } from '../domain/workout-input'
import { RestTimer, WorkoutClock } from './rest-timer'
import type { DraftRecord, TrainingSession, TrainingSettings } from '../domain/training-session'
import { workoutManager } from '../infrastructure/services'
import { ExercisePicker, TechniqueModal } from './catalog'
import { EmptyBlock, Modal } from './components'
import { decimal } from './labels'
import { ActionError, BackLink, LoadTraining, Reorder, useAction, useLibrary } from './training-ui'
import type { Library } from './training-ui'

export function WorkoutPage({ draft }: { draft?: DraftRecord }) {
  const library = useLibrary()
  if (!draft) return <div className="content-flow">
    <BackLink to="/">Главная</BackLink>
    <header className="page-heading"><h1>Тренировка</h1><p>Запись упражнений и подходов</p></header>
    <section className="panel standalone-empty">
      <EmptyBlock icon={Dumbbell} title="Нет активной тренировки">Начните новую тренировку с главной страницы.</EmptyBlock>
      <Link to="/programs" className="button button-secondary">Открыть программы<ArrowRight size={17} /></Link>
    </section>
  </div>
  if (!library.data) return <LoadTraining error={library.error} />
  return <ActiveWorkout key={draft.workout.id} draft={draft} library={library.data} />
}

function ActiveWorkout({ draft, library }: { draft: DraftRecord; library: Library }) {
  const { workout, rest } = draft
  const action = useAction()
  const navigate = useNavigate()
  const [selection, setSelection] = useState<string>()
  const [picker, setPicker] = useState<{ replacing?: WorkoutExerciseRecord }>()
  const [technique, setTechnique] = useState<ExerciseRecord>()
  const [modal, setModal] = useState<'finish' | 'discard'>()
  const [previous, setPrevious] = useState(new Map<string, SetRecord>())
  const [historyError, setHistoryError] = useState('')
  useEffect(() => {
    let active = true
    workoutManager.history().then((history) => {
      if (active) setPrevious(workoutManager.previousSets(history))
    }).catch(() => { if (active) setHistoryError('Прошлые результаты пока недоступны.') })
    return () => { active = false }
  }, [])

  const current = useMemo(() => new Workout(workout), [workout])
  const next = workout.exercises.find((item) => !item.skipped && (!item.sets.length || !item.sets.every((set) => set.completed)))
  const selected = selection ?? workout.exercises[0]?.id

  function update(change: (session: TrainingSession) => void) {
    void action.run(() => workoutManager.change(workout.id, change))
  }

  function finish(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const fields = new FormData(event.currentTarget)
    const rating = Number(fields.get('rating')) || undefined
    void action.run(async () => {
      const record = await workoutManager.finish(workout.id, String(fields.get('note') ?? ''), rating)
      navigate('/history/' + record.id, { replace: true, state: { completed: true } })
    })
  }

  return <div className="content-flow active-workout">
    <BackLink to="/">Главная</BackLink>
    <header className="page-heading page-heading-actions">
      <div><h1>{workout.name}</h1><p>Выполнено подходов: {current.setCount} · Объём: {decimal.format(current.volumeKg)} кг</p></div>
      <div className="workout-header-tools">
        <WorkoutClock startedAt={workout.startedAt} />
        <a className="button button-secondary rest-shortcut" href="#workout-rest">Таймер отдыха</a>
      </div>
      <p className="draft-status" role="status">{action.busy ? 'Сохраняем…' : action.error ? 'Проверьте сообщение о сохранении' : 'Черновик сохранён'}</p>
    </header>
    <div className="workout-layout">
      <div className="workout-main form-flow">
        <div className="card-actions workout-title-row"><h2>Упражнения <span>{workout.exercises.length}</span></h2>
          <button className="button button-primary" onClick={() => setPicker({})}><Plus size={18} />Добавить упражнение</button>
        </div>
        <ActionError error={action.error} />
        {historyError && <p className="muted" role="status">{historyError}</p>}
        {!workout.exercises.length && <section className="panel standalone-empty">
          <EmptyBlock icon={Dumbbell} title="Тренировка пока пуста">Добавьте первое упражнение и запишите подход.</EmptyBlock>
        </section>}
        {workout.exercises.map((item, index) => <ExerciseBlock key={item.id}
          item={item} index={index} length={workout.exercises.length} selected={selected === item.id}
          next={next?.id === item.id} previous={previous.get(item.exercise.id)} settings={library.settings}
          select={() => setSelection(selected === item.id ? '' : item.id)}
          technique={() => setTechnique(item.exercise)} replace={() => setPicker({ replacing: item })}
          update={update} />)}
      </div>
      <aside className="workout-aside form-flow">
        <RestTimer rest={rest} settings={library.settings} update={update} />
        <section className="panel workout-controls">
          <button className="button button-primary" disabled={!current.setCount || action.busy} onClick={() => setModal('finish')}><Check size={18} />Завершить тренировку</button>
          <button className="text-button danger-link" onClick={() => setModal('discard')}>Отменить тренировку</button>
        </section>
      </aside>
    </div>
    {picker && <ExercisePicker library={library} primary={picker.replacing?.exercise.primary}
      title={picker.replacing ? 'Заменить упражнение' : 'Добавить упражнение'} close={() => setPicker(undefined)}
      select={async (exercise) => {
        const replacing = picker.replacing
        let selectedId = replacing?.id
        await workoutManager.change(workout.id, (session) => {
          if (replacing) session.replaceExercise(replacing.id, exercise, previous.get(exercise.id))
          else selectedId = session.addExercise(exercise, previous.get(exercise.id))
        })
        setSelection(selectedId)
      }} />}
    {technique && <TechniqueModal exercise={technique} close={() => setTechnique(undefined)} />}
    {modal === 'finish' && <Modal title="Завершить тренировку" close={() => setModal(undefined)} busy={action.busy}>
      <form onSubmit={finish} className="form-flow">
        <label className="field"><span>Заметка <small>необязательно</small></span><textarea rows={3} name="note" maxLength={1000} /></label>
        <label className="field"><span>Оценка тренировки <small>необязательно</small></span><select name="rating">
          <option value="">Без оценки</option>{[1, 2, 3, 4, 5].map((value) => <option key={value} value={value}>{value} из 5</option>)}
        </select></label>
        <ActionError error={action.error} />
        <div className="modal-actions"><button type="submit" disabled={action.busy} className="button button-primary"><Check size={17} />Сохранить в историю</button></div>
      </form>
    </Modal>}
    {modal === 'discard' && <Modal title="Отменить тренировку?" close={() => setModal(undefined)} busy={action.busy}>
      <p className="muted">Черновик и записанные в нём подходы будут удалены.</p>
      <ActionError error={action.error} />
      <div className="modal-actions">
        <button className="button button-secondary" onClick={() => setModal(undefined)}>Вернуться</button>
        <button className="button button-danger" disabled={action.busy} onClick={() => void action.run(async () => {
          await workoutManager.discard(workout.id)
          navigate('/', { replace: true })
        })}>Удалить черновик</button>
      </div>
    </Modal>}
  </div>
}

function ExerciseBlock({ item, index, length, selected, next, previous, settings, select, technique, replace, update }: {
  item: WorkoutExerciseRecord; index: number; length: number; selected: boolean; next: boolean
  previous?: SetRecord; settings: TrainingSettings; select: () => void; technique: () => void; replace: () => void
  update: (change: (session: TrainingSession) => void) => void
}) {
  const completedCount = item.sets.filter((set) => set.completed).length
  const done = item.sets.length > 0 && completedCount === item.sets.length && !item.skipped
  const previousText = previous
    ? (previous.weightKg === null ? '' : decimal.format(previous.weightKg) + ' кг × ') + previous.reps + ' повт.'
    : 'нет данных'

  return <section className={'panel workout-exercise' + (next ? ' workout-next' : '')}>
    <button className="exercise-toggle" aria-expanded={selected} onClick={select}>
      <span className={'exercise-index' + (done ? ' done' : '')}>{done ? <Check size={17} /> : index + 1}</span>
      <span><strong>{item.exercise.name}</strong><small>{item.skipped ? 'Пропущено' : done ? 'Выполнено' : next ? 'Следующее' : 'В плане'} · {completedCount} из {item.sets.length} подх.{item.plannedSets !== undefined && item.plannedSets !== item.sets.length ? ' · в плане ' + item.plannedSets : ''}</small></span>
      <ChevronDown size={19} className={selected ? 'chevron-open' : ''} aria-hidden />
    </button>
    {selected && <div className="exercise-body">
      <div className="exercise-tools">
        <button className="section-link" onClick={technique}><BookOpen size={17} />Техника</button>
        <button className="section-link" disabled={completedCount > 0} onClick={replace}><Repeat2 size={17} />Заменить</button>
        <button className="section-link" disabled={completedCount > 0} onClick={() => update((session) => session.toggleSkip(item.id))}>{item.skipped ? 'Вернуть' : 'Пропустить'}</button>
        <Reorder index={index} length={length} move={(direction) => update((session) => session.reorderExercise(item.id, direction))} />
      </div>
      <p className="last-set">Ранее: {previousText}</p>
      {!item.skipped && <>
        {item.sets.map((set, setIndex) => <div className={'set-row' + (set.completed ? ' set-complete' : '')} key={set.id}>
          <span className="set-index">{setIndex + 1}</span>
          <label className="field set-kind"><span>Тип</span><select value={set.kind} onChange={(event) => {
            const kind = event.target.value as SetRecord['kind']
            update((session) => session.editSet(item.id, set.id, { kind }))
          }}><option value="working">Рабочий</option><option value="warmup">Разминка</option></select></label>
          <SetNumber label="Вес, кг" value={set.weightKg} optional onChange={(weightKg) => update((session) => session.editSet(item.id, set.id, { weightKg }))} />
          <SetNumber label="Повторы" value={set.reps || null} minimum={set.completed ? 1 : 0}
            onChange={(reps) => update((session) => session.editSet(item.id, set.id, { reps: reps ?? 0 }))} />
          <button className={'icon-button set-check' + (set.completed ? ' checked' : '')} aria-label={set.completed ? 'Снять отметку подхода' : 'Отметить подход'} aria-pressed={set.completed}
            onClick={() => update((session) => session.toggleSet(item.id, set.id, settings, Date.now()))}>
            {set.completed ? <Check size={20} /> : <Circle size={18} />}
          </button>
          <button className="icon-button set-remove danger-link" aria-label="Удалить подход" onClick={() => update((session) => session.removeSet(item.id, set.id))}><Trash2 size={16} /></button>
        </div>)}
        <div className="card-actions">
          <button className="button button-secondary" onClick={() => update((session) => session.addSet(item.id))}><Plus size={17} />Добавить подход</button>
          {previous && item.sets.some((set) => !set.completed) && <button className="section-link" onClick={() => update((session) => {
            const set = item.sets.find((row) => !row.completed)
            if (set) session.editSet(item.id, set.id, { reps: previous.reps, weightKg: previous.weightKg })
          })}>Подставить прошлый результат</button>}
        </div>
      </>}
    </div>}
  </section>
}

function SetNumber({ label, value, onChange, optional = false, minimum = 0 }: {
  label: string; value: number | null; onChange: (value: number | null) => void; optional?: boolean; minimum?: number
}) {
  const [text, setText] = useState<string>()
  const labelId = useId()
  const errorId = useId()
  const invalid = text !== undefined && parseSetNumber(text, optional, minimum) === undefined
  return <label className="field set-number"><span id={labelId}>{label}</span>
    <input type="text" inputMode={optional ? 'decimal' : 'numeric'} autoComplete="off"
      value={text ?? formatSetNumber(value)} placeholder="—" aria-labelledby={labelId} aria-invalid={invalid || undefined}
      aria-describedby={invalid ? errorId : undefined} onBlur={() => setText(undefined)} onChange={(event) => {
        const next = event.currentTarget.value
        setText(next)
        const parsed = parseSetNumber(next, optional, minimum)
        if (parsed !== undefined) onChange(parsed)
      }} />
    {invalid && <small id={errorId} className="set-input-error">{optional ? 'Введите вес от 0' : 'Введите целое число'}</small>}
  </label>
}