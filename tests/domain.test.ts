import { describe, expect, it } from 'vitest'
import { ProgressAnalyzer } from '../src/application/progress-analyzer'
import { UserProfile } from '../src/domain/profile'
import type { Questionnaire } from '../src/domain/profile'
import { BodyMeasurement, TrainingProgram, Workout, WorkoutSet } from '../src/domain/training'
import { parseSetNumber } from '../src/domain/workout-input'
import type { ExerciseRecord, WorkoutRecord } from '../src/domain/training'

const bench: ExerciseRecord = {
  id: 'bench',
  name: 'Жим лёжа',
  primary: 'chest',
  secondary: ['triceps'],
  equipment: 'barbell',
  technique: 'Выполните жим.',
  mistakes: ['Отрыв стоп'],
}

function workout(id: string, day: number, kg: number, finished = true): WorkoutRecord {
  return {
    id,
    name: 'Грудь',
    startedAt: new Date(2026, 10, day, 10).toISOString(),
    finishedAt: finished ? new Date(2026, 10, day, 11).toISOString() : null,
    exercises: [{
      id: 'exercise',
      exercise: bench,
      skipped: false,
      sets: [
        { id: 'working', weightKg: kg, reps: 5, completed: true, kind: 'working' },
        { id: 'warmup', weightKg: 20, reps: 5, completed: true, kind: 'warmup' },
        { id: 'pending', weightKg: 200, reps: 5, completed: false, kind: 'working' },
        { id: 'bodyweight', weightKg: null, reps: 8, completed: true, kind: 'working' },
      ],
    }],
  }
}

describe('UserProfile', () => {
  const answers: Questionnaire = {
    goal: 'strength', experience: 'intermediate', place: 'gym',
    weeklyTarget: 4, sessionMinutes: 60, limitations: '  Плечо  ',
  }

  it('keeps the default goal when skipped and permits answering later', () => {
    const skipped = UserProfile.create().skipQuestionnaire()
    expect(skipped.onboarding).toBe('skipped')
    expect(skipped.weeklyTarget).toBe(3)
    const completed = skipped.completeQuestionnaire(answers)
    expect(completed.weeklyTarget).toBe(4)
    expect(completed.questionnaire?.limitations).toBe('Плечо')
    expect(completed.skipQuestionnaire()).toBe(completed)
  })

  it('validates the name, avatar and answer values', () => {
    const profile = UserProfile.create()
    expect(() => profile.updateIdentity('а'.repeat(51), undefined)).toThrow()
    expect(() => profile.updateIdentity('Ира', new Blob(['text'], { type: 'text/plain' }))).toThrow()
    expect(() => profile.completeQuestionnaire({ ...answers, limitations: 'а'.repeat(501) })).toThrow()
  })
})

describe('Training domain', () => {
  it('counts completed sets and volume and keeps an independent exercise snapshot', () => {
    const record = workout('w1', 10, 60)
    const training = new Workout(record)
    const snapshot = training.toRecord()
    snapshot.exercises[0]!.exercise.name = 'Другое название'
    snapshot.exercises[0]!.sets[0]!.weightKg = 90
    expect(training.completedExercises[0]?.exercise.name).toBe('Жим лёжа')
    expect(training.setCount).toBe(3)
    expect(training.volumeKg).toBe(400)
    expect(training.durationMinutes).toBe(60)
  })

  it('rejects invalid sets and dates and excludes skipped exercises', () => {
    expect(() => new WorkoutSet({ id: 'a', weightKg: -1, reps: 5, completed: true, kind: 'working' })).toThrow()
    expect(() => new WorkoutSet({ id: 'a', weightKg: null, reps: 0, completed: true, kind: 'working' })).toThrow()
    expect(() => new BodyMeasurement({ id: 'm', measuredOn: '2026-02-30', weightKg: 80 })).toThrow()
    const record = workout('w1', 10, 60)
    record.exercises[0]!.skipped = true
    expect(new Workout(record).setCount).toBe(0)
  })

  it('copies the program days and prescriptions on serialization', () => {
    const program = new TrainingProgram({
      id: 'p1', name: 'Два дня', description: '', source: 'system',
      days: [{ id: 'd1', name: 'Первый день', exercises: [{ exerciseId: bench.id, sets: 3, minReps: 8, maxReps: 12 }] }],
    })
    const copy = program.toRecord()
    copy.days[0]!.exercises[0]!.sets = 8
    expect(program.dayCount).toBe(1)
    expect(program.toRecord().days[0]!.exercises[0]!.sets).toBe(3)
  })
})

describe('ProgressAnalyzer', () => {
  const now = new Date(2026, 10, 11, 12)

  it('summarizes an empty week without inventing achievements', () => {
    const stats = new ProgressAnalyzer().analyze([], [], now)
    expect(stats.week.map((day) => day.count)).toEqual([0, 0, 0, 0, 0, 0, 0])
    expect(stats.week[2]?.today).toBe(true)
    expect(stats.latestWorkout).toBeUndefined()
    expect(stats.latestRecord).toBeUndefined()
    expect(stats.weightKg).toBeUndefined()
  })

  it('separates the current week, latest session, actual records and weight changes', () => {
    const workouts = [
      new Workout(workout('w0', 8, 70)),
      new Workout(workout('w1', 9, 75)),
      new Workout(workout('w2', 10, 60)),
      new Workout(workout('draft', 11, 90, false)),
      new Workout(workout('future', 12, 100)),
    ]
    const measurements = [
      new BodyMeasurement({ id: 'm1', measuredOn: '2026-11-09', weightKg: 79.5 }),
      new BodyMeasurement({ id: 'm2', measuredOn: '2026-11-11', weightKg: 80 }),
      new BodyMeasurement({ id: 'm3', measuredOn: '2026-11-12', weightKg: 90 }),
    ]
    const stats = new ProgressAnalyzer().analyze(workouts, measurements, now)
    expect(stats.totalThisWeek).toBe(2)
    expect(stats.week.map((day) => day.count)).toEqual([1, 1, 0, 0, 0, 0, 0])
    expect(stats.latestWorkout?.id).toBe('w2')
    expect(stats.latestRecord).toMatchObject({ exercise: bench.name, weightKg: 75 })
    expect(stats.weightKg).toBe(80)
    expect(stats.weightDifference).toBe(0.5)
    expect(stats.muscles).toEqual([['chest', 2]])
  })
})

it('preserves precise local weight input and rejects invalid repetitions', () => {
  expect(parseSetNumber('52,25', true, 0)).toBe(52.25)
  expect(parseSetNumber('52.25', true, 0)).toBe(52.25)
  expect(parseSetNumber('', true, 0)).toBeNull()
  expect(parseSetNumber('0', false, 1)).toBeUndefined()
  expect(parseSetNumber('8,5', false, 0)).toBeUndefined()
  expect(parseSetNumber('1e6', true, 0)).toBeUndefined()
  expect(parseSetNumber('9007199254740992', false, 0)).toBeUndefined()
  expect(() => new WorkoutSet({ id: 'overflow', weightKg: 1e308, reps: 10, completed: true, kind: 'working' })).toThrow()
})
