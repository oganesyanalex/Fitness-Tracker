export const goals = ['mass', 'fat-loss', 'strength', 'maintenance'] as const
export const experienceLevels = ['beginner', 'intermediate', 'advanced'] as const
export const trainingPlaces = ['gym', 'home'] as const
export const weeklyTargets = [2, 3, 4, 5] as const
export const sessionLengths = [30, 45, 60, 90] as const
export const defaultWeeklyTarget = 3

export interface Questionnaire {
  goal: typeof goals[number]
  experience: typeof experienceLevels[number]
  weeklyTarget: typeof weeklyTargets[number]
  place: typeof trainingPlaces[number]
  sessionMinutes: typeof sessionLengths[number]
  limitations: string
}

export interface ProfileRecord {
  id: 'local'
  name: string
  avatar?: Blob
  onboarding: 'pending' | 'skipped' | 'completed'
  questionnaire?: Questionnaire
}

export class UserProfile {
  private constructor(private readonly record: ProfileRecord) {}

  static create() {
    return new UserProfile({ id: 'local', name: '', onboarding: 'pending' })
  }

  static restore(record: ProfileRecord) {
    return new UserProfile({
      ...record,
      questionnaire: record.questionnaire ? { ...record.questionnaire } : undefined,
    })
  }

  get name() { return this.record.name }
  get avatar() { return this.record.avatar }
  get onboarding() { return this.record.onboarding }
  get questionnaire() {
    return this.record.questionnaire ? { ...this.record.questionnaire } : undefined
  }
  get weeklyTarget() { return this.record.questionnaire?.weeklyTarget ?? defaultWeeklyTarget }

  updateIdentity(name: string, avatar: Blob | null | undefined) {
    const cleanName = name.trim()
    if (cleanName.length > 50) throw new Error('Имя должно содержать не более 50 символов.')
    if (avatar && (!/^image\/(jpeg|png|webp)$/.test(avatar.type) || avatar.size > 3 * 1024 * 1024)) {
      throw new Error('Выберите изображение JPG, PNG или WebP размером до 3 МБ.')
    }
    return new UserProfile({
      ...this.record,
      name: cleanName,
      avatar: avatar === undefined ? this.record.avatar : avatar ?? undefined,
    })
  }

  completeQuestionnaire(answers: Questionnaire) {
    if (
      !goals.includes(answers.goal) || !experienceLevels.includes(answers.experience)
      || !weeklyTargets.includes(answers.weeklyTarget) || !trainingPlaces.includes(answers.place)
      || !sessionLengths.includes(answers.sessionMinutes) || answers.limitations.length > 500
    ) throw new Error('Проверьте ответы анкеты.')

    return new UserProfile({
      ...this.record,
      onboarding: 'completed',
      questionnaire: { ...answers, limitations: answers.limitations.trim() },
    })
  }

  resetQuestionnaire() {
    return new UserProfile({ ...this.record, onboarding: 'pending', questionnaire: undefined })
  }

  skipQuestionnaire() {
    if (this.record.onboarding !== 'pending') return this
    return new UserProfile({ ...this.record, onboarding: 'skipped' })
  }

  toRecord(): ProfileRecord {
    return { ...this.record, questionnaire: this.questionnaire }
  }
}
