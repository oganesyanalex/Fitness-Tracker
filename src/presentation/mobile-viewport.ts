import { useEffect } from 'react'

export function useMobileViewport() {
  useEffect(() => {
    const viewport = window.visualViewport
    if (!viewport) return
    const root = document.documentElement
    let width = viewport.width
    let openHeight = viewport.height

    function update() {
      if (!viewport) return
      const active = document.activeElement
      const editing = active instanceof HTMLElement && active.matches(
        'textarea, input:not([type=button], [type=submit], [type=radio], [type=checkbox], [type=file], [type=date])',
      )
      if (Math.abs(viewport.width - width) > 20) {
        width = viewport.width
        openHeight = viewport.height
      }
      if (!editing) openHeight = viewport.height
      const keyboard = editing && viewport.scale < 1.05 && Math.max(openHeight, window.innerHeight) - viewport.height > 115
      root.toggleAttribute('data-keyboard', keyboard)
      if (keyboard) {
        root.style.setProperty('--keyboard-height', Math.floor(viewport.height) + 'px')
        root.style.setProperty('--keyboard-top', Math.floor(viewport.offsetTop) + 'px')
      }
    }

    let frame = 0
    const afterFocusChange = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(update)
    }
    viewport.addEventListener('resize', update)
    viewport.addEventListener('scroll', update)
    document.addEventListener('focusin', afterFocusChange)
    document.addEventListener('focusout', afterFocusChange)
    return () => {
      cancelAnimationFrame(frame)
      viewport.removeEventListener('resize', update)
      viewport.removeEventListener('scroll', update)
      document.removeEventListener('focusin', afterFocusChange)
      document.removeEventListener('focusout', afterFocusChange)
      root.removeAttribute('data-keyboard')
      root.style.removeProperty('--keyboard-height')
      root.style.removeProperty('--keyboard-top')
    }
  }, [])
}
