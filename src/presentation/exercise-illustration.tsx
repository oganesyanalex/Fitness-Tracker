import { useEffect, useState } from 'react'
import { ImageOff } from 'lucide-react'
import { exercisePoses } from '../data/exercise-poses'
import type { ExerciseRecord } from '../domain/training'

const apparatus: Record<string, string> = {
  flat: 'M19 61H79 M30 62V91 M72 62V91',
  incline: 'M33 39L66 73H88 M56 61V91 M82 74V91',
  raised: 'M77 64H104 M81 64V92 M101 64V92',
  seat: 'M36 69H70 M43 69V92 M41 69V40',
  parallel: 'M32 61H80 M36 61V93 M76 61V93',
  overbar: 'M23 12H91 M24 12V91 M90 12V91',
  'high-cable': 'M71 11H91V93H67 M36 70H61 M42 70V92',
  'low-cable': 'M94 42V92H13 M22 74H40 M86 79L96 72',
  'row-bench': 'M35 78H100 M41 78V93 M92 78V93',
  extension: 'M48 55L66 45 M61 50L78 91 M58 91H98 M90 78L99 85',
  'left-bench': 'M7 65H27 M9 65V92 M25 65V92',
  'press-machine': 'M17 37L46 76H65 M18 91H107 M48 76V91 M81 49L97 28',
  step: 'M53 92V87H82V92',
  preacher: 'M34 68H50 M40 68V91 M47 43L73 62 M60 54V91',
  'mid-cable': 'M98 23V92H86',
}

function Pose({ data, support, equipment }: { data: string; support?: string; equipment: string }) {
  const coordinates = data.split(' ').map(Number)
  const [hx, hy, sx, sy, px, py, kx, ky, fx, fy, ex, ey, wx, wy, k2x, k2y, f2x, f2y, e2x, e2y, w2x, w2y] = coordinates as [
    number, number, number, number, number, number, number, number, number, number, number, number, number, number,
    number?, number?, number?, number?, number?, number?, number?, number?,
  ]
  const legs = [px, py, kx, ky, fx, fy].join(' ')
  const arms = [sx, sy, ex, ey, wx, wy].join(' ')
  const supportPath = support && apparatus[support]
  const cable = support === 'high-cable' ? [73, 11] : support === 'mid-cable' ? [98, 23]
    : support === 'low-cable' ? [95, 58] : support === 'low-band' ? [93, 54]
      : support === 'foot-band' ? [fx, fy] : undefined
  const weights = equipment === 'dumbbell' || equipment === 'barbell' || equipment === 'kettlebell'
  const barbell = equipment === 'barbell'
  const grip = barbell ? 14 : 8
  const plate = barbell ? 11 : 6

  return <svg viewBox="0 0 120 102" className="exercise-pose" aria-hidden="true">
    <path d="M8 94H112" stroke="#3e4953" />
    {supportPath && <path d={supportPath} fill="none" stroke="#637584" strokeWidth="3" strokeLinecap="round" />}
    {cable && <line x1={cable[0]} y1={cable[1]} x2={wx} y2={wy} stroke="#a7c894" strokeWidth="1.7" />}
    <g fill="none" strokeLinecap="round" strokeLinejoin="round">
      <polyline points={k2x === undefined ? legs : [px, py, k2x, k2y, f2x, f2y].join(' ')} transform={k2x === undefined ? 'translate(-4 -2)' : undefined} stroke="#688076" strokeWidth="5" />
      <polyline points={e2x === undefined ? arms : [sx, sy, e2x, e2y, w2x, w2y].join(' ')} transform={e2x === undefined ? 'translate(-4 -2)' : undefined} stroke="#688076" strokeWidth="4.5" />
      <line x1={sx} y1={sy} x2={px} y2={py} stroke="#8bb77e" strokeWidth="11" />
      <polyline points={legs} stroke="#c4d1c7" strokeWidth="6.5" />
      <polyline points={arms} stroke="#d8e8db" strokeWidth="5.5" />
      <line x1={fx} y1={fy} x2={fx + 6} y2={fy} stroke="#c4d1c7" strokeWidth="5" />
    </g>
    <circle cx={hx} cy={hy} r="7" fill="#d8e8db" />
    <circle cx={sx} cy={sy} r="4" fill="#b5f268" />
    {weights && <g stroke="#b5f268" strokeWidth="2.7" strokeLinecap="round">
      {equipment === 'kettlebell'
        ? <><circle cx={wx} cy={wy + 7} r="4.5" fill="#b5f268" /><path d={'M' + (wx - 3) + ' ' + (wy + 5) + 'v-5h6v5'} fill="none" /></>
        : <><line x1={wx - grip} y1={wy} x2={wx + grip} y2={wy} />
          <line x1={wx - plate} y1={wy - 5} x2={wx - plate} y2={wy + 5} />
          <line x1={wx + plate} y1={wy - 5} x2={wx + plate} y2={wy + 5} /></>}
    </g>}
  </svg>
}

function LocalIllustration({ blob, name }: { blob: Blob; name: string }) {
  const [url, setUrl] = useState('')
  useEffect(() => {
    const next = URL.createObjectURL(blob)
    setUrl(next)
    return () => URL.revokeObjectURL(next)
  }, [blob])
  return url && <img className="exercise-local-image" src={url} alt={'Иллюстрация упражнения «' + name + '»'} />
}

export function ExerciseIllustration({ exercise, compact = false }: { exercise: ExerciseRecord; compact?: boolean }) {
  if (exercise.illustrationBlob) return <LocalIllustration blob={exercise.illustrationBlob} name={exercise.name} />
  const poses = exercise.illustration && exercisePoses[exercise.illustration]
  if (!poses) return <div className="illustration-empty"><ImageOff size={19} /> Без иллюстрации</div>
  const [start, finish, support] = poses
  return <div className="exercise-illustration" role="img" aria-label={exercise.name + ': начальное и конечное положение'}>
    <div><Pose data={start} support={support} equipment={exercise.equipment} />{!compact && <span>Начало</span>}</div>
    <div><Pose data={finish} support={support} equipment={exercise.equipment} />{!compact && <span>Движение</span>}</div>
  </div>
}
