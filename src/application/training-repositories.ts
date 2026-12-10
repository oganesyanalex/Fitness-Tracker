import type { DraftRecord, TrainingSettings } from '../domain/training-session'
import type { ExerciseRecord, ProgramRecord, WorkoutRecord } from '../domain/training'

export interface TrainingLibraryRepository {
  listExercises(): Promise<ExerciseRecord[]>
  addExercise(exercise: ExerciseRecord): Promise<void>
  listPrograms(): Promise<ProgramRecord[]>
  putProgram(program: ProgramRecord, expectedRevision?: number): Promise<void>
  removeProgram(id: string): Promise<void>
  activateProgram(id: string, builtIn: boolean): Promise<void>
  settings(): Promise<TrainingSettings>
  updateSettings(change: (current: TrainingSettings) => TrainingSettings): Promise<TrainingSettings>
}

export interface TrainingSessionRepository {
  watchDraft(next: (draft: DraftRecord | undefined) => void, error: () => void): () => void
  start(draft: DraftRecord): Promise<DraftRecord>
  update(id: string, change: (current: DraftRecord) => DraftRecord): Promise<void>
  discard(id: string): Promise<void>
  finish(id: string, complete: (current: DraftRecord) => WorkoutRecord): Promise<WorkoutRecord>
  updateCompleted(id: string, change: (current: WorkoutRecord) => WorkoutRecord): Promise<void>
  deleteCompleted(id: string): Promise<void>
  history(): Promise<WorkoutRecord[]>
  observeHistory(next: (entries: WorkoutRecord[]) => void, error?: () => void): () => void
}
