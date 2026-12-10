import { useState } from 'react'
import type { FormEvent } from 'react'
import { ArrowRight, BookOpen, History, Layers3, Timer } from 'lucide-react'
import { Link } from 'react-router'
import { trainingLibrary } from '../infrastructure/services'
import { IconTile } from './components'
import { ActionError, Saved, useAction, useLibrary } from './training-ui'

export function TrainingProfile() {
  const library = useLibrary()
  const [saved, setSaved] = useState(false)
  const action = useAction()
  const data = library.data
  const active = data?.programs.find((item) => item.id === data.settings.activeProgramId)

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    void action.run(async () => {
      await trainingLibrary.saveRest(Number(form.get('seconds')), form.has('auto'))
      await library.refresh()
      setSaved(true)
    })
  }

  return <div className="profile-grid">
    <section className="panel profile-panel training-links">
      <h2>Тренировки</h2>
      <Link className="training-profile-link" to="/programs"><IconTile icon={Layers3} accent /><span><strong>Программы</strong><small>{active?.name ?? 'Готовые шаблоны и свои планы'}</small></span><ArrowRight size={16} /></Link>
      <Link className="training-profile-link" to="/exercises"><IconTile icon={BookOpen} /><span><strong>Каталог упражнений</strong><small>Техника, избранное и свои упражнения</small></span><ArrowRight size={16} /></Link>
      <Link className="training-profile-link" to="/history"><IconTile icon={History} /><span><strong>История тренировок</strong><small>Подходы, рекорды и заметки</small></span><ArrowRight size={16} /></Link>
    </section>
    <section className="panel profile-panel">
      <div className="panel-head"><h2>Таймер отдыха</h2><IconTile icon={Timer} /></div>
      {data ? <form className="profile-form" onSubmit={save} onChange={() => setSaved(false)}>
        <label className="field"><span>Длительность по умолчанию, с</span><input name="seconds" type="number" inputMode="numeric" required min={5} max={600} defaultValue={data.settings.restSeconds} /></label>
        <label className="checkbox-row"><input type="checkbox" name="auto" defaultChecked={data.settings.autoRest} />Запускать после отметки подхода</label>
        <button className="button button-primary" type="submit" disabled={action.busy}>Сохранить таймер</button>
        {saved && <Saved>Таймер настроен</Saved>}
        <ActionError error={action.error} />
      </form> : <p className="muted">{library.error || 'Загружаем настройки…'}</p>}
    </section>
  </div>
}
