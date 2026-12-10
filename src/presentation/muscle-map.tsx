import { useState } from 'react'
import type { MuscleGroup } from '../domain/training'
import { muscleLabels } from './labels'

type Side = 'front' | 'back'
type Segment = { group: MuscleGroup; path: string; center?: boolean }

const figure = 'M80 8C68 8 64 18 65 29L68 38 65 46C57 48 48 48 42 54C36 58 33 67 31 77L25 100 20 115 15 141 8 153 8 163 13 165 19 158 20 167 25 168 28 157 28 145 35 125 41 109 47 96 48 112 45 127 46 145 48 161 52 181 51 197 54 221 55 244 50 252 51 257 68 257 72 252 70 243 71 223 72 206 72 191 75 175 79 150 81 150 85 175 88 191 88 206 89 223 90 243 88 252 92 257 109 257 110 252 105 244 106 221 109 197 108 181 112 161 114 145 115 127 112 112 113 96 119 109 125 125 132 145 132 157 135 168 140 167 141 158 147 165 152 163 152 153 145 141 140 115 135 100 129 77C127 67 124 58 118 54C112 48 103 48 95 46L92 38 95 29C96 18 92 8 80 8Z'

const front: Segment[] = [
  { group: 'shoulders', path: 'M44 55Q52 50 63 52Q53 61 53 73L46 79 34 76Q36 63 44 55Z' },
  { group: 'chest', path: 'M64 54Q72 53 77 56L78 78Q67 83 53 76L55 64Q58 58 64 54Z' },
  { group: 'biceps', path: 'M34 79 45 81Q47 90 41 103L30 102Q30 90 34 79Z' },
  { group: 'forearms', path: 'M29 105 40 106Q39 115 34 125L26 145 17 142 22 119Z' },
  { group: 'abs', path: 'M55 82Q66 87 78 82L78 97 56 96Z M56 99 78 100 78 112 55 110Z M55 113 78 115 77 132 62 124Z' },
  { group: 'legs', path: 'M48 132 61 127 76 136Q74 159 68 178L54 181Q48 161 48 132Z M54 189 68 186 69 204 65 241 57 241 55 214Z' },
]

const back: Segment[] = [
  { group: 'shoulders', path: 'M43 54Q50 50 59 51L61 58 51 73 35 77Q36 63 43 54Z' },
  { group: 'back', path: 'M80 43 60 53 55 69Q67 75 80 102Q93 75 105 69L100 53Z', center: true },
  { group: 'back', path: 'M52 74Q62 75 74 96L77 113 67 123 50 116 52 101Q48 89 52 74Z' },
  { group: 'triceps', path: 'M34 80 48 78Q48 88 43 102L30 102Q29 92 34 80Z' },
  { group: 'forearms', path: 'M30 106 41 106 35 123 26 145 17 142 22 119Z' },
  { group: 'legs', path: 'M48 129 65 123 78 133 77 145Q65 155 47 146Z M49 150Q62 155 75 149L68 182 55 182Q51 172 49 150Z M54 190 68 188Q72 204 66 219L65 242 57 242 54 221Z' },
]

export function MuscleMap({
  label = 'Карта мышц', initialSide = 'front', selected, color, onSelect,
}: {
  label?: string; initialSide?: Side; selected?: MuscleGroup; color: (group: MuscleGroup) => string
  onSelect?: (group: MuscleGroup) => void
}) {
  const [side, setSide] = useState<Side>(initialSide)
  const segments = side === 'front' ? front : back
  const groups = [...new Set(segments.map((segment) => segment.group))]

  return <div className="muscle-map">
    <div className="segments map-side" role="group" aria-label="Вид карты мышц">
      {(['front', 'back'] as const).map((view) => <button key={view} type="button"
        aria-pressed={view === side} onClick={() => setSide(view)}>{view === 'front' ? 'Спереди' : 'Сзади'}</button>)}
    </div>
    <svg className="muscle-figure" viewBox="0 0 160 264" role={onSelect ? 'group' : 'img'} aria-label={label + ' · ' + (side === 'front' ? 'вид спереди' : 'вид сзади')}>
      <path className="muscle-silhouette" d={figure} />
      {side === 'front' && <path d="M73 24h2m10 0h2m-11 9q4 2 8 0M68 45q12 9 24 0" stroke="#7e8a94" fill="none" strokeLinecap="round" />}
      {groups.map((group) => <g key={group} className={'muscle-area' + (selected === group ? ' muscle-selected' : '')}
        fill={color(group)} role={onSelect ? 'button' : undefined} tabIndex={onSelect ? 0 : undefined}
        aria-label={onSelect ? muscleLabels[group] : undefined} aria-pressed={onSelect ? selected === group : undefined}
        onClick={onSelect ? () => onSelect(group) : undefined}
        onKeyDown={onSelect ? (event) => {
          if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); onSelect(group) }
        } : undefined}>
        {segments.filter((part) => part.group === group).map(({ path, center }) =>
          <g key={path}><path d={path} />{!center && <path d={path} transform="translate(160 0) scale(-1 1)" />}</g>)}
      </g>)}
    </svg>
  </div>
}

export function muscleIntensity(fraction: number) {
  if (fraction <= 0) return '#515b66'
  if (fraction <= .25) return '#47684c'
  if (fraction <= .5) return '#638a52'
  if (fraction <= .75) return '#88ba57'
  return '#B5F268'
}
