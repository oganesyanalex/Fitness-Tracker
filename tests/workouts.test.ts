import 'fake-indexeddb/auto'
import Dexie from 'dexie'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { builtInExercises } from '../src/data/exercises'
import { exercisePoses } from '../src/data/exercise-poses'
import { builtInPrograms } from '../src/data/programs'
import { ProgramSelector, TrainingLibrary } from '../src/application/training-library'
import { WorkoutManager } from '../src/application/workout-manager'
import type { Questionnaire } from '../src/domain/profile'
import { TrackerDatabase } from '../src/infrastructure/database'
import { DexieTrainingLibraryRepository, DexieTrainingSessionRepository } from '../src/infrastructure/training-repositories'

const exercise = builtInExercises.find((item) => item.id === 'bench-press')!
const bodyweight = builtInExercises.find((item) => item.id === 'pushup')!
const firstStart = new Date('2026-11-11T09:00:00.000Z')
const firstFinish = new Date('2026-11-11T09:30:00.000Z')
let db: TrackerDatabase

beforeEach(() => { db = new TrackerDatabase('stage-two-' + crypto.randomUUID()) })
afterEach(async () => { await db.delete() })

function manager() { return new WorkoutManager(new DexieTrainingSessionRepository(db)) }
function library() { return new TrainingLibrary(new DexieTrainingLibraryRepository(db)) }

describe('WorkoutManager', () => {
  it('serializes concurrent starts and keeps a single draft', async () => {
    const sessions = manager()
    const outcomes = await Promise.allSettled([sessions.startFree('A', firstStart), sessions.startFree('B', firstStart)])
    expect(outcomes.filter((result) => result.status === 'fulfilled')).toHaveLength(1)
    expect(await db.drafts.count()).toBe(1)
    expect(await sessions.history()).toEqual([])
  })

  it('restores edited sets and timer, finishes atomically, and repeats independent snapshots', async () => {
    const sessions = manager()
    const draft = await sessions.startFree('Жим', firstStart, [exercise])
    const item = draft.workout.exercises[0]!
    const set = item.sets[0]!
    const settings = await library().saveRest(60, true)
    await Promise.all([
      sessions.change(draft.workout.id, (session) => session.editSet(item.id, set.id, { reps: 8 })),
      sessions.change(draft.workout.id, (session) => session.editSet(item.id, set.id, { weightKg: 50 })),
    ])
    await sessions.change(draft.workout.id, (session) => session.toggleSet(item.id, set.id, settings, firstStart.valueOf()))
    db.close()
    db = new TrackerDatabase(db.name)
    const restored = await db.drafts.get('active')
    expect(restored?.workout.exercises[0]?.sets[0]).toMatchObject({ reps: 8, weightKg: 50, completed: true })
    expect(restored?.rest.endsAt).toBe(firstStart.valueOf() + 60_000)
    const reconnected = manager()
    await reconnected.change(draft.workout.id, (session) => session.pauseRest(firstStart.valueOf() + 15_000))
    expect((await db.drafts.get('active'))?.rest).toEqual({ endsAt: null, remaining: 45 })
    const result = await reconnected.finish(draft.workout.id, 'Контроль', 4, firstFinish)
    expect(await db.drafts.get('active')).toBeUndefined()
    expect(await reconnected.history()).toEqual([result])
    expect(result).toMatchObject({ note: 'Контроль', rating: 4 })
    const summary = reconnected.summarize(result, [result])
    expect(summary.workout.volumeKg).toBe(400)
    expect(summary.records).toEqual([{ name: exercise.name, weightKg: 50 }])
    expect(summary.muscleSets).toEqual([['chest', 1]])
    const repeated = await reconnected.repeat(result, new Date('2026-11-12T09:00:00.000Z'))
    expect(repeated.workout.id).not.toBe(result.id)
    expect(repeated.workout.exercises[0]?.sets[0]).toMatchObject({ completed: false, weightKg: 50, reps: 8 })
    expect(repeated.workout.exercises[0]?.sets[0]?.id).not.toBe(set.id)
    expect((await reconnected.history())[0]?.exercises[0]?.sets[0]?.completed).toBe(true)
  })

  it('preserves an invalid finish, supports bodyweight and removes an added set', async () => {
    const sessions = manager()
    const draft = await sessions.startFree('Дома', firstStart, [bodyweight])
    const id = draft.workout.id
    const item = draft.workout.exercises[0]!
    await expect(sessions.finish(id, '', undefined, firstFinish)).rejects.toThrow()
    expect(await db.drafts.count()).toBe(1)
    expect(await db.workouts.count()).toBe(0)
    await sessions.change(id, (session) => session.addSet(item.id))
    const added = (await db.drafts.get('active'))?.workout.exercises[0]?.sets[1]
    expect(added?.id).toBeTruthy()
    await sessions.change(id, (session) => {
      session.removeSet(item.id, added!.id)
      session.editSet(item.id, item.sets[0]!.id, { reps: 12 })
      session.toggleSet(item.id, item.sets[0]!.id, { id: 'local', favorites: [], restSeconds: 90, autoRest: false }, firstStart.valueOf())
    })
    const result = await sessions.finish(id, '', undefined, firstFinish)
    expect(result.exercises[0]?.sets).toHaveLength(1)
    expect(sessions.summarize(result, [result]).workout.volumeKg).toBe(0)
  })
})

