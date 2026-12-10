import { useState } from 'react'
import type { FormEvent } from 'react'
import { BookOpen, Dumbbell, Plus, Search, Star } from 'lucide-react'
import { Link, useNavigate } from 'react-router'
import { equipmentLabels } from '../data/exercises'
import type { Equipment } from '../data/exercises'
import { muscleGroups } from '../domain/training'
import type { ExerciseRecord, MuscleGroup, ProgramRecord } from '../domain/training'
import type { DraftRecord } from '../domain/training-session'
import { trainingLibrary, workoutManager } from '../infrastructure/services'
import { verifyLocalImage } from './local-image'
import { EmptyBlock, Modal } from './components'
import { ExerciseIllustration } from './exercise-illustration'
import { MuscleMap } from './muscle-map'
import { muscleLabels } from './labels'
import { ActionError, BackLink, LoadTraining, Saved, useAction, useLibrary } from './training-ui'
import type { Library } from './training-ui'

export function TechniqueModal({ exercise, close }: { exercise: ExerciseRecord; close: () => void }) {
  return <Modal title={exercise.name} close={close}>
    <div className="technique-body">
      <ExerciseIllustration exercise={exercise} />
      <div className="tags"><span className="tag tag-accent">{muscleLabels[exercise.primary]}</span>
        {exercise.secondary.map((group) => <span className="tag" key={group}>{muscleLabels[group]}</span>)}
        <span className="tag">{equipmentLabels[exercise.equipment as Equipment]}</span>
      </div>
      <section><h3>Техника</h3><p>{exercise.technique}</p></section>
      <section><h3>Частые ошибки</h3><ul>{exercise.mistakes.map((mistake, index) => <li key={index}>{mistake}</li>)}</ul></section>
      <section className="technique-map">
        <h3>Работающие мышцы</h3>
        <MuscleMap label="Работающие мышцы" initialSide={exercise.primary === 'back' || exercise.primary === 'triceps' ? 'back' : 'front'}
          color={(group) => group === exercise.primary ? '#B5F268' : exercise.secondary.includes(group) ? '#527B56' : '#515b66'} />
        <div className="map-legend"><span><i style={{ backgroundColor: '#B5F268' }} />Основные</span><span><i style={{ backgroundColor: '#527B56' }} />Дополнительные</span></div>
      </section>
    </div>
  </Modal>
}

