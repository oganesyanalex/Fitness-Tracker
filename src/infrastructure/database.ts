import Dexie from 'dexie'
import type { EntityTable } from 'dexie'
import type { PhotoRecord } from '../domain/wellness'
import type { DraftRecord, TrainingSettings } from '../domain/training-session'
import type { ProfileRecord } from '../domain/profile'
import type { ExerciseRecord, MeasurementRecord, ProgramRecord, WorkoutRecord } from '../domain/training'

export class TrackerDatabase extends Dexie {
  profiles!: EntityTable<ProfileRecord, 'id'>
  workouts!: EntityTable<WorkoutRecord, 'id'>
  measurements!: EntityTable<MeasurementRecord, 'id'>
  programs!: EntityTable<ProgramRecord, 'id'>
  exercises!: EntityTable<ExerciseRecord, 'id'>

  drafts!: EntityTable<DraftRecord, 'slot'>
  photos!: EntityTable<PhotoRecord, 'id'>
  training!: EntityTable<TrainingSettings, 'id'>

  constructor(name = 'fitness-tracker') {
    super(name)
    this.version(1).stores({
      profiles: 'id',
      workouts: 'id, startedAt, finishedAt',
      measurements: 'id, measuredOn',
      programs: 'id, source',
      exercises: 'id, primary, equipment',
    })
    this.version(2).stores({ drafts: 'slot', training: 'id' })
    this.version(3).stores({ photos: 'id, capturedOn' })
  }
}
