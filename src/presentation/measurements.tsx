import { useState } from 'react'
import type { FormEvent } from 'react'
import { Camera, Images, Pencil, Plus, Ruler, Trash2 } from 'lucide-react'
import { measurementSeries } from '../application/training-analytics'
import { localDate, localDay } from '../domain/dates'
import type { MeasurementRecord } from '../domain/training'
import { maxPhotoBytes, metricKeys, metrics, photoTypes } from '../domain/wellness'
import type { Metric, PhotoRecord } from '../domain/wellness'
import { wellnessService } from '../infrastructure/services'
import { verifyLocalImage } from './local-image'
import { EmptyBlock, Modal } from './components'
import { DataChart } from './data-chart'
import { decimal } from './labels'
import { useBlobUrl, useMeasurements, usePhotos } from './analytics-data'
import { ActionError, LoadTraining, useAction } from './training-ui'

export const dated = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' })

function MeasurementEditor({ record, close }: { record?: MeasurementRecord; close: () => void }) {
  const action = useAction()
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const fields = new FormData(event.currentTarget)
    const values = Object.fromEntries(metricKeys.flatMap((key) => {
      const value = fields.get(key)
      return value ? [[key, Number(value)]] : []
    }))
    void action.run(async () => {
      await wellnessService.saveMeasurement({ ...values, measuredOn: String(fields.get('day')) }, record?.id)
      close()
    })
  }

  return <Modal title={record ? 'Редактировать замер' : 'Новый замер'} close={close} busy={action.busy}>
    <form className="form-flow" onSubmit={submit}>
      <label className="field"><span>Дата замера</span><input type="date" name="day" required max={localDay(new Date())} defaultValue={record?.measuredOn ?? localDay(new Date())} /></label>
      <p className="muted">Заполните хотя бы один показатель.</p>
      <div className="field-grid">
        {metricKeys.map((key) => <label className="field" key={key}><span>{metrics[key].name}, {metrics[key].unit}</span>
          <input name={key} type="number" min="0.1" step="any" inputMode="decimal" defaultValue={record?.[key]} />
        </label>)}
      </div>
      <ActionError error={action.error} />
      <div className="modal-actions"><button className="button button-primary" type="submit" disabled={action.busy}>Сохранить замер</button></div>
    </form>
  </Modal>
}

function PhotoEditor({ close }: { close: () => void }) {
  const action = useAction()
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const fields = new FormData(event.currentTarget)
    const file = fields.get('photo')
    if (!(file instanceof File)) return
    void action.run(async () => {
      await verifyLocalImage(file, maxPhotoBytes)
      await wellnessService.addPhoto(String(fields.get('date')), file)
      close()
    })
  }
  return <Modal title="Добавить фото прогресса" close={close} busy={action.busy}>
    <form className="form-flow" onSubmit={submit}>
      <label className="field"><span>Дата фотографии</span><input type="date" name="date" required max={localDay(new Date())} defaultValue={localDay(new Date())} /></label>
      <label className="field"><span>Фото <small>JPG, PNG или WebP · до 10 МБ</small></span><input name="photo" type="file" accept={photoTypes.join(',')} required /></label>
      <p className="muted">Фото хранится в этом браузере.</p>
      <ActionError error={action.error} />
      <div className="modal-actions"><button className="button button-primary" type="submit" disabled={action.busy}>Сохранить фото</button></div>
    </form>
  </Modal>
}

function ConfirmDelete({ title, close, remove }: { title: string; close: () => void; remove: () => Promise<void> }) {
  const action = useAction()
  return <Modal title={title} close={close} busy={action.busy}>
    <ActionError error={action.error} />
    <div className="modal-actions">
      <button className="button button-secondary" disabled={action.busy} onClick={close}>Отмена</button>
      <button className="button button-danger" disabled={action.busy} onClick={() => void action.run(async () => {
        await remove()
        close()
      })}>Удалить</button>
    </div>
  </Modal>
}

function PhotoFigure({ photo, compact = false }: { photo: PhotoRecord; compact?: boolean }) {
  const url = useBlobUrl(photo.image)
  return <figure className={'progress-photo' + (compact ? ' progress-photo-compact' : '')}>
    {url && <img src={url} alt={'Фото от ' + dated.format(localDate(photo.capturedOn))} loading={compact ? 'lazy' : 'eager'} />}
    <figcaption>{dated.format(localDate(photo.capturedOn))}</figcaption>
  </figure>
}

