import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'
import '@fontsource-variable/inter'
import './styles.css'
import './training.css'
import './analytics.css'
import { App } from './presentation/app'

const root = document.getElementById('root')
if (!root) throw new Error('Не найден контейнер приложения.')

createRoot(root).render(
  <StrictMode><BrowserRouter><App /></BrowserRouter></StrictMode>,
)
