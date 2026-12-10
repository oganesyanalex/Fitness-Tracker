import { useEffect, useState } from 'react'
import { ArrowRight, Dumbbell, Layers3, Plus, RotateCcw } from 'lucide-react'
import { Link, useNavigate } from 'react-router'
import type { WorkoutRecord } from '../domain/training'
import type { DraftRecord } from '../domain/training-session'
import { workoutManager } from '../infrastructure/services'
import { IconTile, Modal } from './components'
import { ActionError, LoadTraining, useAction, useLibrary } from './training-ui'

export function StartWorkoutModal({ draft, selectedProgram, limitations, close }: { draft?: DraftRecord; selectedProgram?: string; limitations?: string; close: () => void }) {
  const library = useLibrary()
  const [previous, setPrevious] = useState<WorkoutRecord>()
  const [historyError, setHistoryError] = useState('')
  const [chosen, setChosen] = useState(selectedProgram)
  const [dayId, setDayId] = useState('')
  const [freeName, setFreeName] = useState('')
  const action = useAction()
  const navigate = useNavigate()

  useEffect(() => {
    let active = true
    workoutManager.history().then(([last]) => { if (active) setPrevious(last) }).catch(() => {
      if (active) setHistoryError('Не удалось загрузить предыдущую тренировку.')
    })
    return () => { active = false }
  }, [])

  function openWorkout() {
    close()
    navigate('/workout')
  }

  const data = library.data
  const program = data?.programs.find((item) => item.id === (chosen ?? data.settings.activeProgramId))
  const day = program?.days.find((item) => item.id === dayId) ?? program?.days[0]
  return <Modal title={draft ? 'Тренировка уже идёт' : 'Начать тренировку'} close={close} busy={action.busy}>
    {draft ? <div className="form-flow">
      <div className="start-message"><IconTile icon={Dumbbell} accent /><p>{draft.workout.name}. Подходы сохранены.</p></div>
      <button className="button button-primary" onClick={openWorkout}>Продолжить<ArrowRight size={17} /></button>
    </div> : !data ? <LoadTraining error={library.error} /> : <div className="start-options">
      <section className="start-option">
        <div className="start-option-title"><IconTile icon={Layers3} accent /><h3>По программе</h3></div>
        <label className="field"><span>Программа</span><select value={program?.id ?? ''} onChange={(event) => { setChosen(event.target.value); setDayId('') }}>
          <option value="">Выбрать программу</option>
          {data.programs.map((item) => <option key={item.id} value={item.id}>{item.name}{item.id === data.settings.activeProgramId ? ' · активная' : ''}</option>)}
        </select></label>
        {program && day && <>{limitations && <p className="training-notice">Проверьте, подходят ли упражнения с учётом ограничений из анкеты.</p>}<label className="field"><span>Тренировочный день</span><select value={day.id} onChange={(event) => setDayId(event.target.value)}>
          {program.days.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select></label>
          <button className="button button-primary" disabled={action.busy} onClick={() => void action.run(async () => {
            await workoutManager.startProgram(program, day.id, data.exercises)
            openWorkout()
          })}>Начать по программе<ArrowRight size={17} /></button>
        </>}
        <Link className="section-link" to="/programs" onClick={close}>Смотреть программы<ArrowRight size={15} /></Link>
      </section>
      <section className="start-option">
        <div className="start-option-title"><IconTile icon={Plus} /><h3>Свободная тренировка</h3></div>
        <label className="field"><span>Название <small>необязательно</small></span><input value={freeName} maxLength={80} onChange={(event) => setFreeName(event.target.value)} /></label>
        <button className="button button-secondary" disabled={action.busy} onClick={() => void action.run(async () => {
          await workoutManager.startFree(freeName)
          openWorkout()
        })}>Начать свободную</button>
      </section>
      {previous && <button className="button button-secondary" disabled={action.busy} onClick={() => void action.run(async () => {
        await workoutManager.repeat(previous)
        openWorkout()
      })}><RotateCcw size={17} />Повторить последнюю</button>}
      <ActionError error={action.error || historyError} />
    </div>}
  </Modal>
}
