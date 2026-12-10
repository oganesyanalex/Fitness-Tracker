import { localDay } from '../domain/dates'
import { BodyMeasurement } from '../domain/training'
import type { MeasurementRecord } from '../domain/training'
import { ProgressPhoto } from '../domain/wellness'
import type { PhotoRecord } from '../domain/wellness'

export interface WellnessRepository {
  observeMeasurements(next: (records: MeasurementRecord[]) => void, error: () => void): () => void
  observePhotos(next: (records: PhotoRecord[]) => void, error: () => void): () => void
  saveMeasurement(record: MeasurementRecord): Promise<void>
  removeMeasurement(id: string): Promise<void>
  addPhoto(record: PhotoRecord): Promise<void>
  removePhoto(id: string): Promise<void>
}

export class WellnessService {
  constructor(private readonly storage: WellnessRepository) {}

  observeMeasurements(...args: Parameters<WellnessRepository['observeMeasurements']>) { return this.storage.observeMeasurements(...args) }
  observePhotos(...args: Parameters<WellnessRepository['observePhotos']>) { return this.storage.observePhotos(...args) }

  saveMeasurement(values: Omit<MeasurementRecord, 'id'>, id: string = crypto.randomUUID(), now = new Date()) {
    const measurement = new BodyMeasurement({ ...values, id })
    if (measurement.measuredOn > localDay(now)) throw new Error('Выберите сегодняшнюю или прошедшую дату.')
    return this.storage.saveMeasurement(measurement.toRecord())
  }

  removeMeasurement(id: string) { return this.storage.removeMeasurement(id) }

  async addPhoto(date: string, image: Blob, now = new Date()) {
    const photo = new ProgressPhoto({ id: crypto.randomUUID(), capturedOn: date, image })
    if (date > localDay(now)) throw new Error('Выберите сегодняшнюю или прошедшую дату.')
    try {
      await this.storage.addPhoto(photo.toRecord())
    } catch (failure) {
      const error = failure as { name?: string; inner?: { name?: string } }
      if (error?.name === 'QuotaExceededError' || error?.inner?.name === 'QuotaExceededError') {
        throw new Error('В хранилище браузера не хватает места. Удалите ненужные фото или выберите файл меньшего размера.')
      }
      throw failure
    }
  }

  removePhoto(id: string) { return this.storage.removePhoto(id) }
}
