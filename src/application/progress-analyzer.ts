import { daysFrom, localDay, mondayOf } from '../domain/dates'
import type { BodyMeasurement, MuscleGroup, Workout } from '../domain/training'

export interface StrengthRecord {
  exercise: string
  weightKg: number
  date: string
}

export class ProgressAnalyzer {
  analyze(workouts: readonly Workout[], measurements: readonly BodyMeasurement[], now: Date) {
    const complete = workouts
      .flatMap((workout) => workout.finishedAt ? [{ workout, date: workout.finishedAt }] : [])
      .filter(({ date }) => Date.parse(date) <= now.valueOf())
      .sort((first, second) => Date.parse(first.date) - Date.parse(second.date))

    const monday = mondayOf(now)
    const week = Array.from({ length: 7 }, (_, index) => {
      const date = daysFrom(monday, index)
      const key = localDay(date)
      return {
        date,
        today: key === localDay(now),
        count: complete.filter((entry) => localDay(new Date(entry.date)) === key).length,
      }
    })
    const totalThisWeek = week.reduce((count, day) => count + day.count, 0)
    const muscles = new Map<MuscleGroup, number>()
    for (const { workout, date } of complete) {
      if (Date.parse(date) < monday.valueOf()) continue
      const trained = new Set(workout.completedExercises.map((exercise) => exercise.exercise.primary))
      for (const muscle of trained) muscles.set(muscle, (muscles.get(muscle) ?? 0) + 1)
    }

    const weights = measurements
      .flatMap((measurement) => measurement.weightKg === undefined
        ? [] : [{ date: measurement.measuredOn, weight: measurement.weightKg }])
      .filter(({ date }) => date <= localDay(now))
      .sort((first, second) => second.date.localeCompare(first.date))
    const [latest, previous] = weights

    return {
      week,
      totalThisWeek,
      latestWorkout: complete.at(-1)?.workout,
      latestRecord: this.findLatestRecord(complete),
      weightKg: latest?.weight,
      weightDifference: latest && previous ? latest.weight - previous.weight : undefined,
      muscles: [...muscles].sort((first, second) => second[1] - first[1]),
    }
  }

  private findLatestRecord(entries: readonly { workout: Workout; date: string }[]) {
    const best = new Map<string, number>()
    let latest: StrengthRecord | undefined

    for (const { workout, date } of entries) {
      for (const [id, peak] of workout.workingPeaks()) {
        if (peak.weightKg > (best.get(id) ?? 0)) {
          best.set(id, peak.weightKg)
          latest = { exercise: peak.name, weightKg: peak.weightKg, date }
        }
      }
    }
    return latest
  }
}

export type DashboardStats = ReturnType<ProgressAnalyzer['analyze']>
