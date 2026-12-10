import type { TrainingLibraryRepository } from './training-repositories'
import type { ExerciseRecord, ProgramRecord } from '../domain/training'
import { muscleGroups, TrainingProgram } from '../domain/training'
import type { Questionnaire } from '../domain/profile'
import { builtInExercises, equipmentLabels } from '../data/exercises'
import { builtInPrograms } from '../data/programs'

export class ProgramSelector {
  select(answers?: Questionnaire): string | undefined {
    if (!answers) return undefined
    if (answers.place === 'home') return 'home-' + Math.min(answers.weeklyTarget, 3)
    if (answers.weeklyTarget === 2) return 'full-2'
    if (answers.weeklyTarget === 3 || answers.experience === 'beginner') return 'full-3'
    return answers.weeklyTarget === 5 && answers.experience === 'advanced' ? 'split-5' : 'upper-lower'
  }
}

export class TrainingLibrary {
  constructor(private readonly repository: TrainingLibraryRepository) {}

  async read() {
    const [exercises, programs, settings] = await Promise.all([
      this.repository.listExercises(), this.repository.listPrograms(), this.repository.settings(),
    ])
    return { exercises: [...builtInExercises, ...exercises], programs: [...builtInPrograms, ...programs], settings }
  }

  async saveProgram(input: ProgramRecord, edit = false) {
    if (input.source !== 'custom' || builtInPrograms.some((program) => program.id === input.id)) {
      throw new Error('Создайте пользовательскую копию шаблона.')
    }
    const { exercises } = await this.read()
    const available = new Set(exercises.map((exercise) => exercise.id))
    const name = input.name.trim()
    if (!name || name.length > 80 || input.description.length > 800) throw new Error('Укажите название программы до 80 символов.')
    if (!input.days.length || input.days.some((day) => !day.name.trim() || !day.exercises.length)) {
      throw new Error('Добавьте день с названием и хотя бы одним упражнением.')
    }
    for (const day of input.days) {
      for (const item of day.exercises) {
        if (!available.has(item.exerciseId) || !validRange(item.sets, 1, 20)
          || !validRange(item.minReps, 1, 200) || !validRange(item.maxReps, item.minReps, 200)
          || (item.targetKg !== undefined && (!Number.isFinite(item.targetKg) || item.targetKg < 0))
          || (item.restSeconds !== undefined && !validRange(item.restSeconds, 5, 600))) {
          throw new Error('Проверьте подходы, диапазон повторений, вес и отдых.')
        }
      }
    }
    const program = new TrainingProgram({
      ...input, name, description: input.description.trim(), revision: edit ? (input.revision ?? 0) + 1 : 0, days: input.days.map((day) => ({ ...day, name: day.name.trim() })),
    }).toRecord()
    await this.repository.putProgram(program, edit ? input.revision ?? 0 : undefined)
    return program
  }

  copyProgram(source: ProgramRecord) {
    return new TrainingProgram({
      ...source, id: crypto.randomUUID(), source: 'custom', revision: undefined,
      name: (source.name.slice(0, 70) + ' — копия'), days: source.days.map((day) => ({ ...day, id: crypto.randomUUID() })),
    }).toRecord()
  }

  removeProgram(id: string) {
    if (builtInPrograms.some((program) => program.id === id)) throw new Error('Системный шаблон доступен для копирования.')
    return this.repository.removeProgram(id)
  }

  activate(id: string) {
    return this.repository.activateProgram(id, builtInPrograms.some((program) => program.id === id))
  }

  async addExercise(input: Omit<ExerciseRecord, 'id'>) {
    const image = input.illustrationBlob
    if (image && (!/^image\/(png|jpeg|webp)$/.test(image.type) || image.size > 3 * 1024 * 1024)) {
      throw new Error('Выберите изображение JPG, PNG или WebP размером до 3 МБ.')
    }
    const name = input.name.trim()
    const technique = input.technique.trim()
    if (!name || name.length > 80 || !technique || technique.length > 800 || !input.mistakes.length
      || input.mistakes.some((mistake) => !mistake.trim() || mistake.length > 240)
      || !muscleGroups.includes(input.primary) || input.secondary.some((group) => !muscleGroups.includes(group))
      || !Object.hasOwn(equipmentLabels, input.equipment)) throw new Error('Проверьте название, мышцы, технику и ошибки.')
    const exercise = { ...input, id: crypto.randomUUID(), name, technique, secondary: input.secondary.filter((group) => group !== input.primary) }
    await this.repository.addExercise(exercise)
    return exercise
  }

  toggleFavorite(id: string) {
    return this.repository.updateSettings((current) => ({
      ...current,
      favorites: current.favorites.includes(id) ? current.favorites.filter((item) => item !== id) : [...current.favorites, id],
    }))
  }

  saveRest(seconds: number, automatic: boolean) {
    if (!validRange(seconds, 5, 600)) throw new Error('Укажите время от 5 до 600 секунд.')
    return this.repository.updateSettings((current) => ({ ...current, restSeconds: seconds, autoRest: automatic }))
  }
}

function validRange(value: number, min: number, max: number) {
  return Number.isInteger(value) && value >= min && value <= max
}
