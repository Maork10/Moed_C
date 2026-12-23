import { useState } from 'react'
import { currentYear, isValidGrade, SEMESTERS } from '../lib/grades'
import { errorText, useLanguage } from '../lib/i18n'
import Modal from './Modal'

const isValidYear = (year) => {
  const match = /^(\d{4})-(\d{4})$/.exec(year)
  return Boolean(match) && Number(match[2]) === Number(match[1]) + 1
}

/** Adds a course, or edits `course` when it has an id. */
export default function CourseForm({ course, defaultYear, onSave, onDelete, onClose }) {
  const { t } = useLanguage()
  const [form, setForm] = useState({
    course_name: course?.course_name ?? '',
    grade: course?.grade === 'None' ? '' : (course?.grade ?? ''),
    credits: String(course?.credits ?? ''),
    semester: SEMESTERS.includes(course?.semester) ? course.semester : 'Fall',
    year: course?.year || defaultYear || currentYear(),
  })
  const [isBusy, setIsBusy] = useState(false)
  const [isConfirming, setIsConfirming] = useState(false)
  const [error, setError] = useState(null)

  const field = (name) => ({
    className: 'field',
    value: form[name],
    onChange: (event) => setForm({ ...form, [name]: event.target.value }),
  })

  const run = async (action) => {
    setIsBusy(true)
    setError(null)
    try {
      await action()
      onClose()
    } catch (failure) {
      setError(failure)
      setIsBusy(false)
    }
  }

  const submit = (event) => {
    event.preventDefault()
    const year = form.year.trim()
    if (!isValidGrade(form.grade)) return setError({ code: 'grade' })
    if (!isValidYear(year)) return setError({ code: 'year' })
    run(() => onSave({ ...form, year, grade: form.grade.trim(), credits: Number(form.credits) }))
  }

  return (
    <Modal title={course ? t.editCourse : t.newCourse} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <label className="label">
          {t.courseName}
          <input type="text" required maxLength={200} dir="auto" {...field('course_name')} />
        </label>
        <div className="grid grid-cols-2 gap-4">
          <label className="label">
            {t.grade}
            <input type="text" dir="ltr" aria-describedby="grade-hint" {...field('grade')} />
            <span id="grade-hint" className="mt-1 block text-xs font-normal">{t.gradeHint}</span>
          </label>
          <label className="label">
            {t.creditsField}
            <input type="number" dir="ltr" required min="0" max="60" step="any" {...field('credits')} />
          </label>
          <label className="label">
            {t.semester}
            <select {...field('semester')} className="field px-1">
              {SEMESTERS.map((semester) => <option key={semester} value={semester}>{t.semesters[semester]}</option>)}
            </select>
          </label>
          <label className="label">
            {t.year}
            <input type="text" dir="ltr" required placeholder="2025-2026" {...field('year')} />
          </label>
        </div>
        {error && <p role="alert" className="error">{errorText(t, error)}</p>}
        <div className="flex flex-wrap gap-3 pt-2">
          <button type="submit" disabled={isBusy} className="btn-primary flex-1">{t.save}</button>
          {course && (
            <button
              type="button" disabled={isBusy} className={isConfirming ? 'btn-danger' : 'btn-plain'}
              onClick={() => (isConfirming ? run(onDelete) : setIsConfirming(true))}
            >
              {isConfirming ? t.confirmDelete : t.delete}
            </button>
          )}
        </div>
      </form>
    </Modal>
  )
}
