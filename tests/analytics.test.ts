import 'fake-indexeddb/auto'
import Dexie from 'dexie'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { measurementSeries, TrainingAnalytics } from '../src/application/training-analytics'
import { WellnessService } from '../src/application/wellness-service'
import { WorkoutManager } from '../src/application/workout-manager'
import { builtInExercises } from '../src/data/exercises'
import { localDay, monthsBefore } from '../src/domain/dates'
import type { WorkoutRecord } from '../src/domain/training'
import { TrackerDatabase } from '../src/infrastructure/database'
import { DexieTrainingSessionRepository } from '../src/infrastructure/training-repositories'
import { DexieWellnessRepository } from '../src/infrastructure/wellness-repository'

const bench = builtInExercises.find((item) => item.id === 'bench-press')!
const pushup = builtInExercises.find((item) => item.id === 'pushup')!
const squat = builtInExercises.find((item) => item.id === 'back-squat')!
const now = new Date(2026, 10, 11, 12)

function entry(id: string, date: Date, exercise: typeof bench, weightKg: number | null, reps = 8): WorkoutRecord {
  return {
    id, name: 'Тренировка ' + id, startedAt: new Date(date.valueOf() - 1800000).toISOString(), finishedAt: date.toISOString(),
    exercises: [{ id: id + '-exercise', exercise, skipped: false, sets: [
      { id: id + '-working', weightKg, reps, completed: true, kind: 'working' },
      { id: id + '-warmup', weightKg: 30, reps: 2, completed: true, kind: 'warmup' },
      { id: id + '-pending', weightKg: 500, reps: 9, completed: false, kind: 'working' },
    ] }],
  }
}

describe('TrainingAnalytics', () => {
  it('places completed sessions on local calendar days and applies group filtering', () => {
    const training = entry('a', new Date(2026, 10, 11, 0, 3), bench, 45)
    const legs = entry('b', new Date(2026, 10, 11, 10), squat, 60)
    const future = entry('c', new Date(2026, 10, 12, 10), bench, 80)
    const draft = { ...entry('d', new Date(2026, 10, 11, 11), squat, 50), finishedAt: null }
    const month = new TrainingAnalytics([training, legs, future, draft], now)
    expect(month.month(now)).toMatchObject({ count: 2, days: 1, volume: 960, sets: 4 })
    const filtered = month.month(now, 'chest')
    expect(filtered.count).toBe(1)
    expect(filtered.dates.get('2026-11-11')).toEqual({ entries: [training], groups: ['chest'] })
    expect(month.month(new Date(2026, 9, 1)).dates.size).toBe(0)
  })

  it('calculates maxima, frequency, volume and records across a month boundary', () => {
    const older = entry('old', new Date(2026, 9, 10, 10), bench, 55)
    const lower = entry('low', new Date(2026, 9, 11, 10), bench, 52, 10)
    const peak = entry('peak', new Date(2026, 10, 1, 10), bench, 62)
    const body = entry('body', new Date(2026, 10, 2, 10), pushup, null, 12)
    const workout = new TrainingAnalytics([body, lower, peak, older], now)
    const stats = workout.progress(1, bench.id)
    expect(stats.weight).toEqual([{ date: '2026-10-11', value: 52 }, { date: '2026-11-01', value: 62 }])
    expect(stats.reps).toEqual([{ date: '2026-10-11', value: 10 }, { date: '2026-11-01', value: 8 }])
    expect(stats.exerciseVolume.map((point) => point.value)).toEqual([520, 496])
    expect(stats.counts.reduce((sum, point) => sum + point.value, 0)).toBe(3)
    expect(stats.volume.reduce((sum, point) => sum + point.value, 0)).toBe(1196)
    expect(stats.workload[0]).toEqual({ group: 'chest', sessions: 3, sets: 3 })
    expect(stats.records).toEqual([{ date: '2026-11-01', name: bench.name, weight: 62 }])
    expect(workout.progress(3, pushup.id).weight).toEqual([])
    expect(workout.progress(3, pushup.id).reps).toEqual([{ date: '2026-11-02', value: 12 }])
    expect(localDay(monthsBefore(new Date(2024, 2, 31), 1))).toBe('2024-02-29')
  })

  it('preserves sparse measurement data and excludes points outside the chosen period', () => {
    const records = [
      { id: '2', measuredOn: '2026-10-12', chestCm: 95 },
      { id: '1', measuredOn: '2026-10-01', weightKg: 78 },
      { id: '3', measuredOn: '2026-11-05', weightKg: 77.2, chestCm: 94 },
    ]
    expect(measurementSeries(records, 'weightKg', '2026-10-11', '2026-11-11')).toEqual([{ date: '2026-11-05', value: 77.2 }])
    expect(measurementSeries(records, 'chestCm').map((point) => point.value)).toEqual([95, 94])
  })
})

