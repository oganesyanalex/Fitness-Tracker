import { useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { ArrowRight, Check, ClipboardList, RotateCcw } from 'lucide-react'
import {
  defaultWeeklyTarget, experienceLevels, goals, sessionLengths, trainingPlaces, weeklyTargets,
} from '../domain/profile'
import type { Questionnaire } from '../domain/profile'
import { errorText, IconTile, Modal } from './components'
import { experienceLabels, goalLabels, placeLabels } from './labels'

const defaults: Questionnaire = {
  goal: 'maintenance',
  experience: 'beginner',
  weeklyTarget: defaultWeeklyTarget,
  place: 'gym',
  sessionMinutes: 60,
  limitations: '',
}

function Options<T extends string | number>({
  label, name, values, current, select, render,
}: { label: string; name: string; values: readonly T[]; current: T; select: (value: T) => void; render: (value: T) => ReactNode }) {
  return <fieldset className="options">
    <legend>{label}</legend>
    <div className="choices">
      {values.map((value) => <label key={value} className="choice">
        <input type="radio" name={name} checked={value === current} onChange={() => select(value)} />
        <span>{render(value)}</span>
      </label>)}
    </div>
  </fieldset>
}

export function QuestionnaireModal({
  answers, allowSkip, save, skip, reset, close,
}: {
  answers?: Questionnaire
  allowSkip: boolean
  save: (answers: Questionnaire) => Promise<void>
  skip: () => Promise<void>
  reset: () => Promise<void>
  close: () => void
}) {
  const [form, setForm] = useState(answers ?? defaults)
  const [busy, setBusy] = useState(false)
  const [confirmReset, setConfirmReset] = useState(false)
  const [error, setError] = useState('')

  function select<K extends keyof Questionnaire>(key: K, value: Questionnaire[K]) {
    setForm((current) => ({ ...current, [key]: value }))
  }

  async function submit(action: () => Promise<void>, failureMessage = 'Не удалось сохранить анкету. Попробуйте ещё раз.') {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      await action()
      close()
    } catch (failure) {
      setError(errorText(failure, failureMessage))
      setBusy(false)
    }
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    void submit(() => save(form))
  }

  if (confirmReset) return <Modal title="Сбросить анкету?" close={close} busy={busy}>
    <p className="muted">Сохранённые ответы будут удалены. Анкету можно будет заполнить заново.</p>
    {error && <p className="feedback error" role="alert">{error}</p>}
    <div className="modal-actions">
      <button className="button button-secondary" type="button" disabled={busy} autoFocus onClick={() => {
        setError('')
        setConfirmReset(false)
      }}>Отмена</button>
      <button className="button button-danger" type="button" disabled={busy}
        onClick={() => void submit(reset, 'Не удалось сбросить анкету. Попробуйте ещё раз.')}>
        {busy ? 'Сбрасываем…' : 'Сбросить'}
      </button>
    </div>
  </Modal>

  return <Modal title={answers ? 'Редактировать анкету' : 'Анкета тренировок'} close={close} busy={busy}>
    <form className="survey" onSubmit={onSubmit}>
      <div className="survey-intro"><IconTile icon={ClipboardList} accent /><p>Выберите цель и удобный ритм. Ответы можно изменить в профиле.</p></div>
      <fieldset disabled={busy} className="survey-fields">
        <Options label="Цель тренировок" name="goal" values={goals} current={form.goal} select={(value) => select('goal', value)} render={(value) => goalLabels[value]} />
        <Options label="Опыт" name="experience" values={experienceLevels} current={form.experience} select={(value) => select('experience', value)} render={(value) => experienceLabels[value]} />
        <div className="survey-grid">
          <Options label="Тренировок в неделю" name="weeklyTarget" values={weeklyTargets} current={form.weeklyTarget} select={(value) => select('weeklyTarget', value)} render={(value) => value} />
          <Options label="Продолжительность" name="duration" values={sessionLengths} current={form.sessionMinutes} select={(value) => select('sessionMinutes', value)} render={(value) => value + ' мин'} />
        </div>
        <Options label="Место тренировок" name="place" values={trainingPlaces} current={form.place} select={(value) => select('place', value)} render={(value) => placeLabels[value]} />
        <label className="field">
          <span>Ограничения и травмы <small>необязательно</small></span>
          <textarea rows={2} maxLength={500} value={form.limitations} onChange={(event) => select('limitations', event.target.value)} />
        </label>
      </fieldset>
      {error && <p className="feedback error" role="alert">{error}</p>}
      <div className="modal-actions">
        {answers && <button className="button button-secondary danger-link" type="button" disabled={busy} onClick={() => {
          setError('')
          setConfirmReset(true)
        }}><RotateCcw size={17} aria-hidden="true" />Сбросить анкету</button>}
        {allowSkip && <button className="button button-secondary" type="button" disabled={busy} onClick={() => void submit(skip)}>Пропустить</button>}
        <button className="button button-primary" type="submit" disabled={busy}>
          {answers ? <Check size={18} /> : <ArrowRight size={18} />} {busy ? 'Сохраняем…' : 'Сохранить'}
        </button>
      </div>
    </form>
  </Modal>
}
