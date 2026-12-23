export const PASS_MARK = 60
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

/**
 * Percentage of Judaic Studies in the degree average, from the end of a transcript, or null.
 * It differs between students and is printed rounded (27%), so it is found again from the
 * three printed averages (26.7%), as long as the result agrees with the printed one.
 */
export function judaicPercent({ judaic_percent: printed, judaic_average: judaic, academic_average: academic, degree_average: degree }) {
  if (printed == null) return null
  if (judaic == null || academic == null || degree == null || judaic === academic) return printed
  const exact = ((academic - degree) / (academic - judaic)) * 100
  return Math.round(Math.min(printed + 0.5, Math.max(printed - 0.5, exact)) * 100) / 100
}

/** What the student typed or imported, as a number from 0 to 100, or null. */
export const readPercent = (raw) => {
  const text = String(raw ?? '').trim()
  const value = Number(text)
  return text !== '' && value >= 0 && value <= 100 ? value : null
}

/** `percent` is the part of Judaic Studies in the degree average. Without it, that average is unknown. */
export function getStats(courses, percent = null) {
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
    average !== null && judaicAverage !== null && percent !== null
      ? average * (1 - percent / 100) + (judaicAverage * percent) / 100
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
