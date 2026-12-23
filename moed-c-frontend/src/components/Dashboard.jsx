import { useCallback, useEffect, useState } from 'react'
import { api } from '../lib/api'
import { format, getStats, groupCourses, simulate } from '../lib/grades'
import { errorText, useLanguage } from '../lib/i18n'
import { supabase } from '../lib/supabase'
import CourseForm from './CourseForm'
import CourseRow from './CourseRow'
import ImportDialog from './ImportDialog'
import { Averages, Goal } from './Summary'

const WAKE_DELAY = 4000

export default function Dashboard() {
  const { t, toggle } = useLanguage()
  const [courses, setCourses] = useState(null)
  const [loadError, setLoadError] = useState(null)
  const [isSlow, setIsSlow] = useState(false)
  const [chosenYear, setChosenYear] = useState(null)
  // null, 'import', 'new' or the course being edited
  const [dialog, setDialog] = useState(null)
  const [message, setMessage] = useState(null)
  // null outside a simulation, otherwise { [course id]: typed grade }
  const [possible, setPossible] = useState(null)

  const refresh = useCallback(async () => {
    try {
      setCourses(await api.list())
      setLoadError(null)
    } catch (error) {
      if (error.code === 'signed_out') supabase.auth.signOut({ scope: 'local' })
      else setLoadError(error)
    }
  }, [])

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the state is set once the server answers
    refresh()
  }, [refresh])

  const isLoading = courses === null && !loadError
  useEffect(() => {
    if (!isLoading) return
    const timer = setTimeout(() => setIsSlow(true), WAKE_DELAY)
    return () => clearTimeout(timer)
  }, [isLoading])

  const replace = (saved) => setCourses((all) => all.map((c) => (c.id === saved.id ? saved : c)))

  const saveCourse = async (values) => {
    if (dialog === 'new') {
      const created = await api.add(values)
      setCourses((all) => [...all, created])
    } else {
      replace(await api.update(dialog.id, values))
    }
    setChosenYear(values.year)
  }

  const deleteCourse = async () => {
    await api.remove(dialog.id)
    setCourses((all) => all.filter((c) => c.id !== dialog.id))
  }

  const toggleCourse = async (course) => {
    const next = { ...course, is_included: course.is_included === false }
    replace(next)
    setMessage(null)
    try {
      await api.update(course.id, { is_included: next.is_included })
    } catch (error) {
      replace(course)
      setMessage({ isError: true, text: errorText(t, error) })
    }
  }

  const finishImport = async ({ added, updated }) => {
    setDialog(null)
    setChosenYear(null)
    setMessage({ text: t.imported(added, updated) })
    await refresh()
  }

  const header = (
    <header className="mb-6 flex items-center justify-between gap-4">
      <div className="flex items-center gap-3">
        <img src="/logo.png" alt="" width="40" height="40" className="rounded-xl" />
        <h1 className="text-2xl font-bold text-moed-indigo">Moed C</h1>
      </div>
      <div className="flex gap-1 text-sm">
        <button type="button" onClick={toggle} className="btn px-3 text-moed-card hover:bg-violet-100">{t.switchTo}</button>
        <button type="button" onClick={() => supabase.auth.signOut()} className="btn px-3 text-slate-600 hover:bg-violet-100">{t.signOut}</button>
      </div>
    </header>
  )

  if (courses === null) {
    return (
      <div className="mx-auto max-w-5xl p-4 sm:p-6">
        {header}
        <div className="card p-10 text-center">
          {loadError ? (
            <>
              <p role="alert" className="mb-4">{errorText(t, loadError)}</p>
              <button type="button" className="btn-primary" onClick={() => { setLoadError(null); setIsSlow(false); refresh() }}>{t.retry}</button>
            </>
          ) : (
            <p role="status">{isSlow ? t.waking : t.loading}</p>
          )}
        </div>
      </div>
    )
  }

  const stats = getStats(courses)
  const simulatedStats = possible && getStats(simulate(courses, possible))
  const years = groupCourses(courses)
  const [year, semesters] = years.find(([name]) => name === chosenYear) ?? years[0] ?? ['', []]

  return (
    <div className="mx-auto max-w-5xl p-4 pb-16 sm:p-6">
      {header}

      {message && (
        <p role={message.isError ? 'alert' : 'status'} className={`mb-4 flex items-center justify-between rounded-xl ps-4 ${message.isError ? 'bg-red-50 text-red-800' : 'bg-emerald-50 text-emerald-900'}`}>
          {message.text}
          <button type="button" onClick={() => setMessage(null)} aria-label={t.close} className="btn text-xl">×</button>
        </p>
      )}

      {courses.length === 0 ? (
        <section className="card mx-auto max-w-lg p-8 text-center">
          <h2 className="text-2xl font-bold text-moed-indigo">{t.emptyTitle}</h2>
          <p className="mb-6 mt-2 text-slate-600">{t.emptyText}</p>
          <div className="flex flex-col gap-3">
            <button type="button" className="btn-primary" onClick={() => setDialog('import')}>{t.upload}</button>
            <button type="button" className="btn-plain" onClick={() => setDialog('new')}>{t.add}</button>
          </div>
        </section>
      ) : (
        <div className="grid items-start gap-6 lg:grid-cols-[20rem_1fr]">
          <aside className="contents lg:sticky lg:top-6 lg:block lg:space-y-6">
            <Averages stats={stats} simulated={simulatedStats} />
            <div className="order-last lg:order-none"><Goal stats={stats} /></div>
          </aside>

          <main className="min-w-0">
            <div className="mb-4 flex flex-wrap gap-3">
              {possible ? (
                <>
                  <button type="button" className="btn-primary" onClick={() => setPossible(null)}>{t.simulateStop}</button>
                  <button type="button" className="btn-plain" onClick={() => setPossible({})}>{t.simulateReset}</button>
                </>
              ) : (
                <>
                  <button type="button" className="btn-primary" onClick={() => setPossible({})}>{t.simulateStart}</button>
                  <button type="button" className="btn-plain" onClick={() => setDialog('import')}>{t.upload}</button>
                  <button type="button" className="btn-plain" onClick={() => setDialog('new')}>{t.add}</button>
                </>
              )}
            </div>
            {possible && <p className="mb-4 text-sm text-slate-600">{t.simulateHelp}</p>}
            {/* On a phone the averages scroll away while the student types. */}
            {possible && (
              <p className="sticky top-2 z-10 mb-4 flex items-baseline justify-between rounded-xl bg-moed-indigo px-4 py-3 text-white shadow-lg lg:hidden">
                {t.simulated}
                <span className="text-xl font-bold tabular-nums">{format(simulatedStats.average)}</span>
              </p>
            )}

            <div className="mb-4 flex gap-2 overflow-x-auto pb-1">
              {years.map(([name]) => (
                <button
                  key={name} type="button" onClick={() => setChosenYear(name)} aria-pressed={name === year}
                  className={`btn shrink-0 ${name === year ? 'bg-violet-200 text-moed-indigo' : 'text-slate-600 hover:bg-violet-100'}`}
                >
                  <bdi>{name || t.other}</bdi>
                </button>
              ))}
            </div>

            <div className="space-y-6">
              {semesters.map(([semester, list]) => (
                <section key={semester}>
                  <h2 className="mb-2 flex items-baseline justify-between px-1 font-bold text-moed-indigo">
                    {t.semesters[semester] ?? (semester || t.other)}
                    <span className="text-sm font-medium text-slate-600">
                      {t.average} <span className="tabular-nums">{format(getStats(possible ? simulate(list, possible) : list).average)}</span>
                    </span>
                  </h2>
                  <ul className="card divide-y divide-violet-100">
                    {list.map((course) => (
                      <CourseRow
                        key={course.id} course={course} isSimulating={Boolean(possible)}
                        simulatedGrade={possible?.[course.id] ?? ''}
                        onSimulate={(value) => setPossible({ ...possible, [course.id]: value })}
                        onEdit={() => setDialog(course)} onToggle={() => toggleCourse(course)}
                      />
                    ))}
                  </ul>
                </section>
              ))}
            </div>
          </main>
        </div>
      )}

      {dialog === 'import' && <ImportDialog onImported={finishImport} onClose={() => setDialog(null)} />}
      {dialog && dialog !== 'import' && (
        <CourseForm
          course={dialog === 'new' ? null : dialog} defaultYear={year}
          onSave={saveCourse} onDelete={deleteCourse} onClose={() => setDialog(null)}
        />
      )}
    </div>
  )
}
