import type { UserProfile } from '../domain/profile'
import type { BodyMeasurement, Workout } from '../domain/training'

export interface ProfileRepository {
  read(): Promise<UserProfile>
  update(change: (current: UserProfile) => UserProfile): Promise<UserProfile>
}

export interface WorkoutRepository {
  listCompleted(): Promise<Workout[]>
}

export interface MeasurementRepository {
  list(): Promise<BodyMeasurement[]>
}
