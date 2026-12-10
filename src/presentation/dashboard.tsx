import { lazy, Suspense } from 'react'
import { Link } from 'react-router'
import type { DraftRecord } from '../domain/training-session'
import { Activity, ArrowRight, CalendarDays, Dumbbell, Layers3, Plus, Scale, Target, Trophy } from 'lucide-react'
import type { DashboardStats } from '../application/progress-analyzer'
import type { UserProfile } from '../domain/profile'
import { EmptyBlock, IconTile, SectionLink } from './components'
import { decimal, longDate, muscleLabels, shortDate, signedDecimal } from './labels'

const ActivityChart = lazy(() => import('./activity-chart'))
const dayLabels = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс']

export function Dashboard({
  profile, stats, draft, start, openQuestionnaire,
}: { profile: UserProfile; stats: DashboardStats; draft?: DraftRecord; start: () => void; openQuestionnaire: () => void }) {
  const progress = Math.min(100, Math.round(100 * stats.totalThisWeek / profile.weeklyTarget))
  const hasAnswers = Boolean(profile.questionnaire)
  const first = stats.week[0]
  const last = stats.week.at(-1)
  const today = stats.week.find((day) => day.today)
  const latestWorkout = stats.latestWorkout
  const record = stats.latestRecord

  return <div className="content-flow dashboard">
    <header className="page-heading dashboard-heading">
      <div><h1>{profile.name ? 'Привет, ' + profile.name + '!' : 'Привет!'}</h1><p>Твой дневник тренировок</p></div>
      {today && <span className="date-chip"><CalendarDays size={16} />{longDate.format(today.date)}</span>}
    </header>

    <section className="hero" aria-labelledby="hero-title">
      <div className="hero-photo" />
      <div className="hero-content">
        <h2 id="hero-title">Твоя форма.<br /><span>Твой темп.</span></h2>
        <p>{draft ? draft.workout.name : hasAnswers || profile.onboarding === 'skipped'
          ? 'Твоя цель на неделю уже в дневнике.' : 'Задай недельную цель в короткой анкете.'}</p>
        <div className="hero-actions">
          {draft ? <Link className="button button-primary" to="/workout"><ArrowRight size={20} />Продолжить тренировку</Link>
            : <button className="button button-primary" onClick={start}><Plus size={21} />Начать тренировку</button>}
          {profile.onboarding === 'pending' && <button className="button button-hero" onClick={openQuestionnaire}>Заполнить анкету<ArrowRight size={17} /></button>}
        </div>
      </div>
    </section>

    <div className="stat-grid">
      <section className="panel stat">
        <div className="stat-head"><IconTile icon={Target} accent /><h2>Цель на неделю</h2></div>
        <div className="stat-value">{stats.totalThisWeek}<span className="stat-unit">/ {profile.weeklyTarget} трен.</span></div>
        <div className="goal-row">
          <progress className="goal-progress" max={100} value={progress} aria-label="Выполнение недельной цели" />
          <span>{progress}%</span>
        </div>
      </section>
      <section className="panel stat">
        <div className="stat-head"><IconTile icon={Trophy} /><h2>Последний рекорд</h2></div>
        <div className="stat-value">{record ? <>{decimal.format(record.weightKg)} <span className="stat-unit">кг</span></> : '—'}</div>
        <p>{record ? record.exercise : 'Пока нет рекордов'}</p>
      </section>
      <section className="panel stat">
        <div className="stat-head"><IconTile icon={Scale} /><h2>Вес тела</h2></div>
        <div className="stat-value">{stats.weightKg === undefined ? '—' : <>{decimal.format(stats.weightKg)} <span className="stat-unit">кг</span></>}</div>
        <p>{stats.weightDifference !== undefined
          ? signedDecimal.format(stats.weightDifference) + ' кг к прошлому замеру'
          : stats.weightKg === undefined ? 'Пока нет замеров' : 'Первый замер'}</p>
      </section>
    </div>

    <div className="dashboard-grid">
      <section className="panel activity-panel">
        <div className="panel-head"><div>
          <h2>Активность недели</h2>
          {first && last && <p>{shortDate.format(first.date)} — {shortDate.format(last.date)}</p>}
        </div><IconTile icon={Activity} /></div>
        {stats.totalThisWeek > 0
          ? <Suspense fallback={<div className="chart-empty">Загружаем график…</div>}><ActivityChart week={stats.week} /></Suspense>
          : <div className="week-empty">
            <div className="chart-empty"><Activity size={22} aria-hidden="true" /><span>На этой неделе пока нет тренировок</span></div>
            <ul className="week-days" aria-label="Дни недели">
              {stats.week.map((day, index) => <li key={day.date.valueOf()} className={day.today ? 'today' : ''} aria-current={day.today ? 'date' : undefined}>
                <span className="day-mark" /><span>{dayLabels[index]}</span>
              </li>)}
            </ul>
          </div>}
      </section>
      <div className="detail-stack">
        <section className="panel detail-panel">
          <div className="panel-head"><h2>Последняя тренировка</h2><SectionLink to="/history">История</SectionLink></div>
          {latestWorkout?.finishedAt
            ? <div className="empty-block"><IconTile icon={Dumbbell} accent /><div><h3>{latestWorkout.name}</h3>
              <p>{shortDate.format(new Date(latestWorkout.finishedAt))} · {latestWorkout.durationMinutes} мин · {latestWorkout.setCount} подх.</p>
            </div></div>
            : <EmptyBlock icon={Dumbbell} title="История пуста">Здесь появится последняя завершённая тренировка.</EmptyBlock>}
        </section>
        <section className="panel detail-panel">
          <div className="panel-head"><h2>Мышечные группы</h2><SectionLink to="/progress">Прогресс</SectionLink></div>
          {stats.muscles.length
            ? <ul className="muscles">{stats.muscles.map(([muscle, count]) => <li key={muscle}>{muscleLabels[muscle]} <strong>{count}</strong></li>)}</ul>
            : <EmptyBlock icon={Layers3} title="Пока без нагрузки">Группы мышц появятся после тренировки.</EmptyBlock>}
        </section>
      </div>
    </div>
  </div>
}
