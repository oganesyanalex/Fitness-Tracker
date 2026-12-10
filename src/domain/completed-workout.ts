import { isLocalDay, localDay } from './dates'
import { Workout } from './training'
import type { WorkoutExerciseRecord, WorkoutRecord } from './training'

export interface CompletedWorkoutChanges {
  name: string
  day: string
  duration: number
  note: string
  rating?: number
  exercises: WorkoutExerciseRecord[]
}

export function reviseCompletedWorkout(current: WorkoutRecord, changes: CompletedWorkoutChanges, now: Date) {
  if (!current.finishedAt) throw new Error('Выберите завершённую тренировку.')
  const name = changes.name.trim()
  if (!name || name.length > 180 || changes.note.length > 1000) throw new Error('Проверьте название и заметку.')
  if (changes.rating !== undefined && (!Number.isInteger(changes.rating) || changes.rating < 1 || changes.rating > 5)) {
    throw new Error('Выберите оценку от 1 до 5.')
  }
  if (!Number.isSafeInteger(changes.duration) || changes.duration < 0 || changes.duration > 31 * 86400) {
    throw new Error('Проверьте продолжительность тренировки.')
  }
  if (!isLocalDay(changes.day) || changes.day > localDay(now)) throw new Error('Укажите сегодняшнюю или прошедшую дату.')
  const [year, month, day] = changes.day.split('-').map(Number) as [number, number, number]
  const finished = new Date(current.finishedAt)
  if (localDay(finished) !== changes.day) finished.setFullYear(year, month - 1, day)
  if (finished > now) finished.setTime(now.getTime())
  const priorDuration = Math.floor((Date.parse(current.finishedAt) - Date.parse(current.startedAt)) / 1000)
  const start = finished.toISOString() === current.finishedAt && priorDuration === changes.duration
    ? current.startedAt : new Date(finished.getTime() - changes.duration * 1000).toISOString()
  const revised = new Workout({
    ...current, name, startedAt: start, finishedAt: finished.toISOString(),
    note: changes.note.trim() || undefined, rating: changes.rating, exercises: changes.exercises,
    revision: (current.revision ?? 0) + 1,
  })
  if (!revised.setCount) throw new Error('В записи должен остаться хотя бы один выполненный подход.')
  return revised.toRecord()
}
