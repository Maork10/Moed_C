import { formatCredits, isIncluded, isJudaic, isValidGrade, PASS_MARK, readGrade } from '../lib/grades'
import { useLanguage } from '../lib/i18n'

export default function CourseRow({ course, isSimulating, simulatedGrade, onSimulate, onEdit, onToggle }) {
  const { t } = useLanguage()
  const grade = readGrade(course.grade)
  const included = isIncluded(course)
  const isFailed = grade.kind === 'number' && grade.value < PASS_MARK

  return (
    <li className="flex items-center gap-3 px-4 py-2">
      {!isSimulating && (
        <label className="-ms-2 grid h-11 w-9 shrink-0 cursor-pointer place-items-center">
          <input
            type="checkbox" checked={included} onChange={onToggle} title={t.include}
            aria-label={`${t.include}: ${course.course_name}`} className="h-5 w-5 cursor-pointer accent-moed-indigo"
          />
        </label>
      )}
      <div className={`min-w-0 flex-1 py-1 ${included ? '' : 'text-slate-500 line-through'}`}>
        <span className="block font-medium"><bdi>{course.course_name}</bdi></span>
        <span className="text-sm text-slate-600">
          {isJudaic(course) ? t.judaicCount : `${formatCredits(course.credits)} ${t.credits}`}
        </span>
      </div>
      <div className="text-end">
        {grade.kind === 'none' && <span className="text-sm text-slate-600">{isSimulating ? '–' : t.noGrade}</span>}
        {grade.kind === 'pass' && <span className="font-semibold text-moed-green">{t.pass}</span>}
        {grade.kind === 'number' && (
          <>
            <span className={`text-xl font-bold tabular-nums ${isFailed ? 'text-red-700' : 'text-moed-indigo'}`}>{grade.value}</span>
            {isFailed && <span className="block text-xs text-red-700">{t.failed}</span>}
          </>
        )}
      </div>
      {isSimulating ? (
        <input
          type="text" inputMode="decimal" dir="ltr" value={simulatedGrade} onChange={(e) => onSimulate(e.target.value)}
          disabled={!included} aria-label={`${t.possible}: ${course.course_name}`} aria-invalid={!isValidGrade(simulatedGrade)}
          className={`field mt-0 w-20 shrink-0 text-center font-semibold disabled:bg-slate-100 ${isValidGrade(simulatedGrade) ? '' : 'border-red-600'}`}
        />
      ) : (
        <button type="button" onClick={onEdit} aria-label={`${t.edit}: ${course.course_name}`} className="btn shrink-0 px-2 text-sm text-moed-card hover:bg-violet-50">
          {t.edit}
        </button>
      )}
    </li>
  )
}
