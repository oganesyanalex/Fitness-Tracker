import { lazy, Suspense, useEffect, useState } from 'react'
import { BarChart3, CalendarDays, ChevronRight, House, Plus, UserRound } from 'lucide-react'
import { Link, NavLink, Route, Routes, useLocation } from 'react-router'
import { profileService, workoutManager } from '../infrastructure/services'
import type { UserProfile } from '../domain/profile'
import { Avatar, Brand, SectionPlaceholder } from './components'
import { DashboardRoute } from './dashboard-route'
import { RouteError } from './route-error'
import { useMobileViewport } from './mobile-viewport'
import { useAppInstall } from './install-app'
import type { DraftRecord } from '../domain/training-session'
import { StartWorkoutModal } from './start-workout'
import { LoadTraining } from './training-ui'
import { QuestionnaireModal } from './questionnaire'

const CatalogPage = lazy(() => import('./catalog').then(({ CatalogPage }) => ({ default: CatalogPage })))
const ProgramsPage = lazy(() => import('./programs').then(({ ProgramsPage }) => ({ default: ProgramsPage })))
const ProgramEditor = lazy(() => import('./programs').then(({ ProgramEditor }) => ({ default: ProgramEditor })))
const WorkoutPage = lazy(() => import('./workout-page').then(({ WorkoutPage }) => ({ default: WorkoutPage })))
const HistoryPage = lazy(() => import('./history').then(({ HistoryPage }) => ({ default: HistoryPage })))
const ProfilePage = lazy(() => import('./profile-page').then(({ ProfilePage }) => ({ default: ProfilePage })))
const CalendarPage = lazy(() => import('./calendar-page'))
const ProgressPage = lazy(() => import('./progress-page'))

const sections = [
  { path: '/', label: 'Главная', icon: House },
  { path: '/calendar', label: 'Календарь', icon: CalendarDays },
  { path: '/progress', label: 'Прогресс', icon: BarChart3 },
  { path: '/profile', label: 'Профиль', icon: UserRound },
]

const trainingSections: Record<string, string> = {
  exercises: 'Каталог упражнений', programs: 'Программы', workout: 'Тренировка', history: 'История тренировок',
}

type LoadState =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; profile: UserProfile }

function NavigationLink({ item }: { item: typeof sections[number] }) {
  const Icon = item.icon
  return <NavLink to={item.path} end className={({ isActive }) => isActive ? 'nav-link active' : 'nav-link'}>
    <Icon size={20} aria-hidden="true" /><span>{item.label}</span>
  </NavLink>
}