function PhotoJournal() {
  const { photos, error } = usePhotos()
  const [adding, setAdding] = useState(false)
  const [deleting, setDeleting] = useState<PhotoRecord>()
  const [selected, setSelected] = useState<string[]>([])
  const [compare, setCompare] = useState(false)
  const [view, setView] = useState<PhotoRecord>()
  const comparison = (photos ?? []).filter((photo) => selected.includes(photo.id))
    .sort((first, second) => first.capturedOn.localeCompare(second.capturedOn))

  return <section className="form-flow">
    <div className="panel-head">
      <div><h2>Фото прогресса</h2><p>Выберите два фото, чтобы сравнить их рядом.</p></div>
      <div className="card-actions">
        <button className="button button-secondary" disabled={comparison.length !== 2} onClick={() => setCompare(true)}><Images size={18} />Сравнить · {comparison.length}/2</button>
        <button className="button button-primary" onClick={() => setAdding(true)}><Camera size={18} />Добавить фото</button>
      </div>
    </div>
    {!photos ? <LoadTraining error={error} /> : !photos.length
      ? <div className="panel standalone-empty"><EmptyBlock icon={Camera} title="Фото пока нет">Добавьте первое фото с датой.</EmptyBlock></div>
      : <div className="photo-grid">
        {photos.map((photo) => {
          const checked = selected.includes(photo.id)
          return <article className={'panel photo-card' + (checked ? ' photo-selected' : '')} key={photo.id}>
            <button className="photo-open" onClick={() => setView(photo)} aria-label={'Открыть фото от ' + dated.format(localDate(photo.capturedOn))}><PhotoFigure photo={photo} compact /></button>
            <div className="photo-actions">
              <label className="checkbox-row"><input type="checkbox" checked={checked} disabled={!checked && comparison.length >= 2}
                onChange={() => setSelected((current) => checked ? current.filter((id) => id !== photo.id) : [...current.filter((id) => photos.some((item) => item.id === id)), photo.id])} />Для сравнения</label>
              <button className="icon-button danger-link" aria-label="Удалить фото" onClick={() => setDeleting(photo)}><Trash2 size={17} /></button>
            </div>
          </article>
        })}
      </div>}
    {adding && <PhotoEditor close={() => setAdding(false)} />}
    {deleting && <ConfirmDelete title="Удалить фото?" close={() => setDeleting(undefined)} remove={async () => {
      await wellnessService.removePhoto(deleting.id)
      setSelected((current) => current.filter((id) => id !== deleting.id))
    }} />}
    {view && <Modal title="Фото прогресса" close={() => setView(undefined)}><PhotoFigure photo={view} /></Modal>}
    {compare && <Modal title="Сравнение фото" close={() => setCompare(false)} className="photo-modal">
      {comparison.length === 2 ? <div className="photo-compare">{comparison.map((photo) => <PhotoFigure photo={photo} key={photo.id} />)}</div>
        : <p className="muted">Выберите два сохранённых фото.</p>}
    </Modal>}
  </section>
}

export function Measurements() {
  const { measurements, error } = useMeasurements()
  const [editing, setEditing] = useState<MeasurementRecord | 'new'>()
  const [deleting, setDeleting] = useState<MeasurementRecord>()
  const [metric, setMetric] = useState<Metric>('weightKg')
  const today = localDay(new Date())

  return <div className="content-flow">
    <section className="form-flow">
      <div className="panel-head"><div><h2>Журнал замеров</h2><p>Вес и обхваты тела по датам</p></div>
        <button className="button button-primary" onClick={() => setEditing('new')}><Plus size={18} />Добавить замер</button>
      </div>
      {!measurements ? <LoadTraining error={error} /> : <>
        {measurements.length > 0 && <div className="metric-grid">
          {metricKeys.map((key) => {
            const latest = measurements.find((item) => item.measuredOn <= today && item[key] !== undefined)
            return <button className={'panel metric-tile' + (key === metric ? ' metric-selected' : '')} key={key} type="button"
              aria-pressed={key === metric} onClick={() => setMetric(key)}>
              <span>{metrics[key].name}</span><strong>{latest?.[key] === undefined ? '—' : decimal.format(latest[key]) + ' ' + metrics[key].unit}</strong>
            </button>
          })}
        </div>}
        <DataChart title={'Динамика · ' + metrics[metric].name} unit={metrics[metric].unit}
          points={measurementSeries(measurements, metric, undefined, today)} empty="Добавьте замер, чтобы увидеть динамику." />
        {measurements.length ? <div className="form-flow">{measurements.map((record) => <article className="panel measurement-row" key={record.id}>
          <div><h3>{dated.format(localDate(record.measuredOn))}</h3><div className="tags">
            {metricKeys.flatMap((key) => record[key] === undefined ? [] : [<span className="tag" key={key}>
              {metrics[key].name} · {decimal.format(record[key])} {metrics[key].unit}
            </span>])}
          </div></div>
          <div className="card-actions">
            <button className="icon-button" aria-label="Редактировать замер" onClick={() => setEditing(record)}><Pencil size={17} /></button>
            <button className="icon-button danger-link" aria-label="Удалить замер" onClick={() => setDeleting(record)}><Trash2 size={17} /></button>
          </div>
        </article>)}</div> : <div className="panel standalone-empty"><EmptyBlock icon={Ruler} title="Замеров пока нет">В журнале появятся добавленные показатели.</EmptyBlock></div>}
      </>}
    </section>
    <PhotoJournal />
    {editing && <MeasurementEditor record={editing === 'new' ? undefined : editing} close={() => setEditing(undefined)} />}
    {deleting && <ConfirmDelete title="Удалить замер?" close={() => setDeleting(undefined)} remove={() => wellnessService.removeMeasurement(deleting.id)} />}
  </div>
}
