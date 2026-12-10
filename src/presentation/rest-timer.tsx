import { useEffect, useState } from 'react'
import { Pause, Play, SkipForward, Timer } from 'lucide-react'
import { remainingRest } from '../domain/training-session'
import type { RestState, TrainingSession, TrainingSettings } from '../domain/training-session'
import { IconTile } from './components'
import { clockText } from './training-ui'

export type ChangeSession = (change: (session: TrainingSession) => void) => void

function useClock(until?: number | null) {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    if (until === null) return
    let interval: number | undefined
    function tick() {
      const instant = Date.now()
      setNow(instant)
      if (until != null && instant >= until) window.clearInterval(interval)
    }
    if (until === undefined || Date.now() < until) interval = window.setInterval(tick, 500)
    tick()
    document.addEventListener('visibilitychange', tick)
    return () => {
      window.clearInterval(interval)
      document.removeEventListener('visibilitychange', tick)
    }
  }, [until])
  return now
}

export function WorkoutClock({ startedAt }: { startedAt: string }) {
  const now = useClock()
  return <div className="workout-clock" aria-label="Время тренировки"><Timer size={20} />
    {clockText(Math.floor((now - Date.parse(startedAt)) / 1000))}
  </div>
}

export function RestTimer({ rest, settings, update }: { rest: RestState; settings: TrainingSettings; update: ChangeSession }) {
  const now = useClock(rest.endsAt === null ? null : rest.endsAt + 4500)
  const instant = Math.max(now, Date.now())
  const remaining = remainingRest(rest, instant)
  const started = rest.endsAt !== null && remaining > 0
  const finished = rest.endsAt !== null && remaining === 0 && instant < rest.endsAt + 4500
  const [seconds, setSeconds] = useState<string>()
  const pause = () => update((session) => session.pauseRest(Date.now()))
  const resume = () => update((session) => session.startRest(remaining, Date.now()))
  const skip = () => update((session) => session.clearRest())

  return <>
    <section id="workout-rest" className="panel rest-panel">
      <div className="panel-head"><h2>Отдых</h2><IconTile icon={Timer} accent={started} /></div>
      <p className={'rest-clock' + (started ? ' running' : '')}>{clockText(remaining)}</p>
      <form className="rest-form" onSubmit={(event) => {
        event.preventDefault()
        if (!remaining) update((session) => session.startRest(Number(seconds ?? settings.restSeconds), Date.now()))
      }}>
        <label className="field"><span>Ручной таймер, с</span>
          <input type="number" inputMode="numeric" min={5} max={600} required value={seconds ?? settings.restSeconds}
            onChange={(event) => setSeconds(event.target.value)} />
        </label>
        <div className="card-actions">
          {started ? <button className="button button-secondary" type="button" onClick={pause}><Pause size={16} />Пауза</button>
            : remaining ? <button className="button button-primary" type="button" onClick={resume}><Play size={16} />Продолжить отдых</button>
              : <button className="button button-primary" type="submit"><Play size={16} />Запустить</button>}
          {remaining > 0 && <button className="icon-button" type="button" aria-label="Пропустить отдых" onClick={skip}><SkipForward size={17} /></button>}
        </div>
      </form>
      <p className="muted">{settings.autoRest ? 'Автозапуск после подхода включён' : 'Таймер запускается вручную'}</p>
      {finished && <p className="feedback success rest-announcement" role="status">Отдых завершён</p>}
    </section>
    {(remaining > 0 || finished) && <div className="mobile-rest">
      <span>{finished ? 'Отдых завершён' : 'Отдых · ' + clockText(remaining)}</span>
      {remaining > 0 && <div className="card-actions">
        {started ? <button className="icon-button" aria-label="Пауза отдыха" onClick={pause}><Pause size={17} /></button>
          : <button className="icon-button" aria-label="Продолжить отдых" onClick={resume}><Play size={17} /></button>}
        <button className="icon-button" aria-label="Пропустить отдых" onClick={skip}><SkipForward size={17} /></button>
      </div>}
    </div>}
  </>
}
