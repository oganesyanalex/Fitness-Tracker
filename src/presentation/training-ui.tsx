import { useEffect, useState } from 'react'
import { ArrowDown, ArrowUp, Check, ChevronLeft, LoaderCircle } from 'lucide-react'
import { Link } from 'react-router'
import { trainingLibrary } from '../infrastructure/services'
import { errorText } from './components'

export type Library = Awaited<ReturnType<typeof trainingLibrary.read>>

export function useLibrary() {
  const [data, setData] = useState<Library>()
  const [error, setError] = useState('')
  useEffect(() => {
    let current = true
    trainingLibrary.read().then((value) => { if (current) setData(value) }).catch(() => {
      if (current) setError('Не удалось открыть библиотеку тренировок.')
    })
    return () => { current = false }
  }, [])

  async function refresh() { setData(await trainingLibrary.read()) }
  return { data, error, refresh }
}

export function useAction() {
  const [error, setError] = useState('')
  const [pending, setPending] = useState(0)

  async function run(action: () => void | Promise<void>) {
    setPending((value) => value + 1)
    setError('')
    try {
      await action()
    } catch (failure) {
      setError(errorText(failure, 'Не удалось сохранить изменения. Попробуйте ещё раз.'))
    } finally {
      setPending((value) => value - 1)
    }
  }

  return { run, busy: pending > 0, error }
}

export function LoadTraining({ error }: { error?: string }) {
  return <div className="panel load-state">
    {error ? <p role="alert">{error}</p> : <p role="status" className="flex items-center gap-2"><LoaderCircle className="animate-spin" size={18} /> Загружаем…</p>}
    {error && <Link className="button button-secondary" to="/">На главную</Link>}
  </div>
}

export function BackLink({ to, children }: { to: string; children: string }) {
  return <Link className="section-link back-link" to={to}><ChevronLeft size={17} aria-hidden />{children}</Link>
}

export function ActionError({ error }: { error?: string }) {
  return error ? <p className="feedback error action-error" role="alert">{error}</p> : null
}

export function Reorder({ index, length, move }: { index: number; length: number; move: (direction: -1 | 1) => void }) {
  return <div className="reorder">
    <button type="button" className="icon-button" disabled={index === 0} aria-label="Переместить выше" onClick={() => move(-1)}><ArrowUp size={16} /></button>
    <button type="button" className="icon-button" disabled={index === length - 1} aria-label="Переместить ниже" onClick={() => move(1)}><ArrowDown size={16} /></button>
  </div>
}

export function Saved({ children }: { children: string }) {
  return <p className="feedback success" role="status"><Check size={17} />{children}</p>
}

export function clockText(seconds: number) {
  const safe = Math.max(0, seconds)
  const minutes = Math.floor(safe / 60)
  return String(minutes).padStart(2, '0') + ':' + String(safe % 60).padStart(2, '0')
}
