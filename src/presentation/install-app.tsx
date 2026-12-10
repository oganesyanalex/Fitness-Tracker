import { useEffect, useState } from 'react'
import { Check, Download, Smartphone } from 'lucide-react'
import { IconTile } from './components'

interface InstallPrompt extends Event {
  prompt(): Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

function isStandalone() {
  const device = navigator as Navigator & { standalone?: boolean }
  return matchMedia('(display-mode: standalone)').matches || device.standalone === true
}

export function useAppInstall() {
  const [prompt, setPrompt] = useState<InstallPrompt>()
  const [installed, setInstalled] = useState(isStandalone)

  useEffect(() => {
    function ready(event: Event) {
      const install = event as InstallPrompt
      if (typeof install.prompt === 'function') {
        event.preventDefault()
        setPrompt(install)
      }
    }

    function done() {
      setInstalled(true)
      setPrompt(undefined)
    }

    window.addEventListener('beforeinstallprompt', ready)
    window.addEventListener('appinstalled', done)
    return () => {
      window.removeEventListener('beforeinstallprompt', ready)
      window.removeEventListener('appinstalled', done)
    }
  }, [])

  async function request() {
    if (!prompt) return false
    setPrompt(undefined)
    try {
      await prompt.prompt()
      const { outcome } = await prompt.userChoice
      if (outcome === 'accepted') setInstalled(true)
      return outcome === 'accepted'
    } catch {
      return false
    }
  }

  return { available: Boolean(prompt), installed, request }
}

export type AppInstall = ReturnType<typeof useAppInstall>

export function InstallPanel({ install }: { install: AppInstall }) {
  const [help, setHelp] = useState(false)

  return <section className="panel form-panel">
    <div className="panel-head"><h2>Приложение на устройстве</h2><IconTile icon={Smartphone} /></div>
    {install.installed ? <p className="feedback success"><Check size={17} />Fitness Tracker установлен</p>
      : install.available && <button className="button button-primary" onClick={() => void install.request().then((accepted) => setHelp(!accepted))}>
        <Download size={18} />Установить Fitness Tracker
      </button>}
    <details className="install-help" open={help} onToggle={(event) => setHelp(event.currentTarget.open)}>
      <summary>Как добавить на главный экран</summary>
      <p><strong>iPhone · Safari.</strong> Откройте Fitness Tracker в Safari и нажмите «Поделиться». Если кнопка скрыта, откройте меню страницы.
        Прокрутите список и выберите «На экран „Домой“». Если пункта нет, добавьте его через «Редактировать действия».
        Включите «Открыть как веб-приложение», если есть такой переключатель, и нажмите «Добавить».</p>
      <p><strong>Android · Chrome.</strong> В меню браузера выберите «Добавить на главный экран».</p>
      <p><strong>Windows · Edge.</strong> В меню браузера откройте «Приложения» и выберите установку сайта.</p>
    </details>
  </section>
}
