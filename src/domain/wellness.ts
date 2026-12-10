import { isLocalDay } from './dates'
import type { MeasurementRecord } from './training'

export const metrics = {
  weightKg: { name: 'Вес', unit: 'кг' },
  waistCm: { name: 'Талия', unit: 'см' },
  chestCm: { name: 'Грудь', unit: 'см' },
  armCm: { name: 'Обхват руки', unit: 'см' },
  hipCm: { name: 'Бёдра', unit: 'см' },
  heightCm: { name: 'Рост', unit: 'см' },
} satisfies Record<Exclude<keyof MeasurementRecord, 'id' | 'measuredOn'>, { name: string; unit: string }>

export type Metric = keyof typeof metrics
export const metricKeys = Object.keys(metrics) as Metric[]

export const maxPhotoBytes = 10 * 1024 * 1024
export const photoTypes = ['image/jpeg', 'image/png', 'image/webp']
export interface PhotoRecord {
  id: string
  capturedOn: string
  image: Blob
}

export class ProgressPhoto {
  constructor(private readonly record: PhotoRecord) {
    if (!isLocalDay(record.capturedOn)) throw new Error('Укажите дату фотографии.')
    if (!photoTypes.includes(record.image.type) || !record.image.size || record.image.size > maxPhotoBytes) {
      throw new Error('Выберите фото JPG, PNG или WebP размером до 10 МБ.')
    }
    this.record = { ...record }
  }

  toRecord(): PhotoRecord { return { ...this.record } }
}
