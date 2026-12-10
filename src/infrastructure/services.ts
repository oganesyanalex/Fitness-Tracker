import { WellnessService } from '../application/wellness-service'
import { DexieWellnessRepository } from './wellness-repository'
import { TrainingLibrary } from '../application/training-library'
import { WorkoutManager } from '../application/workout-manager'
import { DexieTrainingLibraryRepository, DexieTrainingSessionRepository } from './training-repositories'
import { DashboardService } from '../application/dashboard-service'
import { ProfileService } from '../application/profile-service'
import { TrackerDatabase } from './database'
import { DexieMeasurementRepository, DexieProfileRepository, DexieWorkoutRepository } from './repositories'

const database = new TrackerDatabase()

export const profileService = new ProfileService(new DexieProfileRepository(database))
export const dashboardService = new DashboardService(
  new DexieWorkoutRepository(database),
  new DexieMeasurementRepository(database),
)

export const trainingLibrary = new TrainingLibrary(new DexieTrainingLibraryRepository(database))
export const workoutManager = new WorkoutManager(new DexieTrainingSessionRepository(database))

export const wellnessService = new WellnessService(new DexieWellnessRepository(database))
