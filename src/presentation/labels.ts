import type { Questionnaire } from '../domain/profile'
import type { MuscleGroup } from '../domain/training'

export const brand = 'Fitness Tracker'

export const goalLabels: Record<Questionnaire['goal'], string> = {
  mass: 'Набор мышечной массы',
  'fat-loss': 'Снижение процента жира',
  strength: 'Увеличение силы',
  maintenance: 'Поддержание формы',
}

export const experienceLabels: Record<Questionnaire['experience'], string> = {
  beginner: 'Новичок',
  intermediate: 'Средний уровень',
  advanced: 'Опытный',
}

export const placeLabels: Record<Questionnaire['place'], string> = {
  gym: 'Тренажёрный зал',
  home: 'Дом',
}

export const muscleLabels: Record<MuscleGroup, string> = {
  chest: 'Грудь',
  back: 'Спина',
  legs: 'Ноги',
  shoulders: 'Плечи',
  biceps: 'Бицепс',
  triceps: 'Трицепс',
  forearms: 'Предплечья',
  abs: 'Пресс',
}

export const shortDate = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'short' })
export const longDate = new Intl.DateTimeFormat('ru-RU', { weekday: 'long', day: 'numeric', month: 'long' })
export const decimal = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 2 })
export const signedDecimal = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 2, signDisplay: 'exceptZero' })
