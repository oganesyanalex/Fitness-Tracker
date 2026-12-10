import { useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { ArrowRight, Check, ClipboardList, ImagePlus, ShieldCheck } from 'lucide-react'
import type { UserProfile } from '../domain/profile'
import { Avatar, errorText, IconTile } from './components'
import { useMeasurements } from './analytics-data'
import { localDay } from '../domain/dates'
import { metricKeys, metrics } from '../domain/wellness'
import { SectionLink } from './components'
import { decimal } from './labels'
import { InstallPanel } from './install-app'
import type { AppInstall } from './install-app'
import { verifyLocalImage } from './local-image'
import { TrainingProfile } from './training-profile'
import { experienceLabels, goalLabels, placeLabels } from './labels'

export function ProfilePage({
  profile, saveIdentity, openQuestionnaire, install,
}: { profile: UserProfile; install: AppInstall; saveIdentity: (name: string, avatar?: Blob | null) => Promise<void>; openQuestionnaire: () => void }) {
  const [name, setName] = useState(profile.name)
  const [avatar, setAvatar] = useState<Blob | null>()
  const [busy, setBusy] = useState(false)
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState('')
  const input = useRef<HTMLInputElement>(null)
  const answers = profile.questionnaire

  async function selectImage(file?: File) {
    if (!file || busy) return
    setBusy(true)
    try {
      await verifyLocalImage(file, 3 * 1024 * 1024)
      profile.updateIdentity(name, file)
      setAvatar(file)
      setError('')
      setSaved(false)
    } catch (failure) {
      setError(errorText(failure, 'Не удалось открыть изображение.'))
    } finally {
      if (input.current) input.current.value = ''
      setBusy(false)
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    setBusy(true)
    setSaved(false)
    setError('')
    try {
      await saveIdentity(name, avatar)
      setName(name.trim())
      setAvatar(undefined)
      setSaved(true)
    } catch (failure) {
      setError(errorText(failure, 'Не удалось сохранить профиль. Попробуйте ещё раз.'))
    } finally {
      setBusy(false)
    }
  }

  return <div className="content-flow">
    <header className="page-heading"><h1>Профиль</h1><p>Личные данные и цель тренировок</p></header>
    <div className="profile-grid">
      <section className="panel profile-panel">
        <h2>Личные данные</h2>
        <form className="profile-form" onSubmit={(event) => void submit(event)}>
          <div className="profile-avatar">
            <Avatar name={name} image={avatar === undefined ? profile.avatar : avatar ?? undefined} size="large" />
            <div className="avatar-actions">
              <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" hidden
                onChange={(event) => void selectImage(event.target.files?.[0])} />
              <button className="button button-secondary" type="button" disabled={busy} onClick={() => input.current?.click()}><ImagePlus size={17} /> Выбрать фото</button>
              {(avatar === undefined ? profile.avatar : avatar) && <button className="text-button" type="button" disabled={busy}
                onClick={() => { setAvatar(null); setSaved(false); setError('') }}>Убрать фото</button>}
            </div>
          </div>
          <label className="field"><span>Имя</span><input type="text" value={name} maxLength={50} placeholder="Как к вам обращаться?" autoComplete="given-name" disabled={busy}
            onChange={(event) => { setName(event.target.value); setSaved(false) }} /></label>
          {error && <p className="feedback error" role="alert">{error}</p>}
          {saved && <p className="feedback success" role="status"><Check size={17} /> Профиль сохранён</p>}
          <button className="button button-primary" type="submit" disabled={busy || (name === profile.name && avatar === undefined)}>
            {busy ? 'Сохраняем…' : 'Сохранить профиль'}
          </button>
        </form>
      </section>
      <section className="panel profile-panel">
        <div className="panel-head"><h2>Анкета тренировок</h2><IconTile icon={ClipboardList} accent /></div>
        {answers ? <dl className="answer-list">
          <div><dt>Цель</dt><dd>{goalLabels[answers.goal]}</dd></div>
          <div><dt>Опыт</dt><dd>{experienceLabels[answers.experience]}</dd></div>
          <div><dt>Недельная цель</dt><dd>{answers.weeklyTarget} трен.</dd></div>
          <div><dt>Место</dt><dd>{placeLabels[answers.place]}</dd></div>
          <div><dt>Длительность</dt><dd>{answers.sessionMinutes} мин</dd></div>
          {answers.limitations && <div><dt>Ограничения</dt><dd>{answers.limitations}</dd></div>}
        </dl> : <p className="profile-note">Заполните анкету, чтобы указать цель, опыт и расписание.</p>}
        <button className="button button-secondary" onClick={openQuestionnaire}>
          {answers ? 'Редактировать анкету' : 'Заполнить анкету'}<ArrowRight size={17} />
        </button>
      </section>
    </div>
    <TrainingProfile />
    <LatestMeasurements />
    <InstallPanel install={install} />
    <p className="privacy-note"><ShieldCheck size={17} /> Профиль хранится в этом браузере</p>
  </div>
}

function LatestMeasurements() {
  const { measurements, error } = useMeasurements()
  const today = localDay(new Date())
  const values = metricKeys.flatMap((key) => {
    const value = measurements?.find((record) => record.measuredOn <= today && record[key] !== undefined)?.[key]
    return value === undefined ? [] : [{ key, value }]
  })
  return <section className="panel form-panel">
    <div className="panel-head"><h2>Показатели тела</h2><SectionLink to="/calendar?view=measurements">Замеры</SectionLink></div>
    {values.length ? <div className="tags">{values.map(({ key, value }) =>
      <span className="tag" key={key}>{metrics[key].name} · {decimal.format(value)} {metrics[key].unit}</span>)}</div>
      : <p className="muted">{error || 'Показатели появятся после первого замера.'}</p>}
  </section>
}