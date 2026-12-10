import type { ProgramDay, ProgramRecord } from '../domain/training'

type Prescription = [id: string, sets: number, min: number, max: number, rest?: number]
type Day = [name: string, ...exercises: Prescription[]]

function template(id: string, name: string, description: string, days: Day[]): ProgramRecord {
  return {
    id, name, description, source: 'system',
    days: days.map(([day, ...exercises], index): ProgramDay => ({
      id: id + '-' + (index + 1), name: day,
      exercises: exercises.map(([exerciseId, sets, minReps, maxReps, restSeconds]) => ({
        exerciseId, sets, minReps, maxReps, restSeconds,
      })),
    })),
  }
}

const fullA: Day = ['Всё тело A', ['goblet-squat', 3, 8, 12, 90], ['db-press', 3, 8, 12, 90], ['seated-row', 3, 10, 12], ['dead-bug', 2, 8, 12]]
const fullB: Day = ['Всё тело B', ['romanian-deadlift', 3, 8, 10, 120], ['lat-pulldown', 3, 8, 12], ['db-shoulder', 3, 8, 12], ['reverse-lunge', 2, 8, 12]]
const homeA: Day = ['Дом A', ['body-squat', 3, 10, 15], ['pushup', 3, 5, 12], ['band-row', 3, 10, 15], ['dead-bug', 2, 8, 12]]
const homeB: Day = ['Дом B', ['reverse-lunge', 3, 8, 12], ['glute-bridge', 3, 12, 15], ['pike-pushup', 3, 5, 10], ['bird-dog', 2, 8, 12]]

export const builtInPrograms = [
  template('full-2', 'Full Body · 2 дня', 'Две тренировки на всё тело с базовыми движениями.', [fullA, fullB]),
  template('full-3', 'Full Body · 3 дня', 'Три тренировки на всё тело с чередованием упражнений.', [
    fullA, fullB, ['Всё тело C', ['leg-press', 3, 10, 12], ['incline-press', 3, 8, 12], ['db-row', 3, 8, 12], ['crunch', 2, 10, 15]],
  ]),
  template('upper-lower', 'Upper / Lower · 4 дня', 'Два дня для верха тела и два дня для ног.', [
    ['Верх A', ['bench-press', 4, 6, 10, 120], ['barbell-row', 3, 8, 12], ['lateral-raise', 3, 12, 15], ['pushdown', 2, 10, 15]],
    ['Низ A', ['back-squat', 4, 6, 10, 150], ['romanian-deadlift', 3, 8, 10, 120], ['calf-raise', 3, 12, 18]],
    ['Верх B', ['overhead-press', 3, 6, 10, 120], ['lat-pulldown', 3, 8, 12], ['incline-press', 3, 8, 12], ['hammer-curl', 2, 10, 15]],
    ['Низ B', ['leg-press', 4, 8, 12], ['split-squat', 3, 8, 12], ['glute-bridge', 3, 12, 15], ['reverse-crunch', 2, 10, 15]],
  ]),
  template('split-5', 'Split · 5 дней', 'Отдельные дни для груди, спины, ног, плеч и рук.', [
    ['Грудь', ['bench-press', 4, 6, 10, 120], ['incline-press', 3, 8, 12], ['db-fly', 3, 10, 15]],
    ['Спина', ['pullup', 4, 5, 10], ['barbell-row', 4, 8, 10], ['seated-row', 3, 10, 12]],
    ['Ноги', ['back-squat', 4, 6, 10, 150], ['romanian-deadlift', 4, 8, 10, 120], ['split-squat', 3, 8, 12], ['calf-raise', 3, 12, 18]],
    ['Плечи', ['overhead-press', 4, 6, 10, 120], ['lateral-raise', 3, 12, 15], ['rear-fly', 3, 12, 15]],
    ['Руки', ['barbell-curl', 3, 8, 12], ['pushdown', 3, 10, 15], ['hammer-curl', 3, 10, 12], ['overhead-extension', 3, 10, 12]],
  ]),
  template('home-2', 'Дома · 2 дня', 'Собственный вес и эспандер для двух тренировок в неделю.', [homeA, homeB]),
  template('home-3', 'Дома · 3 дня', 'Три домашних дня с собственным весом и эспандером.', [
    homeA, homeB, ['Дом C', ['body-squat', 3, 12, 18], ['close-pushup', 3, 5, 12], ['band-row', 3, 10, 15], ['bicycle', 2, 10, 16]],
  ]),
]