describe('TrainingLibrary', () => {
  it('keeps system templates unchanged after copying, activating and deleting a custom program', async () => {
    const plans = library()
    const template = builtInPrograms[0]!
    const copy = plans.copyProgram(template)
    copy.name = 'Мой план'
    copy.days[0]!.exercises[0]!.sets = 6
    await plans.saveProgram(copy)
    await plans.activate(copy.id)
    const snapshot = await plans.read()
    expect(snapshot.settings.activeProgramId).toBe(copy.id)
    expect(snapshot.programs.find((program) => program.id === template.id)?.days[0]?.exercises[0]?.sets).toBe(3)
    expect(snapshot.programs.find((program) => program.id === copy.id)?.days[0]?.exercises[0]?.sets).toBe(6)
    await plans.removeProgram(copy.id)
    expect((await plans.read()).settings.activeProgramId).toBeUndefined()
  })

  it('rejects stale program changes and does not restore a deleted program', async () => {
    const plans = library()
    const original = await plans.saveProgram(plans.copyProgram(builtInPrograms[0]!))
    const revised = await plans.saveProgram({ ...original, name: 'Обновлённый план' }, true)
    expect(revised.revision).toBe(1)
    await expect(plans.saveProgram({ ...original, name: 'Старая копия' }, true)).rejects.toThrow(/другой вкладке/)
    expect((await plans.read()).programs.find((item) => item.id === original.id)?.name).toBe(revised.name)
    await plans.removeProgram(original.id)
    await expect(plans.saveProgram(revised, true)).rejects.toThrow(/удалена/)
    expect((await plans.read()).programs.some((item) => item.id === original.id)).toBe(false)
  })

  it('recommends available plans by place, frequency and experience', () => {
    const answers: Questionnaire = { place: 'gym', goal: 'strength', experience: 'advanced', weeklyTarget: 5, sessionMinutes: 60, limitations: '' }
    const selector = new ProgramSelector()
    expect(selector.select()).toBeUndefined()
    expect(selector.select(answers)).toBe('split-5')
    expect(selector.select({ ...answers, experience: 'beginner' })).toBe('full-3')
    expect(selector.select({ ...answers, place: 'home', weeklyTarget: 2 })).toBe('home-2')
    expect(selector.select({ ...answers, weeklyTarget: 4 })).toBe('upper-lower')
  })

  it('preserves program order and initial prescriptions when starting a workout', async () => {
    const template = builtInPrograms[0]!
    const original = structuredClone(template)
    const day = template.days[0]!
    const draft = await manager().startProgram(template, day.id, builtInExercises, firstStart)
    expect(draft.workout.exercises.map((item) => item.exercise.id)).toEqual(day.exercises.map((item) => item.exerciseId))
    expect(draft.workout.exercises[0]?.sets[0]?.reps).toBe(day.exercises[0]?.minReps)
    expect(draft.workout.exercises[0]?.restSeconds).toBe(90)
    await manager().change(draft.workout.id, (session) => session.removeSet(draft.workout.exercises[0]!.id, draft.workout.exercises[0]!.sets[0]!.id))
    expect(template).toEqual(original)
  })

  it('contains an exercise-specific pose pair for each built-in item and resolves every template reference', () => {
    const ids = new Set(builtInExercises.map((item) => item.id))
    expect(ids.size).toBe(52)
    for (const item of builtInExercises) {
      const [start, finish] = exercisePoses[item.illustration ?? ''] ?? []
      expect(start, item.id).toBeTruthy()
      expect(finish, item.id).toBeTruthy()
      expect(start, item.id).not.toBe(finish)
    }
    for (const template of builtInPrograms) {
      for (const day of template.days) {
        for (const item of day.exercises) expect(ids.has(item.exerciseId), template.id).toBe(true)
      }
    }
  })
})

it('migrates the first-stage profile and adds the draft and settings stores', async () => {
  const name = db.name
  db.close()
  const oldDb = new Dexie(name)
  oldDb.version(1).stores({
    profiles: 'id', workouts: 'id, startedAt, finishedAt', measurements: 'id, measuredOn',
    programs: 'id, source', exercises: 'id, primary, equipment',
  })
  await oldDb.table('profiles').put({ id: 'local', name: 'Анна', onboarding: 'skipped' })
  oldDb.close()
  db = new TrackerDatabase(name)
  expect((await db.profiles.get('local'))?.name).toBe('Анна')
  expect(await db.drafts.count()).toBe(0)
  expect((await library().read()).settings.autoRest).toBe(true)
})
