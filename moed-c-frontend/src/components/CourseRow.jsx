import { formatCredits, isIncluded, isJudaic, isValidGrade, PASS_MARK, readGrade } from '../lib/grades'
import { useLanguage } from '../lib/i18n'

const EXCELLENT = 95
const SLIDER_START = 75

/** The grade as a teacher marks it: a red circle for a failure, highlighter for an excellent one. */
function Mark({ grade, delay }) {
  const { t } = useLanguage()
  if (grade.kind === 'none') return <span className="text-sm text-night/70">{t.noGrade}</span>
  if (grade.kind === 'pass') return <span className="font-semibold text-violet">{t.pass}</span>

  const isFailed = grade.value < PASS_MARK
  return (
    <span className={`relative text-2xl font-bold tabular-nums ${isFailed ? 'text-pen' : ''}`}>
      {isFailed && (
        <>
          <svg viewBox="0 0 100 60" preserveAspectRatio="none" aria-hidden="true" className="absolute -inset-x-3 -inset-y-1 h-[calc(100%+0.5rem)] w-[calc(100%+1.5rem)] overflow-visible">
            <path
              d="M70 6C38-3 5 8 5 31s34 27 58 23 36-24 27-37S52 1 30 9" pathLength="100" strokeDasharray="100 100"
              fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" vectorEffect="non-scaling-stroke" className="draw"
            />
          </svg>
          <span className="sr-only">{t.failed} </span>
        </>
      )}
      <span className={grade.value >= EXCELLENT ? 'stroke stroke-marker' : ''} style={{ '--delay': delay }}>{grade.value}</span>
    </span>
  )
}

export default function CourseRow({ course, index, isSimulating, isLocked, simulatedGrade, onSimulate, onEdit, onToggle }) {
  const { t } = useLanguage()
  const grade = readGrade(course.grade)
  const typed = readGrade(simulatedGrade)
  const included = isIncluded(course)
  const position = [typed, grade].find((g) => g.kind === 'number')?.value ?? SLIDER_START

  return (
    <li id={`course-${course.id}`} className="rise flex scroll-mt-24 items-center gap-3 rounded-xl px-2 py-2 sm:px-3" style={{ '--delay': `${index * 40}ms` }}>
      {!isSimulating && (
        <label className="-ms-2 grid h-11 w-9 shrink-0 cursor-pointer place-items-center">
          <input
            type="checkbox" checked={included} disabled={isLocked} onChange={onToggle} title={t.include}
            aria-label={`${t.include}: ${course.course_name}`} className="h-5 w-5 cursor-pointer accent-violet"
          />
        </label>
      )}
      <div className={`min-w-0 flex-1 py-1 transition-opacity ${included ? '' : 'line-through opacity-60'}`}>
        <span className="block font-medium leading-snug"><bdi>{course.course_name}</bdi></span>
        <span className="text-sm text-night/70">
          {isJudaic(course) ? t.judaicCount : `${formatCredits(course.credits)} ${t.credits}`}
        </span>
        {isSimulating && included && (
          <input
            type="range" min="0" max="100" value={position} onChange={(e) => onSimulate(e.target.value)}
            aria-label={`${t.slide}: ${course.course_name}`} className="slider block max-w-md"
          />
        )}
      </div>
      <div className="shrink-0 px-2 text-end"><Mark grade={grade} delay={`${index * 40 + 300}ms`} /></div>
      {isSimulating ? (
        <input
          type="text" inputMode="decimal" dir="ltr" value={simulatedGrade} onChange={(e) => onSimulate(e.target.value)}
          disabled={!included} aria-label={`${t.possible}: ${course.course_name}`} aria-invalid={!isValidGrade(simulatedGrade)} placeholder="–"
          className={`field mt-0 w-16 shrink-0 px-1 text-center text-xl font-bold disabled:opacity-40
            ${isValidGrade(simulatedGrade) ? '' : 'border-pen'} ${simulatedGrade && isValidGrade(simulatedGrade) ? 'border-night bg-marker' : ''}`}
        />
      ) : (
        <button type="button" disabled={isLocked} onClick={onEdit} aria-label={`${t.edit}: ${course.course_name}`} className="btn shrink-0 px-3 text-sm text-violet hover:bg-line">
          {t.edit}
        </button>
      )}
    </li>
  )
}
