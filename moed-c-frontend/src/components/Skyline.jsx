import { useState } from 'react'
import { format, formatCredits, getStats, isIncluded, isJudaic, PASS_MARK, readGrade, simulate } from '../lib/grades'
import { useLanguage } from '../lib/i18n'

const BASE = 'absolute inset-x-0 bottom-0 rounded-t-md'

function Block({ course, real, index, onPoint, onPick }) {
  const { t } = useLanguage()
  const grade = readGrade(course.grade)
  const before = readGrade(real.grade)
  const isSimulated = course !== real
  const label = { none: t.noGrade, pass: t.pass, number: String(grade.value) }[grade.kind]
  const text = `${course.course_name}, ${label}, ${formatCredits(course.credits)} ${t.credits}`

  let color = 'bg-lilac'
  if (isSimulated) color = 'bg-marker'
  else if (grade.value < PASS_MARK) color = 'bg-[#FF6B6B]'

  return (
    <button
      type="button" aria-label={text} onClick={onPick}
      onPointerEnter={() => onPoint(text)} onPointerLeave={() => onPoint(null)}
      onFocus={() => onPoint(text)} onBlur={() => onPoint(null)}
      style={{ flexGrow: course.credits, '--delay': `${index * 35}ms` }}
      className="group relative h-full min-w-0 basis-0 focus:outline-none"
    >
      {grade.kind === 'number' ? (
        <span className="grow absolute inset-0">
          <span
            className={`${BASE} ${color} group-hover:brightness-110 group-focus-visible:ring-2 group-focus-visible:ring-white`}
            style={{ height: `${Math.max(grade.value, 1.5)}%`, transition: 'height 0.5s var(--spring), background-color 0.3s' }}
          />
        </span>
      ) : (
        <span
          className={`${BASE} rise top-0 grid place-items-end justify-center overflow-hidden pb-2 text-sm font-semibold text-lilac
            group-hover:bg-plum group-focus-visible:ring-2 group-focus-visible:ring-white
            ${grade.kind === 'pass' ? 'bg-plum/70' : 'border-2 border-b-0 border-dashed border-lilac/40'}`}
        >
          {grade.kind === 'pass' ? '✓' : '?'}
        </span>
      )}
      {isSimulated && before.kind === 'number' && (
        <span className="absolute inset-x-0 h-0.5 bg-white mix-blend-difference" style={{ bottom: `${before.value}%` }} />
      )}
    </button>
  )
}

/** The courses of a year: width is credits, height is the grade, so the area is their weight in the average. */
export default function Skyline({ semesters, possible, onPick }) {
  const { t } = useLanguage()
  const [pointed, setPointed] = useState(null)

  const groups = semesters
    .map(([name, list]) => [name, list.filter((c) => isIncluded(c) && !isJudaic(c) && c.credits > 0)])
    .filter(([, list]) => list.length > 0)
  if (groups.length === 0) return null

  const shown = groups.map(([name, list]) => [name, list, simulate(list, possible ?? {})])
  const { average } = getStats(shown.flatMap(([, , list]) => list))
  const total = (list) => list.reduce((sum, c) => sum + c.credits, 0)
  // Blocks keep rising one after the other from one semester to the next.
  const offsets = groups.map((_, i) => groups.slice(0, i).reduce((sum, [, list]) => sum + list.length, 0))

  return (
    <figure>
      <div className="relative flex h-44 gap-3 border-b-2 border-lilac/50 sm:h-60 sm:gap-5">
        {shown.map(([name, real, list], group) => (
          <div key={name} className="flex h-full min-w-0 basis-0 gap-0.5" style={{ flexGrow: total(real) }}>
            {list.map((course, i) => (
              <Block
                key={course.id} course={course} real={real[i]} index={offsets[group] + i}
                onPoint={setPointed} onPick={() => onPick(course.id)}
              />
            ))}
          </div>
        ))}
        {average !== null && (
          <div className="pointer-events-none absolute inset-x-0 border-t-2 border-dashed border-white" style={{ bottom: `${average}%`, transition: 'bottom 0.6s var(--glide)' }}>
            <span className="absolute bottom-1 end-0 rounded-md bg-night px-1.5 text-sm font-semibold text-white">
              {t.yearAverage} <span className="tabular-nums">{format(average)}</span>
            </span>
          </div>
        )}
      </div>
      <div className="mt-2 flex gap-3 text-sm font-medium text-lilac sm:gap-5" aria-hidden="true">
        {groups.map(([name, list]) => (
          <span key={name} className="min-w-0 basis-0 leading-tight" style={{ flexGrow: total(list) }}>{t.semesters[name] ?? (name || t.other)}</span>
        ))}
      </div>
      <figcaption className="mt-3 min-h-10 text-sm text-white/80">
        {pointed ? <bdi className="font-semibold text-white">{pointed}</bdi> : t.chartHelp}
      </figcaption>
    </figure>
  )
}
