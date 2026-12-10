import type { MeasurementRepository, ProfileRepository, WorkoutRepository } from '../application/repositories'
import { UserProfile } from '../domain/profile'
import { BodyMeasurement, Workout } from '../domain/training'
import type { TrackerDatabase } from './database'

export class DexieProfileRepository implements ProfileRepository {
  constructor(private readonly db: TrackerDatabase) {}

  async read() {
    const record = await this.db.profiles.get('local')
    return record ? UserProfile.restore(record) : UserProfile.create()
  }

  update(change: (current: UserProfile) => UserProfile) {
    return this.db.transaction('rw', this.db.profiles, async () => {
      const updated = change(await this.read())
      await this.db.profiles.put(updated.toRecord())
      return updated
    })
  }
}

export class DexieWorkoutRepository implements WorkoutRepository {
  constructor(private readonly db: TrackerDatabase) {}

  async listCompleted() {
    const records = await this.db.workouts.orderBy('finishedAt').toArray()
    return records.filter((record) => record.finishedAt !== null).map((record) => new Workout(record))
  }
}

export class DexieMeasurementRepository implements MeasurementRepository {
  constructor(private readonly db: TrackerDatabase) {}

  async list() {
    const records = await this.db.measurements.orderBy('measuredOn').toArray()
    return records.map((record) => new BodyMeasurement(record))
  }
}
