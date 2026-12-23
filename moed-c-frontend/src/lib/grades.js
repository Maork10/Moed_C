export const PASS_MARK = 60
/** Share of Judaic Studies in the degree average, as printed on the transcript. */
export const JUDAIC_SHARE = 0.2
export const SEMESTERS = ['Summer', 'Fall', 'Spring']

const PASS_WORDS = ['B', 'PASS', 'CREDIT', 'EXEMPT']

/** A grade is `{ kind: 'none' }`, `{ kind: 'pass' }` or `{ kind: 'number', value }`. */
export function readGrade(raw) {
  const text = String(raw ?? '').trim().toUpperCase()
  if (PASS_WORDS.includes(text)) return { kind: 'pass' }
  const value = Number(text)
  return text === '' || !Number.isFinite(value) ? { kind: 'none' } : { kind: 'number', value }
}

export const isValidGrade = (raw) => {
  const text = String(raw ?? '').trim()
  const grade = readGrade(text)
  return text === '' || grade.kind === 'pass' || (grade.kind === 'number' && grade.value >= 0 && grade.value <= 100)
}

export const isJudaic = (course) => /judaic studies|לימודי קודש/i.test(course.course_name ?? '')
export const isIncluded = (course) => course.is_included !== false

export function getStats(courses) {
  let points = 0
  let weight = 0
  let earned = 0
  let pending = 0
  const judaic = []

  for (const course of courses.filter(isIncluded)) {
    const grade = readGrade(course.grade)
    const credits = course.credits || 0
    if (isJudaic(course)) {
      if (grade.kind === 'number') judaic.push(grade.value)
      continue
    }
    if (grade.kind === 'none') pending += credits
    if (grade.kind === 'pass' || grade.value >= PASS_MARK) earned += credits
    if (grade.kind === 'number') {
      points += grade.value * credits
      weight += credits
    }
  }

  const average = weight ? points / weight : null
  const judaicAverage = judaic.length ? judaic.reduce((a, b) => a + b, 0) / judaic.length : null
  const degreeAverage =
    average !== null && judaicAverage !== null
      ? average * (1 - JUDAIC_SHARE) + judaicAverage * JUDAIC_SHARE
      : null
  return { points, weight, earned, pending, average, judaicAverage, degreeAverage }
}

/** Average needed over `credits` more credits to bring the academic average to `target`. */
export function neededAverage({ points, weight }, target, credits) {
  if (!(credits > 0)) return null
  return (target * (weight + credits) - points) / credits
}

/** Replace grades by the simulated ones. Empty or invalid entries change nothing. */
export const simulate = (courses, grades) =>
  courses.map((course) => {
    const grade = grades[course.id]
    return grade && isValidGrade(grade) ? { ...course, grade } : course
  })

/** [[year, [[semester, courses]]]], newest year first, semesters in the order they are taken. */
export function groupCourses(courses) {
  const years = new Map()
  for (const course of courses) {
    const year = course.year || ''
    const semester = course.semester || ''
    if (!years.has(year)) years.set(year, new Map())
    const semesters = years.get(year)
    if (!semesters.has(semester)) semesters.set(semester, [])
    semesters.get(semester).push(course)
  }
  const rank = (semester) => (SEMESTERS.indexOf(semester) + 1 || 99)
  return [...years]
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([year, semesters]) => [year, [...semesters].sort(([a], [b]) => rank(a) - rank(b))])
}

/** The academic year starts in the summer semester, in August. */
export function currentYear(date = new Date()) {
  const start = date.getMonth() >= 7 ? date.getFullYear() : date.getFullYear() - 1
  return `${start}-${start + 1}`
}

export const format = (value, digits = 2) => (value === null ? '–' : value.toFixed(digits))
export const formatCredits = (value) => String(Math.round((value || 0) * 100) / 100)
