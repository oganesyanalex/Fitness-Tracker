import { useEffect, useState } from 'react'
import type { MeasurementRecord, WorkoutRecord } from '../domain/training'
import type { PhotoRecord } from '../domain/wellness'
import { wellnessService, workoutManager } from '../infrastructure/services'

export function useHistory() {
  const [history, setHistory] = useState<WorkoutRecord[]>()
  const [error, setError] = useState('')
  useEffect(() => workoutManager.observeHistory((entries) => {
    setHistory(entries)
    setError('')
  }, () => setError('Не удалось загрузить историю тренировок.')), [])
  return { history, error }
}

export function useMeasurements() {
  const [measurements, setMeasurements] = useState<MeasurementRecord[]>()
  const [error, setError] = useState('')
  useEffect(() => wellnessService.observeMeasurements(setMeasurements, () => setError('Не удалось загрузить замеры.')), [])
  return { measurements, error }
}

export function usePhotos() {
  const [photos, setPhotos] = useState<PhotoRecord[]>()
  const [error, setError] = useState('')
  useEffect(() => wellnessService.observePhotos(setPhotos, () => setError('Не удалось загрузить фотографии.')), [])
  return { photos, error }
}

export function useBlobUrl(blob: Blob) {
  const [image, setImage] = useState<{ blob: Blob; url: string }>()
  useEffect(() => {
    const url = URL.createObjectURL(blob)
    setImage({ blob, url })
    return () => URL.revokeObjectURL(url)
  }, [blob])
  return image?.blob === blob ? image.url : undefined
}
