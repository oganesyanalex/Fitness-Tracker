import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { DashboardService } from '../src/application/dashboard-service'
import { ProfileService } from '../src/application/profile-service'
import { TrackerDatabase } from '../src/infrastructure/database'
import { DexieMeasurementRepository, DexieProfileRepository, DexieWorkoutRepository } from '../src/infrastructure/repositories'

let db: TrackerDatabase

beforeEach(() => { db = new TrackerDatabase('fitness-test-' + crypto.randomUUID()) })
afterEach(async () => { await db.delete() })

function profileService() { return new ProfileService(new DexieProfileRepository(db)) }

describe('IndexedDB repositories', () => {
  it('restores the name, questionnaire and local image after reconnecting', async () => {
    const service = profileService()
    expect((await service.read()).onboarding).toBe('pending')
    await Promise.all([
      service.updateIdentity('  Лена ', new Blob(['avatar'], { type: 'image/png' })),
      service.saveQuestionnaire({
        goal: 'maintenance', experience: 'intermediate', place: 'home',
        weeklyTarget: 5, sessionMinutes: 30, limitations: '',
      }),
    ])
    db.close()
    db = new TrackerDatabase(db.name)
    const restored = await profileService().read()
    expect(restored.name).toBe('Лена')
    expect(restored.avatar?.type).toBe('image/png')
    expect(restored.weeklyTarget).toBe(5)
    expect(restored.onboarding).toBe('completed')
    await profileService().updateIdentity('Лена', null)
    expect((await profileService().read()).avatar).toBeUndefined()
  })

  it('clears saved answers while keeping the profile and allowing a new questionnaire', async () => {
    const service = profileService()
    const answers = {
      goal: 'strength', experience: 'advanced', place: 'home',
      weeklyTarget: 5, sessionMinutes: 30, limitations: 'Тестовое ограничение',
    } as const
    await service.updateIdentity('Лена', new Blob(['avatar'], { type: 'image/png' }))
    await service.saveQuestionnaire(answers)
    await service.resetQuestionnaire()

    db.close()
    db = new TrackerDatabase(db.name)
    const restored = await profileService().read()
    expect(restored.questionnaire).toBeUndefined()
    expect(restored.onboarding).toBe('pending')
    expect(restored.weeklyTarget).toBe(3)
    expect(restored.name).toBe('Лена')
    expect(restored.avatar?.size).toBe(6)
    await profileService().saveQuestionnaire({ ...answers, weeklyTarget: 4, limitations: '' })
    expect((await profileService().read()).questionnaire).toMatchObject({ weeklyTarget: 4, limitations: '' })
  })

  it('persists a skipped questionnaire and rolls back a rejected update', async () => {
    await profileService().skipQuestionnaire()
    await expect(profileService().updateIdentity('а'.repeat(51))).rejects.toThrow()
    db.close()
    db = new TrackerDatabase(db.name)
    const restored = await profileService().read()
    expect(restored.onboarding).toBe('skipped')
    expect(restored.name).toBe('')
  })

  it('reads real dashboard data while excluding unfinished workouts', async () => {
    const startedAt = new Date(2026, 10, 10, 15).toISOString()
    const finishedAt = new Date(2026, 10, 10, 16).toISOString()
    await db.workouts.bulkPut([
      { id: 'w1', name: 'Зал', startedAt, finishedAt, exercises: [] },
      { id: 'draft', name: 'Черновик', startedAt, finishedAt: null, exercises: [] },
    ])
    await db.measurements.put({ id: 'm1', measuredOn: '2026-11-10', weightKg: 72 })
    const service = new DashboardService(new DexieWorkoutRepository(db), new DexieMeasurementRepository(db))
    const stats = await service.read(new Date(2026, 10, 11))
    expect(stats.totalThisWeek).toBe(1)
    expect(stats.latestWorkout?.name).toBe('Зал')
    expect(stats.weightKg).toBe(72)
  })
})