function CatalogGrid({ library, pick, toggleFavorite, compact, primary, onlyFavorites }: {
  library: Library
  pick: (exercise: ExerciseRecord) => void
  toggleFavorite?: (id: string) => void
  compact?: boolean
  primary?: MuscleGroup
  onlyFavorites?: boolean
}) {
  const [search, setSearch] = useState('')
  const [muscle, setMuscle] = useState<MuscleGroup | ''>(primary ?? '')
  const [equipment, setEquipment] = useState('')
  const [favorite, setFavorite] = useState(onlyFavorites ?? false)
  const [technique, setTechnique] = useState<ExerciseRecord>()
  const [limit, setLimit] = useState(12)
  const normalize = (value: string) => value.trim().toLocaleLowerCase('ru').replaceAll('ё', 'е')
  const query = normalize(search)
  const matches = library.exercises.filter((exercise) =>
    (!muscle || exercise.primary === muscle) && (!equipment || exercise.equipment === equipment)
    && (!favorite || library.settings.favorites.includes(exercise.id))
    && (!query || normalize(exercise.name).includes(query)),
  )

  return <div className="catalog-content">
    <div className="catalog-filters">
      <label className="search-field"><Search size={19} aria-hidden /><input type="search" aria-label="Поиск упражнения" placeholder="Название упражнения" value={search} onChange={(event) => { setSearch(event.target.value); setLimit(12) }} /></label>
      <select aria-label="Группа мышц" value={muscle} onChange={(event) => { setMuscle(event.target.value as MuscleGroup | ''); setLimit(12) }}>
        <option value="">Все мышцы</option>{muscleGroups.map((group) => <option key={group} value={group}>{muscleLabels[group]}</option>)}
      </select>
      <select aria-label="Оборудование" value={equipment} onChange={(event) => { setEquipment(event.target.value); setLimit(12) }}>
        <option value="">Всё оборудование</option>{Object.entries(equipmentLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
      </select>
      <button type="button" className={'button button-secondary favorite-filter' + (favorite ? ' selected' : '')} aria-pressed={favorite}
        onClick={() => { setFavorite(!favorite); setLimit(12) }}><Star size={17} />Избранное</button>
    </div>
    {!compact && <details className="panel catalog-map">
      <summary>Выбрать мышцы на карте</summary>
      <div className="catalog-map-content">
        <MuscleMap selected={muscle || undefined} onSelect={(group) => { setMuscle(muscle === group ? '' : group); setLimit(12) }}
          color={(group) => muscle === group ? '#B5F268' : '#515b66'} />
        <div className="form-flow">
          <p className="muted">Нажмите на область тела, чтобы показать упражнения для этой группы.</p>
          <div className="tags">{muscleGroups.map((group) => <button key={group} type="button" aria-pressed={muscle === group}
            className={'tag map-chip' + (muscle === group ? ' tag-accent' : '')}
            onClick={() => { setMuscle(muscle === group ? '' : group); setLimit(12) }}>{muscleLabels[group]}</button>)}</div>
        </div>
      </div>
    </details>}
    {matches.length ? <div className={compact ? 'picker-grid' : 'catalog-grid'}>
      {matches.slice(0, limit).map((exercise) => {
        const starred = library.settings.favorites.includes(exercise.id)
        return <article className="panel exercise-card" key={exercise.id}>
          {!compact && <ExerciseIllustration exercise={exercise} compact />}
          <div className="exercise-card-content">
            <div className="exercise-card-head"><div><h3>{exercise.name}</h3><p>{muscleLabels[exercise.primary]} · {equipmentLabels[exercise.equipment as Equipment]}</p></div>
              {toggleFavorite && <button type="button" className={'icon-button favorite-button' + (starred ? ' selected' : '')}
                aria-pressed={starred} aria-label={starred ? 'Убрать из избранного' : 'В избранное'} onClick={() => toggleFavorite(exercise.id)}>
                <Star size={18} fill={starred ? 'currentColor' : 'none'} />
              </button>}
            </div>
            <div className="card-actions">
              <button type="button" className="button button-secondary" onClick={() => setTechnique(exercise)}><BookOpen size={16} />Техника</button>
              <button type="button" className="button button-primary" onClick={() => pick(exercise)}><Plus size={17} />Добавить</button>
            </div>
          </div>
        </article>
      })}
    </div> : <div className="panel standalone-empty"><EmptyBlock icon={Search} title="Упражнений не найдено">Измените запрос или фильтры.</EmptyBlock></div>}
    {matches.length > limit && <button type="button" className="button button-secondary more-button" onClick={() => setLimit((value) => value + 12)}>Показать ещё · {limit} из {matches.length}</button>}
    {technique && <TechniqueModal exercise={technique} close={() => setTechnique(undefined)} />}
  </div>
}

export function ExercisePicker({ library, close, select, primary, title = 'Добавить упражнение' }: {
  library: Library; close: () => void; select: (exercise: ExerciseRecord) => void | Promise<void>; primary?: MuscleGroup; title?: string
}) {
  const action = useAction()
  return <Modal title={title} close={close} busy={action.busy} className="picker-modal">
    <ActionError error={action.error} />
    <fieldset disabled={action.busy}>
      <CatalogGrid library={library} compact primary={primary} pick={(exercise) => void action.run(async () => {
        await select(exercise)
        close()
      })} />
    </fieldset>
  </Modal>
}

function CustomExerciseModal({ close, saved }: { close: () => void; saved: () => Promise<void> }) {
  const [primary, setPrimary] = useState<MuscleGroup>('chest')
  const [secondary, setSecondary] = useState<MuscleGroup[]>([])
  const [image, setImage] = useState<File>()
  const action = useAction()

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const fields = new FormData(event.currentTarget)
    void action.run(async () => {
      if (image) await verifyLocalImage(image, 3 * 1024 * 1024)
      await trainingLibrary.addExercise({
        name: String(fields.get('name')), primary, secondary, equipment: String(fields.get('equipment')),
        technique: String(fields.get('technique')), mistakes: String(fields.get('mistakes')).split('\n').map((line) => line.trim()).filter(Boolean),
        illustrationBlob: image,
      })
      await saved()
      close()
    })
  }

  return <Modal title="Своё упражнение" close={close} busy={action.busy}>
    <form className="form-flow" onSubmit={submit}>
      <label className="field"><span>Название</span><input name="name" required maxLength={80} /></label>
      <div className="field-grid">
        <label className="field"><span>Основная группа</span><select value={primary} onChange={(event) => setPrimary(event.target.value as MuscleGroup)}>
          {muscleGroups.map((group) => <option key={group} value={group}>{muscleLabels[group]}</option>)}
        </select></label>
        <label className="field"><span>Оборудование</span><select name="equipment">
          {Object.entries(equipmentLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
        </select></label>
      </div>
      <fieldset className="options"><legend>Дополнительные мышцы</legend><div className="choices">
        {muscleGroups.filter((group) => group !== primary).map((group) => <label key={group} className="choice">
          <input type="checkbox" checked={secondary.includes(group)} onChange={() => setSecondary((current) =>
            current.includes(group) ? current.filter((value) => value !== group) : [...current, group])} />
          <span>{muscleLabels[group]}</span>
        </label>)}
      </div></fieldset>
      <label className="field"><span>Техника</span><textarea name="technique" required maxLength={800} rows={2} /></label>
      <label className="field"><span>Частые ошибки <small>по одной на строку</small></span><textarea name="mistakes" required maxLength={800} rows={2} /></label>
      <label className="field"><span>Иллюстрация <small>необязательно</small></span><input type="file" accept="image/png,image/jpeg,image/webp" onChange={(event) => setImage(event.target.files?.[0])} /></label>
      <ActionError error={action.error} />
      <div className="modal-actions"><button className="button button-primary" type="submit" disabled={action.busy}>Сохранить упражнение</button></div>
    </form>
  </Modal>
}

function AddFromCatalog({ exercise, programs, draft, close, saved }: {
  exercise: ExerciseRecord; programs: ProgramRecord[]; draft?: DraftRecord; close: () => void; saved: () => Promise<void>
}) {
  const navigate = useNavigate()
  const [target, setTarget] = useState('')
  const [dayId, setDayId] = useState('')
  const action = useAction()
  const program = programs.find((item) => item.id === target)

  return <Modal title={'Добавить: ' + exercise.name} close={close} busy={action.busy}>
    <div className="form-flow">
      <button className="button button-primary" disabled={action.busy} onClick={() => void action.run(async () => {
        if (draft) {
          const previous = workoutManager.previousSets(await workoutManager.history()).get(exercise.id)
          await workoutManager.change(draft.workout.id, (session) => session.addExercise(exercise, previous))
        } else {
          await workoutManager.startFree('Свободная тренировка', new Date(), [exercise])
        }
        close()
        navigate('/workout')
      })}><Dumbbell size={17} />{draft ? 'В текущую тренировку' : 'Начать тренировку с упражнением'}</button>
      {programs.length ? <div className="form-flow">
        <label className="field"><span>Своя программа</span><select value={target} onChange={(event) => {
          const next = programs.find((item) => item.id === event.target.value)
          setTarget(event.target.value)
          setDayId(next?.days[0]?.id ?? '')
        }}><option value="">Выбрать программу</option>{programs.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
        {program && <><label className="field"><span>День</span><select value={dayId} onChange={(event) => setDayId(event.target.value)}>
          {program.days.map((day) => <option value={day.id} key={day.id}>{day.name}</option>)}
        </select></label>
          <button className="button button-secondary" disabled={!dayId || action.busy} onClick={() => void action.run(async () => {
            const current = (await trainingLibrary.read()).programs.find((item) => item.id === program.id)
            if (!current?.days.some((day) => day.id === dayId)) throw new Error('День программы не найден.')
            await trainingLibrary.saveProgram({ ...current, days: current.days.map((day) => day.id === dayId
              ? { ...day, exercises: [...day.exercises, { exerciseId: exercise.id, sets: 3, minReps: 8, maxReps: 12 }] } : day) }, true)
            await saved()
            close()
          })}>Добавить в программу</button></>}
      </div> : <Link className="section-link" to="/programs/new">Создать свою программу</Link>}
      <ActionError error={action.error} />
    </div>
  </Modal>
}

export function CatalogPage({ draft }: { draft?: DraftRecord }) {
  const library = useLibrary()
  const [custom, setCustom] = useState(false)
  const [picked, setPicked] = useState<ExerciseRecord>()
  const [saved, setSaved] = useState('')
  const action = useAction()

  if (!library.data) return <LoadTraining error={library.error} />
  const data = library.data
  return <div className="content-flow">
    <BackLink to="/profile">Профиль</BackLink>
    <header className="page-heading page-heading-actions">
      <div><h1>Каталог упражнений</h1><p>{data.exercises.length} упражнений · техника и оборудование</p></div>
      <button className="button button-primary" onClick={() => setCustom(true)}><Plus size={18} />Своё упражнение</button>
    </header>
    {saved && <Saved>{saved}</Saved>}
    <ActionError error={action.error} />
    <CatalogGrid library={data} pick={(exercise) => { setPicked(exercise); setSaved('') }}
      toggleFavorite={(id) => void action.run(async () => { await trainingLibrary.toggleFavorite(id); await library.refresh() })} />
    {custom && <CustomExerciseModal close={() => setCustom(false)} saved={async () => { await library.refresh(); setSaved('Упражнение сохранено') }} />}
    {picked && <AddFromCatalog exercise={picked} programs={data.programs.filter((program) => program.source === 'custom')}
      draft={draft} close={() => setPicked(undefined)} saved={async () => { await library.refresh(); setSaved('Упражнение добавлено в программу') }} />}
  </div>
}
