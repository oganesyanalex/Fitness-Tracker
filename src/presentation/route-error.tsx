import { Component } from 'react'
import type { ReactNode } from 'react'
import { RotateCcw } from 'lucide-react'

export class RouteError extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() { return { failed: true } }

  render() {
    if (!this.state.failed) return this.props.children
    return <section className="panel load-state" role="alert">
      <h1>Не удалось открыть раздел</h1>
      <p>Обновите страницу и попробуйте снова.</p>
      <button className="button button-primary" onClick={() => window.location.reload()}><RotateCcw size={17} />Обновить страницу</button>
    </section>
  }
}
