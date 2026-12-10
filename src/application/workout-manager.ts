import { reviseCompletedWorkout } from '../domain/completed-workout'
import type { CompletedWorkoutChanges } from '../domain/completed-workout'
import { earlierThan } from './training-analytics'
import { Workout } from '../domain/training'
import type { ExerciseRecord, ProgramRecord, SetRecord, WorkoutRecord } from '../domain/training'
import { blankSet, draftExercise, TrainingSession } from '../domain/training-session'
import type { TrainingSessionRepository } from './training-repositories'

export class WorkoutManager {
  constructor(private readonly sessions: TrainingSessionRepository) {}

  watchDraft(...args: Parameters<TrainingSessionRepository['watchDraft']>) { return this.sessions.watchDraft(...args) }
  observeHistory(...args: Parameters<TrainingSessionRepository["observeHistory"]>) { return this.sessions.observeHistory(...args) }
  history() { return this.sessions.history() }
  discard(id: string) { return this.sessions.discard(id) }

  startFree(name: string, now = new Date(), exercises: ExerciseRecord[] = []) {
    const title = name.trim() || 'Свободная тренировка'
    if (title.length > 80) throw new Error('Название должно содержать до 80 символов.')
    return this.sessions.start(TrainingSession.start(title, exercises.map((exercise) => draftExercise(exercise)), now).toRecord())
  }

  async startProgram(program: ProgramRecord, dayId: string, exercises: readonly ExerciseRecord[], now = new Date()) {
    const day = program.days.find((item) => item.id === dayId)
    if (!day) throw new Error('Тренировочный день не найден.')
    const previous = this.previousSets(await this.history())
    const training = day.exercises.map((item) => {
      const exercise = exercises.find((entry) => entry.id === item.exerciseId)
      if (!exercise) throw new Error('Упражнение из программы не найдено.')
      const last = previous.get(exercise.id)
      const reps = last ? Math.max(item.minReps, Math.min(item.maxReps, last.reps)) : item.minReps
      return draftExercise(exercise, Array.from({ length: item.sets }, () => blankSet({
        weightKg: item.targetKg ?? last?.weightKg ?? null, reps,
      })), item.restSeconds)
    })
    return this.sessions.start(TrainingSession.start(program.name + ' · ' + day.name, training, now, program.id).toRecord())
  }

  repeat(record: WorkoutRecord, now = new Date()) {
    const exercises = record.exercises.filter((item) => !item.skipped).map((item) => draftExercise(
      item.exercise, (item.sets.length ? item.sets : [blankSet()]).map((set) => blankSet({
        weightKg: set.weightKg, reps: set.reps, kind: set.kind,
      })), item.restSeconds,
    ))
    return this.sessions.start(TrainingSession.start(record.name, exercises, now, record.programId).toRecord())
  }

  change(id: string, action: (session: TrainingSession) => void) {
    return this.sessions.update(id, (record) => {
      const session = new TrainingSession(record)
      action(session)
      return session.toRecord()
    })
  }

  finish(id: string, note: string, rating?: number, now = new Date()) {
    return this.sessions.finish(id, (draft) => new TrainingSession(draft).finish(note, rating, now).toRecord())
  }

  editCompleted(original: WorkoutRecord, changes: CompletedWorkoutChanges, now = new Date()) {
    return this.sessions.updateCompleted(original.id, (current) => {
      if ((original.revision ?? 0) !== (current.revision ?? 0)) {
        throw new Error('Запись изменилась в другой вкладке. Откройте редактирование заново.')
      }
      return reviseCompletedWorkout(current, changes, now)
    })
  }

  deleteCompleted(id: string) { return this.sessions.deleteCompleted(id) }

  previousSets(history: readonly WorkoutRecord[]) {
    const results = new Map<string, SetRecord>()
    for (const workout of history) {
      for (const item of workout.exercises) {
        const last = item.sets.findLast((set) => set.completed && set.kind === 'working')
          ?? item.sets.findLast((set) => set.completed)
        if (!item.skipped && last && !results.has(item.exercise.id)) results.set(item.exercise.id, last)
      }
    }
    return results
  }

  summarize(record: WorkoutRecord, history: readonly WorkoutRecord[]) {
    const workout = new Workout(record)
    const earlier = history.filter((item) => item.finishedAt && earlierThan(item, record))
    const peaks = workout.workingPeaks()
    const previous = this.heaviestSets(earlier)
    const records = [...peaks].filter(([id, peak]) => peak.weightKg > (previous.get(id)?.weightKg ?? 0)).map(([, peak]) => peak)
    const muscleSets = new Map<ExerciseRecord['primary'], number>()
    for (const item of workout.completedExercises) {
      muscleSets.set(item.exercise.primary, (muscleSets.get(item.exercise.primary) ?? 0) + item.completedSets.length)
    }
    return { workout, records, muscleSets: [...muscleSets] }
  }

  private heaviestSets(history: readonly WorkoutRecord[]) {
    const peaks = new Map<string, { name: string; weightKg: number }>()
    for (const record of history) {
      for (const [id, peak] of new Workout(record).workingPeaks()) {
        if (peak.weightKg > (peaks.get(id)?.weightKg ?? 0)) peaks.set(id, peak)
      }
    }
    return peaks
  }
}
