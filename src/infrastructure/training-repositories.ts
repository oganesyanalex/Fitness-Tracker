import { liveQuery } from 'dexie'
import type { TrainingLibraryRepository, TrainingSessionRepository } from '../application/training-repositories'
import { defaultTrainingSettings } from '../domain/training-session'
import type { DraftRecord, TrainingSettings } from '../domain/training-session'
import type { ExerciseRecord, ProgramRecord, WorkoutRecord } from '../domain/training'
import type { TrackerDatabase } from './database'

export class DexieTrainingLibraryRepository implements TrainingLibraryRepository {
  constructor(private readonly db: TrackerDatabase) {}

  listExercises() { return this.db.exercises.toArray() }
  async addExercise(exercise: ExerciseRecord) { await this.db.exercises.add(exercise) }
  listPrograms() { return this.db.programs.toArray() }
  async putProgram(program: ProgramRecord, expectedRevision?: number) {
    if (expectedRevision === undefined) {
      await this.db.programs.add(program)
      return
    }
    await this.db.transaction('rw', this.db.programs, async () => {
      const current = await this.db.programs.get(program.id)
      if (!current) throw new Error('Программа удалена. Создайте копию, если хотите сохранить новый план.')
      if ((current.revision ?? 0) !== expectedRevision) throw new Error('Программа изменилась в другой вкладке. Откройте редактор заново.')
      await this.db.programs.put(program)
    })
  }
  async settings() { return await this.db.training.get('local') ?? { ...defaultTrainingSettings, favorites: [] } }

  updateSettings(change: (current: TrainingSettings) => TrainingSettings) {
    return this.db.transaction('rw', this.db.training, async () => {
      const next = change(await this.settings())
      await this.db.training.put(next)
      return next
    })
  }

  activateProgram(id: string, builtIn: boolean) {
    return this.db.transaction('rw', this.db.programs, this.db.training, async () => {
      if (!builtIn && !await this.db.programs.get(id)) throw new Error('Программа не найдена.')
      const settings = await this.settings()
      await this.db.training.put({ ...settings, activeProgramId: id })
    })
  }

  removeProgram(id: string) {
    return this.db.transaction('rw', this.db.programs, this.db.training, async () => {
      await this.db.programs.delete(id)
      const settings = await this.settings()
      if (settings.activeProgramId === id) await this.db.training.put({ ...settings, activeProgramId: undefined })
    })
  }
}

export class DexieTrainingSessionRepository implements TrainingSessionRepository {
  constructor(private readonly db: TrackerDatabase) {}

  watchDraft(next: (draft: DraftRecord | undefined) => void, error: () => void) {
    const subscription = liveQuery(() => this.db.drafts.get('active')).subscribe({ next, error })
    return () => subscription.unsubscribe()
  }

  observeHistory(next: (entries: WorkoutRecord[]) => void, error: () => void = () => undefined) {
    const subscription = liveQuery(() => this.history()).subscribe({ next, error })
    return () => subscription.unsubscribe()
  }

  start(draft: DraftRecord) {
    return this.db.transaction('rw', this.db.drafts, async () => {
      const existing = await this.db.drafts.get('active')
      if (existing) throw new Error('Сначала завершите или отмените текущую тренировку.')
      await this.db.drafts.add(draft)
      return draft
    })
  }

  update(id: string, change: (current: DraftRecord) => DraftRecord) {
    return this.db.transaction('rw', this.db.drafts, async () => {
      await this.db.drafts.put(change(await this.getDraft(id)))
    })
  }

  discard(id: string) {
    return this.db.transaction('rw', this.db.drafts, async () => {
      await this.getDraft(id)
      await this.db.drafts.delete('active')
    })
  }

  finish(id: string, complete: (current: DraftRecord) => WorkoutRecord) {
    return this.db.transaction('rw', this.db.drafts, this.db.workouts, async () => {
      const workout = complete(await this.getDraft(id))
      await this.db.workouts.add(workout)
      await this.db.drafts.delete('active')
      return workout
    })
  }

  updateCompleted(id: string, change: (current: WorkoutRecord) => WorkoutRecord) {
    return this.db.transaction('rw', this.db.workouts, async () => {
      const record = await this.db.workouts.get(id)
      if (!record?.finishedAt) throw new Error('Запись тренировки не найдена.')
      await this.db.workouts.put(change(record))
    })
  }

  deleteCompleted(id: string) {
    return this.db.transaction('rw', this.db.workouts, async () => {
      const record = await this.db.workouts.get(id)
      if (!record) return
      if (!record.finishedAt) throw new Error('Удалить можно только завершённую тренировку.')
      await this.db.workouts.delete(id)
    })
  }

  async history() {
    return (await this.db.workouts.orderBy('finishedAt').reverse().toArray()).filter((record) => record.finishedAt !== null)
  }

  private async getDraft(id: string) {
    const draft = await this.db.drafts.get('active')
    if (!draft || draft.workout.id !== id) throw new Error('Эта тренировка уже закрыта. Откройте текущую тренировку.')
    return draft
  }
}
