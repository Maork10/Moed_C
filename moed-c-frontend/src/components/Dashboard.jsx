import { useCallback, useEffect, useRef, useState } from 'react'
import { api } from '../lib/api'
import { format, getStats, groupCourses, judaicPercent, readPercent, simulate } from '../lib/grades'
import { errorText, useLanguage } from '../lib/i18n'
import { celebrate, prefersStill } from '../lib/motion'
import { loadCourses, storeCourses, useSaved } from '../lib/storage'
import { supabase } from '../lib/supabase'
import CourseForm from './CourseForm'
import CourseRow from './CourseRow'
import ImportDialog from './ImportDialog'
import { Logo, Spinner } from './Ring'
import Skyline from './Skyline'
import { Averages, Goal } from './Summary'

const WAKE_DELAY = 4000

export default function Dashboard({ userId }) {
  const { t, toggle } = useLanguage()
  const [courses, setCourses] = useState(() => loadCourses(userId))
  // False while the courses are the ones kept in the browser: they can be read, not changed.
  const [isFresh, setIsFresh] = useState(false)
  const [loadError, setLoadError] = useState(null)
  const [isSlow, setIsSlow] = useState(false)
  const [chosenYear, setChosenYear] = useState(null)
  // null, 'import', 'new' or the course being edited
  const [dialog, setDialog] = useState(null)
  // `text` is a function of the texts, so that the message follows a change of language.
  const [message, setMessage] = useState(null)
  // null outside a simulation, otherwise { [course id]: typed grade }
  const [possible, setPossible] = useState(null)
  const [target, setTarget] = useSaved('target')
  // Not the same for every student, so it is kept under the user it belongs to.
  const [percent, setPercent] = useSaved(`judaic-percent-${userId}`)
  const ring = useRef(null)

  const refresh = useCallback(async () => {
    try {
      setCourses(await api.list())
      setIsFresh(true)
      setLoadError(null)
    } catch (error) {
      if (error.code === 'signed_out') supabase.auth.signOut({ scope: 'local' })
      else setLoadError(error)
    }
  }, [])

  useEffect(() => {
    refresh()
  }, [refresh])

  useEffect(() => {
    if (isFresh) storeCourses(userId, courses)
  }, [isFresh, courses, userId])

  const isLoading = !isFresh && !loadError
  useEffect(() => {
    if (!isLoading) return
    const timer = setTimeout(() => setIsSlow(true), WAKE_DELAY)
    return () => clearTimeout(timer)
  }, [isLoading])

  const retry = () => {
    setLoadError(null)
    setIsSlow(false)
    refresh()
  }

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
      setMessage({ isError: true, text: (texts) => errorText(texts, error) })
    }
  }

  const finishImport = async ({ saved }, official) => {
    // Everything comes from the new transcript, so nothing of the old one stays.
    setPercent(String(judaicPercent(official) ?? ''))
    setPossible(null)
    setDialog(null)
    setChosenYear(null)
    setMessage({ text: (texts) => texts.imported(saved) })
    await refresh()
    celebrate(ring.current)
  }

  // Reaching the target in a simulation is worth a little party.
  const simulateGrade = (id, value) => {
    const next = { ...possible, [id]: value }
    const reached = (grades) => getStats(simulate(courses, grades)).average >= Number(target)
    if (Number(target) > 0 && !reached(possible) && reached(next)) celebrate(ring.current)
    setPossible(next)
  }

  const showCourse = (id) => {
    const row = document.getElementById(`course-${id}`)
    row.scrollIntoView({ block: 'center', behavior: prefersStill() ? 'auto' : 'smooth' })
    row.classList.remove('rise', 'flash')
    // Reading the size restarts the animation when the same course is picked twice.
    void row.offsetWidth
    row.classList.add('flash')
  }

  const years = groupCourses(courses ?? [])
  const [year, semesters] = years.find(([name]) => name === chosenYear) ?? years[0] ?? ['', []]

  const dialogs = (
    <>
      {dialog === 'import' && <ImportDialog replacedCount={courses.length} onImported={finishImport} onClose={() => setDialog(null)} />}
      {dialog && dialog !== 'import' && (
        <CourseForm
          course={dialog === 'new' ? null : dialog} defaultYear={year}
          onSave={saveCourse} onDelete={deleteCourse} onClose={() => setDialog(null)}
        />
      )}
    </>
  )

  const header = (
    <header className="flex items-center justify-between gap-4 py-4">
      <h1 className="flex items-center gap-2 text-2xl font-extrabold">
        <Logo className="h-9 w-9 text-marker" /> Moed C
      </h1>
      <div className="-me-3 flex text-sm">
        <button type="button" onClick={toggle} className="btn px-3 hover:bg-plum">{t.switchTo}</button>
        <button type="button" onClick={() => supabase.auth.signOut()} className="btn px-3 text-lilac hover:bg-plum">{t.signOut}</button>
      </div>
    </header>
  )

  if (courses === null || courses.length === 0) {
    return (
      <div className="flex min-h-dvh flex-col bg-night text-white">
        <div className="mx-auto w-full max-w-6xl px-4 sm:px-8">{header}</div>
        <main className="mx-auto grid w-full max-w-xl flex-1 place-content-center px-4 pb-24 text-center">
          {courses !== null && (
            <div className="rise">
              <h2 className="text-4xl font-extrabold leading-tight sm:text-5xl">{t.emptyTitle}</h2>
              <p className="mb-8 mt-4 text-lg text-lilac">{t.emptyText}</p>
              <div className="flex flex-wrap justify-center gap-3">
                <button type="button" className="btn-marker" onClick={() => setDialog('import')}>{t.upload}</button>
                <button type="button" className="btn border-2 border-lilac/50 hover:border-white" onClick={() => setDialog('new')}>{t.add}</button>
              </div>
            </div>
          )}
          {courses === null && loadError && (
            <>
              <p role="alert" className="mb-6 text-lg">{errorText(t, loadError)}</p>
              <button type="button" className="btn-marker mx-auto" onClick={retry}>{t.retry}</button>
            </>
          )}
          {isLoading && (
            <>
              <Spinner />
              <p role="status" className="mt-6 text-lg text-lilac">{isSlow ? t.waking : t.loading}</p>
            </>
          )}
        </main>
        {dialogs}
      </div>
    )
  }

  const share = readPercent(percent)
  const stats = getStats(courses, share)
  const simulatedStats = possible && getStats(simulate(courses, possible), share)
  // Rows appear one after the other, across semesters.
  const offsets = semesters.map((_, i) => semesters.slice(0, i).reduce((sum, [, list]) => sum + list.length, 0))

  return (
    <div className="min-h-dvh">
      <div className="bg-night text-white">
        <div className="mx-auto max-w-6xl px-4 pb-8 sm:px-8 sm:pb-12">
          {header}
          <div className="mt-2 grid items-center gap-8 lg:grid-cols-[19rem_minmax(0,1fr)] lg:gap-14">
            <Averages stats={stats} simulated={simulatedStats} target={Number(target)} percent={percent} onPercent={setPercent} ringRef={ring} />
            <div className="min-w-0">
              <div role="group" aria-label={t.years} className="mb-6 flex gap-2 overflow-x-auto p-1">
                {years.map(([name]) => (
                  <button
                    key={name} type="button" onClick={() => setChosenYear(name)} aria-pressed={name === year}
                    className={`btn shrink-0 ${name === year ? 'bg-white text-night' : 'text-lilac hover:bg-plum'}`}
                  >
                    <bdi>{name || t.other}</bdi>
                  </button>
                ))}
              </div>
              <Skyline key={year} semesters={semesters} possible={possible} onPick={showCourse} />
            </div>
          </div>
        </div>
      </div>

      <div className="squared">
        <div className="mx-auto grid max-w-6xl items-start gap-8 px-4 pb-20 pt-6 sm:px-8 lg:grid-cols-[minmax(0,1fr)_20rem] lg:gap-14">
          <main className="min-w-0">
            {!isFresh && isSlow && !loadError && <p role="status" className="rise mb-4 rounded-3xl bg-line px-5 py-3 font-medium">{t.wakingSaved}</p>}
            {loadError && (
              <div role="alert" className="rise mb-4 flex flex-wrap items-center justify-between gap-3 rounded-3xl bg-line px-5 py-3 font-medium">
                {errorText(t, loadError)}
                <button type="button" className="btn-primary" onClick={retry}>{t.retry}</button>
              </div>
            )}
            {message && (
              <p role={message.isError ? 'alert' : 'status'} className={`rise mb-4 flex items-center justify-between rounded-full ps-5 font-medium ${message.isError ? 'bg-pen text-white' : 'bg-line'}`}>
                {message.text(t)}
                <button type="button" onClick={() => setMessage(null)} aria-label={t.close} className="btn text-xl">×</button>
              </p>
            )}

            <div className="mb-6 flex flex-wrap gap-3">
              {possible ? (
                <>
                  <button type="button" className="btn-primary" onClick={() => setPossible(null)}>{t.simulateStop}</button>
                  <button type="button" className="btn-plain" onClick={() => setPossible({})}>{t.simulateReset}</button>
                </>
              ) : (
                <>
                  <button type="button" className="btn-marker" onClick={() => setPossible({})}>{t.simulateStart}</button>
                  <button type="button" className="btn-plain" disabled={!isFresh} onClick={() => setDialog('import')}>{t.upload}</button>
                  <button type="button" className="btn-plain" disabled={!isFresh} onClick={() => setDialog('new')}>{t.add}</button>
                </>
              )}
            </div>
            {possible && (
              <>
                <p className="mb-4 text-night/75">{t.simulateHelp}</p>
                {/* The averages scroll away while the student moves the sliders. */}
                <p className="sticky top-2 z-10 mb-4 flex items-baseline justify-between rounded-full bg-night px-5 py-2 text-white shadow-lg">
                  {t.simulated}
                  <span className="text-2xl font-extrabold tabular-nums text-marker">{format(simulatedStats.average)}</span>
                </p>
              </>
            )}

            <div key={year} className="space-y-8">
              {semesters.map(([semester, list], group) => (
                <section key={semester}>
                  <h2 className="mb-1 flex items-baseline justify-between border-b-2 border-night px-2 pb-1 text-xl font-bold sm:px-3">
                    {t.semesters[semester] ?? (semester || t.other)}
                    <span className="text-sm font-medium text-night/75">
                      {t.average} <span className="tabular-nums">{format(getStats(possible ? simulate(list, possible) : list).average)}</span>
                    </span>
                  </h2>
                  <ul className="divide-y divide-line">
                    {list.map((course, i) => (
                      <CourseRow
                        key={course.id} course={course} index={offsets[group] + i} isSimulating={Boolean(possible)} isLocked={!isFresh}
                        simulatedGrade={possible?.[course.id] ?? ''} onSimulate={(value) => simulateGrade(course.id, value)}
                        onEdit={() => setDialog(course)} onToggle={() => toggleCourse(course)}
                      />
                    ))}
                  </ul>
                </section>
              ))}
            </div>
          </main>
          <aside className="lg:sticky lg:top-6"><Goal stats={stats} target={target} onTarget={setTarget} /></aside>
        </div>
      </div>
      {dialogs}
    </div>
  )
}
