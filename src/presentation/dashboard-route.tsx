import { useEffect, useState } from 'react'
import type { DashboardStats } from '../application/progress-analyzer'
import type { UserProfile } from '../domain/profile'
import type { DraftRecord } from '../domain/training-session'
import { dashboardService, wellnessService, workoutManager } from '../infrastructure/services'
import { Dashboard } from './dashboard'
import { LoadTraining } from './training-ui'

export function DashboardRoute(props: { profile: UserProfile; draft?: DraftRecord; start: () => void; openQuestionnaire: () => void }) {
  const [stats, setStats] = useState<DashboardStats>()
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let active = true
    let request = 0
    async function refresh() {
      const id = ++request
      try {
        const next = await dashboardService.read()
        if (active && id === request) {
          setStats(next)
          setError('')
        }
      } catch {
        if (active && id === request) setError('Не удалось загрузить сводку.')
      }
    }
    const changed = () => void refresh()
    changed()
    const stopHistory = workoutManager.observeHistory(changed)
    const stopMeasurements = wellnessService.observeMeasurements(changed, () => undefined)
    const timer = window.setInterval(changed, 60_000)
    document.addEventListener('visibilitychange', changed)
    return () => {
      active = false
      stopHistory()
      stopMeasurements()
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', changed)
    }
  }, [attempt])

  return error ? <section className="panel load-state">
    <p role="alert">{error}</p><button className="button button-primary" onClick={() => {
      setError('')
      setAttempt((value) => value + 1)
    }}>Повторить</button>
  </section> : stats ? <Dashboard {...props} stats={stats} /> : <LoadTraining />
}
