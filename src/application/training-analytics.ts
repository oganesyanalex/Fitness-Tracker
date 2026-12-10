import { daysFrom, localDay, localDate, mondayOf, monthsBefore } from '../domain/dates'
import { muscleGroups, Workout } from '../domain/training'
import type { MeasurementRecord, MuscleGroup, WorkoutRecord } from '../domain/training'
import type { Metric } from '../domain/wellness'

export const periods = [1, 3, 12] as const
export type Period = typeof periods[number]

export interface ChartPoint {
  date: string
  value: number
}

export interface MuscleLoad {
  group: MuscleGroup
  sessions: number
  sets: number
}

function compareCompleted(first: WorkoutRecord, second: WorkoutRecord) {
  return (first.finishedAt ?? '').localeCompare(second.finishedAt ?? '') || first.id.localeCompare(second.id)
}

export function earlierThan(first: WorkoutRecord, second: WorkoutRecord) {
  return compareCompleted(first, second) < 0
}

export class TrainingAnalytics {
  private readonly completed: { record: WorkoutRecord; workout: Workout; date: string }[]

  constructor(history: readonly WorkoutRecord[], private readonly now = new Date()) {
    this.completed = history.filter((record) => record.finishedAt && Date.parse(record.finishedAt) <= now.valueOf())
      .sort(compareCompleted).map((record) => ({
        record, workout: new Workout(record), date: localDay(new Date(record.finishedAt!)),
      }))
  }

  month(month: Date, group?: MuscleGroup) {
    const key = localDay(month).slice(0, 7)
    const entries = this.completed.filter(({ date, workout }) => date.startsWith(key)
      && (!group || workout.completedExercises.some((item) => item.exercise.primary === group)))
    const dates = new Map<string, { entries: WorkoutRecord[]; groups: MuscleGroup[] }>()
    for (const { record, workout, date } of entries) {
      const previous = dates.get(date) ?? { entries: [], groups: [] }
      previous.entries.push(record)
      previous.groups = [...new Set([...previous.groups, ...workout.completedExercises.map((item) => item.exercise.primary)])]
      dates.set(date, previous)
    }
    return {
      dates,
      count: entries.length,
      days: dates.size,
      sets: entries.reduce((total, entry) => total + entry.workout.setCount, 0),
      volume: entries.reduce((total, entry) => total + entry.workout.volumeKg, 0),
    }
  }

  exercises() {
    const found = new Map<string, string>()
    for (const { workout } of this.completed) {
      for (const { exercise, completedSets } of workout.completedExercises) {
        if (completedSets.some((set) => set.working)) found.set(exercise.id, exercise.name)
      }
    }
    return [...found].map(([id, name]) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name, 'ru'))
  }

  progress(period: Period, exerciseId?: string) {
    const start = monthsBefore(this.now, period)
    const from = localDay(start)
    const active = this.completed.filter(({ date }) => date >= from)
    const groups = new Map(muscleGroups.map((group): [MuscleGroup, MuscleLoad] => [group, { group, sets: 0, sessions: 0 }]))
    const exerciseDays = new Map<string, { weight?: number; reps: number; volume: number }>()
    const counts = new Map<string, { count: number; volume: number }>()
    const byMonth = period === 12
    const bucketDate = (date: Date) => byMonth ? new Date(date.getFullYear(), date.getMonth(), 1) : mondayOf(date)
    const advance = (date: Date) => byMonth ? new Date(date.getFullYear(), date.getMonth() + 1, 1) : daysFrom(date, 7)

    for (let cursor = bucketDate(start); cursor <= this.now; cursor = advance(cursor)) {
      counts.set(localDay(cursor), { count: 0, volume: 0 })
    }
    for (const { date, workout } of active) {
      const bucket = counts.get(localDay(bucketDate(localDate(date))))
      if (bucket) {
        bucket.count++
        bucket.volume += workout.volumeKg
      }
      const trained = new Set<MuscleGroup>()
      for (const { exercise, completedSets } of workout.completedExercises) {
        const working = completedSets.filter((set) => set.working)
        if (working.length === 0) continue
        const load = groups.get(exercise.primary)!
        load.sets += working.length
        trained.add(exercise.primary)
        if (exercise.id !== exerciseId) continue
        const day = exerciseDays.get(date) ?? { reps: 0, volume: 0 }
        for (const set of working) {
          const values = set.toRecord()
          if (values.weightKg !== null) day.weight = Math.max(day.weight ?? 0, values.weightKg)
          day.reps = Math.max(day.reps, values.reps)
          day.volume += set.volumeKg
        }
        exerciseDays.set(date, day)
      }
      for (const group of trained) groups.get(group)!.sessions++
    }
    const best = new Map<string, number>()
    const records = new Map<string, { name: string; weight: number; date: string }>()
    for (const { workout, date } of this.completed) {
      for (const [id, peak] of workout.workingPeaks()) {
        if (peak.weightKg <= (best.get(id) ?? 0)) continue
        best.set(id, peak.weightKg)
        if (date >= from) records.set(id, { name: peak.name, weight: peak.weightKg, date })
      }
    }
    return {
      from,
      until: localDay(this.now),
      count: active.length,
      workload: [...groups.values()].sort((a, b) => b.sets - a.sets),
      counts: active.length ? [...counts].map(([date, bucket]) => ({ date, value: bucket.count })) : [],
      volume: active.length ? [...counts].map(([date, bucket]) => ({ date, value: bucket.volume })) : [],
      weight: [...exerciseDays].flatMap(([date, entry]) => entry.weight === undefined ? [] : [{ date, value: entry.weight }]),
      reps: [...exerciseDays].map(([date, entry]) => ({ date, value: entry.reps })),
      exerciseVolume: [...exerciseDays].map(([date, entry]) => ({ date, value: entry.volume })),
      records: [...records.values()].sort((a, b) => b.date.localeCompare(a.date) || b.weight - a.weight),
    }
  }
}

export function measurementSeries(records: readonly MeasurementRecord[], metric: Metric, from?: string, until?: string): ChartPoint[] {
  return records.flatMap((item) => {
    const value = item[metric]
    return value === undefined || (from && item.measuredOn < from) || (until && item.measuredOn > until)
      ? [] : [{ date: item.measuredOn, value }]
  }).sort((a, b) => a.date.localeCompare(b.date))
}
