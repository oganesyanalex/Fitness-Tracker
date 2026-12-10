import { liveQuery } from 'dexie'
import type { WellnessRepository } from '../application/wellness-service'
import type { MeasurementRecord } from '../domain/training'
import type { PhotoRecord } from '../domain/wellness'
import type { TrackerDatabase } from './database'

export class DexieWellnessRepository implements WellnessRepository {
  constructor(private readonly db: TrackerDatabase) {}

  observeMeasurements(next: (records: MeasurementRecord[]) => void, error: () => void) {
    const subscription = liveQuery(() => this.db.measurements.orderBy('measuredOn').reverse().toArray()).subscribe({ next, error })
    return () => subscription.unsubscribe()
  }

  observePhotos(next: (records: PhotoRecord[]) => void, error: () => void) {
    const subscription = liveQuery(() => this.db.photos.orderBy('capturedOn').reverse().toArray()).subscribe({ next, error })
    return () => subscription.unsubscribe()
  }

  saveMeasurement(record: MeasurementRecord) {
    return this.db.transaction('rw', this.db.measurements, async () => {
      const existing = await this.db.measurements.where('measuredOn').equals(record.measuredOn).toArray()
      if (existing.some((item) => item.id !== record.id)) throw new Error('На эту дату уже есть замер. Его можно открыть и отредактировать.')
      await this.db.measurements.put(record)
    })
  }

  async removeMeasurement(id: string) { await this.db.measurements.delete(id) }
  async addPhoto(record: PhotoRecord) { await this.db.photos.add(record) }
  async removePhoto(id: string) { await this.db.photos.delete(id) }
}
