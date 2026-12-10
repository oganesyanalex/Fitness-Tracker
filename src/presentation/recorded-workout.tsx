import { useState } from 'react'
import type { FormEvent } from 'react'
import { Check, Plus, Trash2 } from 'lucide-react'
import { localDay } from '../domain/dates'
import type { SetRecord, Workout, WorkoutRecord } from '../domain/training'
import { blankSet, draftExercise } from '../domain/training-session'
import { workoutManager } from '../infrastructure/services'
import { ExercisePicker } from './catalog'
import { Modal } from './components'
import { decimal } from './labels'
import { ActionError, useAction, useLibrary } from './training-ui'

export function RecordedSets({ workout }: { workout: Workout }) {
  return <div className="recorded-sets">
    {workout.completedExercises.map((item) => <div className="summary-exercise" key={item.toRecord().id}>
      <h3>{item.exercise.name}</h3><div className="tags">{item.completedSets.map((set, index) => {
        const saved = set.toRecord()
        return <span className="tag" key={saved.id}>{index + 1}. {saved.weightKg === null ? '' : decimal.format(saved.weightKg) + ' кг × '}{saved.reps} повт.{saved.kind === 'warmup' ? ' · разминка' : ''}</span>
      })}</div>
    </div>)}
  </div>
}

export function WorkoutDeleteButton({ record, onDeleted }: { record: WorkoutRecord; onDeleted?: () => void }) {
  const [confirm, setConfirm] = useState(false)
  const action = useAction()
  const close = () => setConfirm(false)

  return <>
    <button className="button button-secondary danger-link" aria-label="Удалить тренировку"
      onClick={() => setConfirm(true)}><Trash2 size={17} aria-hidden="true" />Удалить</button>
    {confirm && <Modal title="Удалить тренировку?" close={close} busy={action.busy}>
      <div className="form-flow">
        <p className="muted">«{record.name}» и её подходы будут удалены из истории. Восстановить запись нельзя.</p>
        <ActionError error={action.error} />
      </div>
      <div className="modal-actions">
        <button className="button button-secondary" disabled={action.busy} onClick={close}>Отмена</button>
        <button className="button button-danger" disabled={action.busy} onClick={() => void action.run(async () => {
          await workoutManager.deleteCompleted(record.id)
          close()
          onDeleted?.()
        })}>{action.busy ? 'Удаляем…' : 'Удалить тренировку'}</button>
      </div>
    </Modal>}
  </>
}

export function WorkoutEditModal({ record, close }: { record: WorkoutRecord; close: () => void }) {
  const [exercises, setExercises] = useState(() => structuredClone(record.exercises))
  const [pickExercise, setPickExercise] = useState(false)
  const library = useLibrary()
  const action = useAction()
  const duration = Math.max(0, Math.floor((Date.parse(record.finishedAt ?? record.startedAt) - Date.parse(record.startedAt)) / 1000))

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const fields = new FormData(event.currentTarget)
    void action.run(async () => {
      await workoutManager.editCompleted(record, {
        name: String(fields.get('name')), day: String(fields.get('day')), note: String(fields.get('note') ?? ''),
        duration: Number(fields.get('minutes')) * 60 + Number(fields.get('seconds')),
        rating: Number(fields.get('rating')) || undefined, exercises,
      })
      close()
    })
  }

  function updateSet(itemId: string, setId: string, change: Partial<SetRecord>) {
    setExercises((items) => items.map((item) => item.id === itemId
      ? { ...item, sets: item.sets.map((set) => set.id === setId ? { ...set, ...change } : set) } : item))
  }

  return <>
    <Modal title="Редактировать тренировку" close={close} busy={action.busy} className="record-edit-modal">
      <form className="form-flow" onSubmit={submit}>
        <label className="field"><span>Название</span><input name="name" required maxLength={180} defaultValue={record.name} /></label>
        <div className="field-grid">
          <label className="field"><span>Дата тренировки</span><input type="date" name="day" required max={localDay(new Date())}
            defaultValue={localDay(new Date(record.finishedAt ?? record.startedAt))} /></label>
          <label className="field"><span>Оценка</span><select name="rating" defaultValue={record.rating ?? ''}>
            <option value="">Без оценки</option>{[1, 2, 3, 4, 5].map((rating) => <option value={rating} key={rating}>{rating} из 5</option>)}
          </select></label>
        </div>
        <div className="field-grid">
          <label className="field"><span>Продолжительность, мин</span><input type="number" name="minutes" required min={0} max={44640} defaultValue={Math.floor(duration / 60)} /></label>
          <label className="field"><span>Оставшиеся секунды</span><input type="number" name="seconds" required min={0} max={59} defaultValue={duration % 60} /></label>
        </div>
        <label className="field"><span>Заметка</span><textarea name="note" rows={2} maxLength={1000} defaultValue={record.note} /></label>
        <h3 className="record-edit-title">Выполненные подходы</h3>
        {exercises.filter((item) => !item.skipped).map((item) => <section className="prescription" key={item.id}>
          <strong>{item.exercise.name}</strong>
          {item.sets.filter((set) => set.completed).map((set, index) => <div className="record-set" key={set.id}>
            <span className="set-index">{index + 1}</span>
            <label className="field"><span>Вес, кг</span><input type="number" min={0} step="any" inputMode="decimal" value={set.weightKg ?? ''}
              onChange={(event) => updateSet(item.id, set.id, { weightKg: event.target.value === '' ? null : event.target.valueAsNumber })} /></label>
            <label className="field"><span>Повторы</span><input type="number" min={1} required inputMode="numeric" value={set.reps || ''}
              onChange={(event) => updateSet(item.id, set.id, { reps: Number(event.target.value) })} /></label>
            <label className="field record-kind"><span>Тип</span><select value={set.kind} onChange={(event) => updateSet(item.id, set.id, { kind: event.target.value as SetRecord['kind'] })}>
              <option value="working">Рабочий</option><option value="warmup">Разминка</option>
            </select></label>
            <button type="button" className="icon-button danger-link" aria-label="Удалить подход" onClick={() => setExercises((items) =>
              items.map((entry) => entry.id === item.id ? { ...entry, sets: entry.sets.filter((value) => value.id !== set.id) } : entry))}><Trash2 size={17} /></button>
          </div>)}
          <button className="button button-secondary" type="button" onClick={() => setExercises((items) => items.map((entry) => entry.id === item.id
            ? { ...entry, sets: [...entry.sets, { ...blankSet(), completed: true }] } : entry))}><Plus size={17} />Добавить подход</button>
        </section>)}
        {library.data && <button className="button button-secondary" type="button" onClick={() => setPickExercise(true)}><Plus size={17} />Добавить упражнение</button>}
        <ActionError error={action.error || library.error} />
        <div className="modal-actions"><button className="button button-primary" type="submit" disabled={action.busy}><Check size={17} />Сохранить изменения</button></div>
      </form>
    </Modal>
    {pickExercise && library.data && <ExercisePicker library={library.data} close={() => setPickExercise(false)}
      select={(exercise) => setExercises((items) => [...items, draftExercise(exercise, [{ ...blankSet(), completed: true }])])} />}
  </>
}
