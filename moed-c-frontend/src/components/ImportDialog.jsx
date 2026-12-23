import { useState } from 'react'
import { api } from '../lib/api'
import { format, formatCredits, getStats, readGrade } from '../lib/grades'
import { errorText, useLanguage } from '../lib/i18n'
import Modal from './Modal'

export default function ImportDialog({ replacedCount, onImported, onClose }) {
  const { t } = useLanguage()
  const [result, setResult] = useState(null)
  const [skipped, setSkipped] = useState(new Set())
  const [isBusy, setIsBusy] = useState(false)
  const [error, setError] = useState(null)

  const run = async (action) => {
    setIsBusy(true)
    setError(null)
    try {
      await action()
    } catch (failure) {
      setError(failure)
    } finally {
      setIsBusy(false)
    }
  }

  const read = (event) => {
    const file = event.target.files[0]
    // Lets the same file be chosen again after an error.
    event.target.value = ''
    if (file) run(async () => setResult(await api.preview(file)))
  }

  const flip = (index) => {
    const next = new Set(skipped)
    if (!next.delete(index)) next.add(index)
    setSkipped(next)
  }

  const chosen = result?.courses.filter((_, index) => !skipped.has(index)) ?? []
  const official = result?.official.academic_average ?? null
  const computed = result && getStats(result.courses).average
  const isDifferent = official !== null && computed !== null && Math.abs(official - computed) > 0.011

  const gradeText = (raw) => {
    const grade = readGrade(raw)
    return { none: t.noGrade, pass: t.pass, number: String(grade.value) }[grade.kind]
  }

  return (
    <Modal title={t.importTitle} onClose={onClose}>
      {!result && (
        <>
          <p className="mb-4 text-night/75">{t.importText}</p>
          <label className={`btn-primary w-full cursor-pointer focus-within:ring-2 focus-within:ring-violet focus-within:ring-offset-2 ${isBusy ? 'pointer-events-none opacity-50' : ''}`}>
            {isBusy ? t.reading : t.choose}
            <input type="file" accept="application/pdf,.pdf" className="sr-only" disabled={isBusy} onChange={read} />
          </label>
        </>
      )}
      {result && (
        <>
          <p className="font-semibold">{t.found(result.courses.length)}</p>
          <p className="mb-3 text-sm text-night/75">{t.importReview}</p>
          {isDifferent && (
            <p className="mb-3 rounded-xl bg-marker p-3 text-sm font-medium">{t.official(format(official), format(computed))}</p>
          )}
          {result.unread.length > 0 && (
            <p className="mb-3 rounded-xl bg-marker p-3 text-sm font-medium">{t.unread} {result.unread.join(', ')}</p>
          )}
          <ul className="mb-4 max-h-[45dvh] divide-y divide-line overflow-y-auto rounded-xl border-2 border-line">
            {result.courses.map((course, index) => (
              <li key={index}>
                <label className="flex cursor-pointer items-center gap-3 px-3 py-2">
                  <input type="checkbox" className="h-5 w-5 shrink-0 accent-violet" checked={!skipped.has(index)} onChange={() => flip(index)} />
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium"><bdi>{course.course_name}</bdi></span>
                    <span className="text-xs text-night/75">
                      <bdi>{course.year}</bdi>, {t.semesters[course.semester]}, {formatCredits(course.credits)} {t.credits}
                    </span>
                  </span>
                  <span className="shrink-0 text-sm font-semibold tabular-nums">{gradeText(course.grade)}</span>
                </label>
              </li>
            ))}
          </ul>
          {replacedCount > 0 && <p className="mb-3 error">{t.importReplaces(replacedCount)}</p>}
          <button
            type="button" disabled={isBusy || chosen.length === 0} className="btn-primary w-full"
            onClick={() => run(async () => onImported(await api.replaceAll(chosen), result.official))}
          >
            {replacedCount > 0 ? t.importReplace(chosen.length) : t.importSave(chosen.length)}
          </button>
        </>
      )}
      {error && <p role="alert" className="mt-4 error">{errorText(t, error)}</p>}
    </Modal>
  )
}