describe('Analytics storage', () => {
  let db: TrackerDatabase
  beforeEach(() => { db = new TrackerDatabase('analytics-' + crypto.randomUUID()) })
  afterEach(async () => { await db.delete() })

  it('updates a history snapshot, rejects stale edits and recomputes records after moving the session', async () => {
    const original = entry('a', new Date(2026, 10, 7, 10), bench, 50)
    const other = entry('b', new Date(2026, 10, 4, 10), bench, 55)
    await db.workouts.bulkAdd([original, other])
    const manager = new WorkoutManager(new DexieTrainingSessionRepository(db))
    const changes = { name: 'Исправлено', day: '2026-10-20', duration: 1500, note: 'Ровный подход', rating: 4, exercises: structuredClone(original.exercises) }
    changes.exercises[0]!.sets[0]!.weightKg = 60
    await manager.editCompleted(original, changes, now)
    await expect(manager.editCompleted(original, changes, now)).rejects.toThrow(/другой вкладке/)
    const history = await manager.history()
    const updated = history.find((item) => item.id === original.id)!
    expect(updated).toMatchObject({ revision: 1, name: 'Исправлено', note: 'Ровный подход', rating: 4 })
    expect(new TrainingAnalytics(history, now).month(now).count).toBe(1)
    expect(manager.summarize(other, history).records).toEqual([])
    expect(updated.exercises[0]?.exercise).toEqual(bench)
    expect(Date.parse(updated.finishedAt!) - Date.parse(updated.startedAt)).toBe(1500000)
  })

  it('deletes only the selected completed workout and refreshes analytics', async () => {
    const removed = entry('removed', new Date(2026, 10, 4, 10), bench, 60)
    const kept = entry('kept', new Date(2026, 10, 7, 10), bench, 50)
    const unfinished = { ...entry('unfinished', now, bench, 70), finishedAt: null }
    await db.workouts.bulkAdd([removed, kept, unfinished])
    const manager = new WorkoutManager(new DexieTrainingSessionRepository(db))
    const draft = await manager.startFree('Текущая', now)
    let observed: WorkoutRecord[] = []
    const stop = manager.observeHistory((history) => { observed = history })

    try {
      await expect.poll(() => observed.map((record) => record.id)).toEqual([kept.id, removed.id])
      await manager.deleteCompleted(removed.id)
      await manager.deleteCompleted(removed.id)
      await expect.poll(() => observed.map((record) => record.id)).toEqual([kept.id])
      const analytics = new TrainingAnalytics(observed, now)
      expect(analytics.month(now).count).toBe(1)
      expect(analytics.progress(1).records).toEqual([{ date: '2026-11-07', name: bench.name, weight: 50 }])
      expect((await db.drafts.get('active'))?.workout.id).toBe(draft.workout.id)
      await expect(manager.deleteCompleted(unfinished.id)).rejects.toThrow(/завершённую/)
      expect(await db.workouts.get(unfinished.id)).toEqual(unfinished)
    } finally {
      stop()
    }
  })

  it('stores a dated measurement and Blob, survives reopening, and rejects a duplicate day', async () => {
    const wellness = new WellnessService(new DexieWellnessRepository(db))
    await wellness.saveMeasurement({ measuredOn: '2026-11-10', weightKg: 77.5 }, 'first', now)
    await expect(wellness.saveMeasurement({ measuredOn: '2026-11-10', waistCm: 80 }, 'second', now)).rejects.toThrow(/уже есть/)
    await wellness.saveMeasurement({ measuredOn: '2026-11-10', waistCm: 80 }, 'first', now)
    await wellness.addPhoto('2026-11-11', new Blob(['test image'], { type: 'image/png' }), now)
    db.close()
    db = new TrackerDatabase(db.name)
    expect(await db.measurements.toArray()).toEqual([{ id: 'first', measuredOn: '2026-11-10', waistCm: 80 }])
    const [photo] = await db.photos.toArray()
    expect(photo?.capturedOn).toBe('2026-11-11')
    expect(photo?.image.type).toBe('image/png')
    expect(await photo?.image.text()).toBe('test image')
  })

  it('reports exhausted photo storage and keeps the existing journal intact', async () => {
    class FullStorage extends DexieWellnessRepository {
      override addPhoto(): Promise<void> { return Promise.reject(new DOMException('Full', 'QuotaExceededError')) }
    }
    const wellness = new WellnessService(new FullStorage(db))
    await wellness.saveMeasurement({ measuredOn: '2026-11-10', weightKg: 75 }, 'existing', now)
    await expect(wellness.addPhoto('2026-11-10', new Blob(['data'], { type: 'image/png' }), now)).rejects.toThrow(/не хватает места/)
    expect(await db.photos.count()).toBe(0)
    expect(await db.measurements.count()).toBe(1)
  })

  it('upgrades version two with an active draft and settings intact', async () => {
    const name = db.name
    const oldDb = new Dexie(name)
    oldDb.version(1).stores({
      profiles: 'id', workouts: 'id, startedAt, finishedAt', measurements: 'id, measuredOn', programs: 'id, source', exercises: 'id, primary, equipment',
    })
    oldDb.version(2).stores({ drafts: 'slot', training: 'id' })
    await oldDb.table('drafts').put({ slot: 'active', workout: { ...entry('draft', now, bench, 20), finishedAt: null }, rest: { endsAt: null, remaining: 30 } })
    await oldDb.table('training').put({ id: 'local', favorites: [bench.id], restSeconds: 45, autoRest: false })
    oldDb.close()
    expect((await db.drafts.get('active'))?.rest.remaining).toBe(30)
    expect((await db.training.get('local'))?.favorites).toEqual([bench.id])
    expect(await db.photos.count()).toBe(0)
  })
})
