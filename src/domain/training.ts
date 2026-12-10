import { isLocalDay } from './dates'

export const muscleGroups = ['chest', 'back', 'legs', 'shoulders', 'biceps', 'triceps', 'forearms', 'abs'] as const
export type MuscleGroup = typeof muscleGroups[number]

export interface ExerciseRecord {
  id: string
  name: string
  primary: MuscleGroup
  secondary: MuscleGroup[]
  equipment: string
  technique: string
  mistakes: string[]
  illustration?: string
  illustrationBlob?: Blob
}

export class Exercise {
  constructor(private readonly record: ExerciseRecord) {
    this.record = { ...record, secondary: [...record.secondary], mistakes: [...record.mistakes] }
  }

  get id() { return this.record.id }
  get name() { return this.record.name }
  get primary() { return this.record.primary }

  toRecord(): ExerciseRecord {
    return { ...this.record, secondary: [...this.record.secondary], mistakes: [...this.record.mistakes] }
  }
}

export interface SetRecord {
  id: string
  weightKg: number | null
  reps: number
  completed: boolean
  kind: 'warmup' | 'working'
}

export class WorkoutSet {
  constructor(private readonly record: SetRecord) {
    const { weightKg, reps, completed } = record
    if (weightKg !== null && (!Number.isFinite(weightKg) || weightKg < 0)) {
      throw new Error('Введите неотрицательный вес.')
    }
    if (!Number.isSafeInteger(reps) || reps < 0 || (completed && reps === 0)) {
      throw new Error('Укажите целое количество повторений для выполненного подхода.')
    }
    if (weightKg !== null && !Number.isFinite(weightKg * reps)) {
      throw new Error('Уменьшите вес или количество повторений.')
    }
    this.record = { ...record }
  }

  get completed() { return this.record.completed }
  get working() { return this.record.kind === 'working' }
  get weightKg() { return this.record.weightKg }
  get volumeKg() { return this.completed ? (this.weightKg ?? 0) * this.record.reps : 0 }

  toRecord(): SetRecord { return { ...this.record } }
}

export interface WorkoutExerciseRecord {
  id: string
  exercise: ExerciseRecord
  skipped: boolean
  sets: SetRecord[]
  plannedSets?: number
  restSeconds?: number
}

export class WorkoutExercise {
  readonly exercise: Exercise
  readonly sets: readonly WorkoutSet[]

  constructor(private readonly record: WorkoutExerciseRecord) {
    this.record = { ...record }
    this.exercise = new Exercise(record.exercise)
    this.sets = Object.freeze(record.sets.map((set) => new WorkoutSet(set)))
  }

  get completedSets() {
    return this.record.skipped ? [] : this.sets.filter((set) => set.completed)
  }

  get volumeKg() {
    return this.completedSets.reduce((total, set) => total + set.volumeKg, 0)
  }

  toRecord(): WorkoutExerciseRecord {
    return { ...this.record, exercise: this.exercise.toRecord(), sets: this.sets.map((set) => set.toRecord()) }
  }
}

export interface WorkoutRecord {
  id: string
  name: string
  programId?: string
  startedAt: string
  finishedAt: string | null
  exercises: WorkoutExerciseRecord[]
  note?: string
  rating?: number
  revision?: number
}

export class Workout {
  readonly exercises: readonly WorkoutExercise[]

  constructor(private readonly record: WorkoutRecord) {
    const start = Date.parse(record.startedAt)
    const end = record.finishedAt === null ? start : Date.parse(record.finishedAt)
    if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) {
      throw new Error('Проверьте время начала и окончания тренировки.')
    }
    this.record = { ...record }
    this.exercises = Object.freeze(record.exercises.map((exercise) => new WorkoutExercise(exercise)))
  }

  get id() { return this.record.id }
  get name() { return this.record.name }
  get finishedAt() { return this.record.finishedAt }
  get durationMinutes() {
    if (!this.finishedAt) return null
    return Math.round((Date.parse(this.finishedAt) - Date.parse(this.record.startedAt)) / 60000)
  }
  get completedExercises() { return this.exercises.filter((exercise) => exercise.completedSets.length > 0) }
  get setCount() { return this.completedExercises.reduce((count, exercise) => count + exercise.completedSets.length, 0) }
  get volumeKg() { return this.completedExercises.reduce((total, exercise) => total + exercise.volumeKg, 0) }

  workingPeaks() {
    const peaks = new Map<string, { name: string; weightKg: number }>()
    for (const { exercise, completedSets } of this.completedExercises) {
      for (const set of completedSets) {
        const weightKg = set.weightKg ?? 0
        if (set.working && weightKg > (peaks.get(exercise.id)?.weightKg ?? 0)) {
          peaks.set(exercise.id, { name: exercise.name, weightKg })
        }
      }
    }
    return peaks
  }

  toRecord(): WorkoutRecord {
    return { ...this.record, exercises: this.exercises.map((exercise) => exercise.toRecord()) }
  }
}

export interface ProgramDay {
  id: string
  name: string
  exercises: {
    exerciseId: string
    sets: number
    minReps: number
    maxReps: number
    targetKg?: number
    restSeconds?: number
  }[]
}

export interface ProgramRecord {
  id: string
  name: string
  description: string
  source: 'system' | 'custom'
  revision?: number
  days: ProgramDay[]
}

export class TrainingProgram {
  constructor(private readonly record: ProgramRecord) {
    this.record = this.toRecord()
  }

  get dayCount() { return this.record.days.length }

  toRecord(): ProgramRecord {
    return {
      ...this.record,
      days: this.record.days.map((day) => ({ ...day, exercises: day.exercises.map((exercise) => ({ ...exercise })) })),
    }
  }
}

export interface MeasurementRecord {
  id: string
  measuredOn: string
  weightKg?: number
  waistCm?: number
  chestCm?: number
  armCm?: number
  hipCm?: number
  heightCm?: number
}

export class BodyMeasurement {
  constructor(private readonly record: MeasurementRecord) {
    const { id, measuredOn, ...values } = record
    const metrics = Object.values(values)
    if (
      !id || !isLocalDay(measuredOn)
      || !metrics.some((value) => value !== undefined)
      || metrics.some((value) => value !== undefined && (!Number.isFinite(value) || value <= 0))
    ) throw new Error('Укажите дату и хотя бы один положительный показатель.')
    this.record = { ...record }
  }

  get measuredOn() { return this.record.measuredOn }
  get weightKg() { return this.record.weightKg }

  toRecord(): MeasurementRecord { return { ...this.record } }
}
