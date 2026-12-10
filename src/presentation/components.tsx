import { useEffect, useId, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { ArrowLeft, ArrowRight, UserRound, X, Zap } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { Link } from 'react-router'
import { brand } from './labels'

export function Brand() {
  return <Link className="brand" to="/">
    <span className="brand-mark"><Zap size={22} fill="currentColor" aria-hidden="true" /></span>
    <span>{brand}</span>
  </Link>
}

export function Avatar({ name, image, size = 'small' }: { name: string; image?: Blob; size?: 'small' | 'large' }) {
  const [preview, setPreview] = useState<{ source: Blob; url: string }>()

  useEffect(() => {
    if (!image) return
    const url = URL.createObjectURL(image)
    setPreview({ source: image, url })
    return () => URL.revokeObjectURL(url)
  }, [image])

  return <span className={'avatar avatar-' + size} aria-hidden="true">
    {preview && preview.source === image
      ? <img src={preview.url} alt="" />
      : name ? Array.from(name)[0]?.toLocaleUpperCase('ru-RU') : <UserRound size={size === 'large' ? 30 : 17} />}
  </span>
}

export function IconTile({ icon: Icon, accent = false }: { icon: LucideIcon; accent?: boolean }) {
  return <span className={accent ? 'icon-tile icon-tile-accent' : 'icon-tile'}><Icon size={19} aria-hidden="true" /></span>
}

export function Modal({
  title, close, children, busy = false, className = '',
}: { title: string; close: () => void; children: ReactNode; busy?: boolean; className?: string }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const id = useId()

  useEffect(() => {
    const element = dialog.current
    element?.showModal()
    return () => element?.close()
  }, [])

  return <dialog
    ref={dialog}
    className={'modal ' + className}
    aria-labelledby={id}
    onCancel={(event) => { event.preventDefault(); if (!busy) close() }}
    onClick={(event) => {
      const box = event.currentTarget.getBoundingClientRect()
      const outside = event.clientX < box.left || event.clientX > box.right
        || event.clientY < box.top || event.clientY > box.bottom
      if (event.target === event.currentTarget && outside && !busy) close()
    }}
  >
    <div className="modal-head">
      <h2 id={id}>{title}</h2>
      <button type="button" className="icon-button" aria-label="Закрыть" disabled={busy} onClick={close}>
        <X size={20} aria-hidden="true" />
      </button>
    </div>
    {children}
  </dialog>
}

export function EmptyBlock({ icon, title, children }: { icon: LucideIcon; title: string; children: ReactNode }) {
  return <div className="empty-block">
    <IconTile icon={icon} />
    <div><h3>{title}</h3><p>{children}</p></div>
  </div>
}

export function SectionPlaceholder({
  title, description, icon, emptyTitle, detail, children,
}: { title: string; description: string; icon: LucideIcon; emptyTitle: string; detail: string; children?: ReactNode }) {
  return <div className="content-flow">
    <header className="page-heading"><h1>{title}</h1><p>{description}</p></header>
    <section className="panel standalone-empty">
      <EmptyBlock icon={icon} title={emptyTitle}>{detail}</EmptyBlock>
      <div className="card-actions">{children}<Link className="button button-secondary" to="/"><ArrowLeft size={17} /> На главную</Link></div>
    </section>
  </div>
}

export function SectionLink({ to, children }: { to: string; children: ReactNode }) {
  return <Link to={to} className="section-link">{children}<ArrowRight size={15} aria-hidden="true" /></Link>
}

export function errorText(error: unknown, fallback: string) {
  if (error instanceof Error && error.name === 'Error') return error.message
  return fallback
}