export function App() {
  useMobileViewport()
  const install = useAppInstall()
  const location = useLocation()
  const current = sections.find((section) => section.path === location.pathname)
  const [state, setState] = useState<LoadState>({ status: 'loading' })
  const [revision, setRevision] = useState(0)
  const [dialog, setDialog] = useState<'survey' | 'start'>()
  const [draft, setDraft] = useState<DraftRecord>()
  const [draftReady, setDraftReady] = useState(false)
  const [draftError, setDraftError] = useState(false)
  const [draftAttempt, setDraftAttempt] = useState(0)
  const [selectedProgram, setSelectedProgram] = useState<string>()
  const profile = state.status === 'ready' ? state.profile : undefined

  useEffect(() => {
    let active = true
    async function load() {
      try {
        const loadedProfile = await profileService.read()
        if (active) {
          setState({ status: 'ready', profile: loadedProfile })
        }
      } catch {
        if (active) setState({ status: 'error' })
      }
    }
    void load()
    return () => { active = false }
  }, [revision])

  useEffect(() => workoutManager.watchDraft((next) => {
    setDraft(next)
    setDraftReady(true)
    setDraftError(false)
  }, () => setDraftError(true)), [draftAttempt])

  useEffect(() => {
    document.documentElement.scrollTop = 0
  }, [location.pathname])

  const openStart = () => {
    setSelectedProgram(undefined)
    setDialog('start')
  }
  const startProgram = (id: string) => {
    setSelectedProgram(id)
    setDialog('start')
  }
  const openQuestionnaire = () => setDialog('survey')
  const closeDialog = () => setDialog(undefined)
  const updateProfile = (next: UserProfile) => {
    setState((currentState) => currentState.status === 'ready' ? { ...currentState, profile: next } : currentState)
  }

  return <div className="app-shell">
    <a href="#main" className="skip-link">К содержанию</a>
    <aside className="sidebar">
      <Brand />
      <nav aria-label="Основные разделы">
        {sections.map((item) => <NavigationLink key={item.path} item={item} />)}
      </nav>
      <button className="button button-primary sidebar-start" onClick={openStart}><Plus size={21} />Начать тренировку</button>
      <Link className="sidebar-profile" to="/profile">
        <Avatar name={profile?.name ?? ''} image={profile?.avatar} />
        <span><strong>{profile?.name || 'Мой профиль'}</strong><small>Личный дневник</small></span>
        <ChevronRight size={16} aria-hidden="true" />
      </Link>
    </aside>

    <div className="workspace">
      <header className="topbar">
        <div className="mobile-brand"><Brand /></div>
        <div className="breadcrumb"><Link to="/">Дневник</Link><ChevronRight size={14} /><span>{current?.label ?? trainingSections[location.pathname.split('/')[1] ?? ''] ?? 'Страница'}</span></div>
        <Link className="header-profile" to="/profile" aria-label="Открыть профиль">
          <Avatar name={profile?.name ?? ''} image={profile?.avatar} />
        </Link>
      </header>
      <main id="main" className="main" tabIndex={-1}>
        {state.status === 'loading' && <div className="panel load-state" role="status">Открываем дневник…</div>}
        {state.status === 'error' && <div className="panel load-state" role="alert">
          <h1>Не удалось открыть дневник</h1><p>Проверьте, что браузер разрешает локальное хранилище.</p>
          <button className="button button-primary" onClick={() => { setState({ status: 'loading' }); setRevision((currentValue) => currentValue + 1) }}>Повторить</button>
        </div>}
        {state.status === 'ready' && <RouteError key={location.pathname}><Suspense fallback={<LoadTraining />}><Routes>
          <Route index element={<DashboardRoute profile={state.profile} draft={draft} start={openStart} openQuestionnaire={openQuestionnaire} />} />
          <Route path="calendar" element={<CalendarPage draft={draft} />} />
          <Route path="progress" element={<ProgressPage />} />
          <Route path="profile" element={<ProfilePage profile={state.profile} install={install} openQuestionnaire={openQuestionnaire}
            saveIdentity={async (name, avatar) => updateProfile(await profileService.updateIdentity(name, avatar))} />} />
          <Route path="exercises" element={<CatalogPage draft={draft} />} />
          <Route path="programs" element={<ProgramsPage answers={profile?.questionnaire} start={startProgram} />} />
          <Route path="programs/new" element={<ProgramEditor />} />
          <Route path="programs/:programId" element={<ProgramEditor />} />
          <Route path="workout" element={draftError ? <section className="panel load-state">
            <p role="alert">Не удалось восстановить тренировку.</p>
            <button className="button button-primary" onClick={() => {
              setDraftError(false)
              setDraftReady(false)
              setDraftAttempt((value) => value + 1)
            }}>Повторить</button>
          </section> : draftReady ? <WorkoutPage draft={draft} /> : <LoadTraining />} />
          <Route path="history" element={<HistoryPage draft={draft} />} />
          <Route path="history/:workoutId" element={<HistoryPage draft={draft} />} />
          <Route path="*" element={<SectionPlaceholder title="Страница не найдена" description="Откройте нужный раздел через навигацию."
            icon={House} emptyTitle="Вернуться в дневник" detail="Главная доступна по кнопке ниже." />} />
        </Routes></Suspense></RouteError>}
      </main>
    </div>

    <nav className="bottom-nav" aria-label="Основные разделы">
      {sections.slice(0, 2).map((item) => <NavigationLink key={item.path} item={item} />)}
      <button className="mobile-start" onClick={openStart} aria-label="Начать тренировку"><Plus size={29} strokeWidth={2.5} /></button>
      {sections.slice(2).map((item) => <NavigationLink key={item.path} item={item} />)}
    </nav>

    {dialog === 'survey' && profile && <QuestionnaireModal answers={profile.questionnaire} allowSkip={profile.onboarding === 'pending'}
      close={closeDialog} save={async (answers) => updateProfile(await profileService.saveQuestionnaire(answers))}
      skip={async () => updateProfile(await profileService.skipQuestionnaire())}
      reset={async () => updateProfile(await profileService.resetQuestionnaire())} />}
    {dialog === 'start' && <StartWorkoutModal draft={draft} selectedProgram={selectedProgram} limitations={profile?.questionnaire?.limitations} close={closeDialog} />}
  </div>
}
