import { Workout } from './training'
import type { ExerciseRecord, SetRecord, WorkoutExerciseRecord, WorkoutRecord } from './training'

export interface RestState {
  endsAt: number | null
  remaining: number
}

export interface DraftRecord {
  slot: 'active'
  workout: WorkoutRecord
  rest: RestState
}

export interface TrainingSettings {
  id: 'local'
  activeProgramId?: string
  favorites: string[]
  restSeconds: number
  autoRest: boolean
}

export const defaultTrainingSettings: TrainingSettings = {
  id: 'local', favorites: [], restSeconds: 90, autoRest: true,
}

export function blankSet(values: Partial<Pick<SetRecord, 'weightKg' | 'reps' | 'kind'>> = {}): SetRecord {
  return { id: crypto.randomUUID(), weightKg: null, reps: 0, kind: 'working', ...values, completed: false }
}

export function draftExercise(exercise: ExerciseRecord, sets: SetRecord[] = [blankSet()], restSeconds?: number): WorkoutExerciseRecord {
  return { id: crypto.randomUUID(), exercise, sets, skipped: false, plannedSets: sets.length, restSeconds }
}

export function moveItem<T>(items: T[], index: number, direction: -1 | 1) {
  const nextIndex = index + direction
  const item = items[index]
  const neighbor = items[nextIndex]
  if (item !== undefined && neighbor !== undefined) {
    items[index] = neighbor
    items[nextIndex] = item
  }
}

export class TrainingSession {
  private readonly data: DraftRecord

  constructor(record: DraftRecord) {
    this.data = { slot: 'active', workout: new Workout(record.workout).toRecord(), rest: { ...record.rest } }
  }

  static start(name: string, exercises: WorkoutExerciseRecord[], now: Date, programId?: string) {
    return new TrainingSession({
      slot: 'active',
      workout: { id: crypto.randomUUID(), name, startedAt: now.toISOString(), finishedAt: null, exercises, programId },
      rest: { endsAt: null, remaining: 0 },
    })
  }

  get id() { return this.data.workout.id }

  addExercise(exercise: ExerciseRecord, previous?: SetRecord) {
    const added = draftExercise(exercise, [blankSet(previous && {
      weightKg: previous.weightKg, reps: previous.reps, kind: previous.kind,
    })])
    this.data.workout.exercises.push(added)
    return added.id
  }

  replaceExercise(id: string, exercise: ExerciseRecord, previous?: SetRecord) {
    const current = this.exercise(id)
    if (current.sets.some((set) => set.completed)) throw new Error('Упражнение с выполненными подходами можно сохранить и добавить другое.')
    current.exercise = exercise
    current.skipped = false
    current.sets = current.sets.map((set) => blankSet({ reps: previous?.reps ?? set.reps, weightKg: previous?.weightKg ?? null, kind: set.kind }))
  }

  reorderExercise(id: string, direction: -1 | 1) {
    moveItem(this.data.workout.exercises, this.data.workout.exercises.findIndex((item) => item.id === id), direction)
  }

  toggleSkip(id: string) {
    const exercise = this.exercise(id)
    if (exercise.sets.some((set) => set.completed)) throw new Error('Снимите отметки подходов перед пропуском упражнения.')
    exercise.skipped = !exercise.skipped
  }

  addSet(id: string) {
    const exercise = this.exercise(id)
    const last = exercise.sets.at(-1)
    exercise.sets.push(blankSet(last && { weightKg: last.weightKg, reps: last.reps, kind: last.kind }))
  }

  removeSet(id: string, setId: string) {
    const exercise = this.exercise(id)
    exercise.sets = exercise.sets.filter((set) => set.id !== setId)
  }

  editSet(id: string, setId: string, changes: Partial<Pick<SetRecord, 'weightKg' | 'reps' | 'kind'>>) {
    Object.assign(this.set(id, setId), changes)
  }

  toggleSet(id: string, setId: string, settings: TrainingSettings, now: number) {
    const exercise = this.exercise(id)
    const set = this.set(id, setId)
    if (exercise.skipped) throw new Error('Верните упражнение в тренировку.')
    if (!set.completed && set.reps < 1) throw new Error('Укажите количество повторений.')
    set.completed = !set.completed
    if (set.completed && settings.autoRest) this.startRest(exercise.restSeconds ?? settings.restSeconds, now)
  }

  startRest(seconds: number, now: number) {
    this.data.rest = { endsAt: now + seconds * 1000, remaining: 0 }
  }

  pauseRest(now: number) {
    this.data.rest = { endsAt: null, remaining: remainingRest(this.data.rest, now) }
  }

  clearRest() {
    this.data.rest = { endsAt: null, remaining: 0 }
  }

  finish(note: string, rating: number | undefined, now: Date) {
    const workout = new Workout(this.data.workout)
    if (workout.setCount === 0) throw new Error('Отметьте хотя бы один выполненный подход.')
    if (note.length > 1000 || (rating !== undefined && (!Number.isInteger(rating) || rating < 1 || rating > 5))) {
      throw new Error('Проверьте заметку и оценку.')
    }
    return new Workout({ ...workout.toRecord(), finishedAt: now.toISOString(), note: note.trim() || undefined, rating })
  }

  toRecord(): DraftRecord {
    return { slot: 'active', workout: new Workout(this.data.workout).toRecord(), rest: { ...this.data.rest } }
  }

  private exercise(id: string) {
    const exercise = this.data.workout.exercises.find((item) => item.id === id)
    if (!exercise) throw new Error('Упражнение отсутствует в тренировке.')
    return exercise
  }

  private set(id: string, setId: string) {
    const set = this.exercise(id).sets.find((item) => item.id === setId)
    if (!set) throw new Error('Подход отсутствует в тренировке.')
    return set
  }
}

export function remainingRest(rest: RestState, now: number) {
  return rest.endsAt === null ? rest.remaining : Math.max(0, Math.ceil((rest.endsAt - now) / 1000))
}
