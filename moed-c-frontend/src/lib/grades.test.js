import { describe, expect, it } from 'vitest'
import { currentYear, getStats, groupCourses, isValidGrade, judaicPercent, neededAverage, readGrade, readPercent, simulate } from './grades'

const course = (grade, credits, extra) => ({ id: 1, course_name: 'x', grade, credits, is_included: true, ...extra })

describe('getStats', () => {
  it('weights grades by credits', () => {
    expect(getStats([course('90', 5), course('60', 2.5)]).average).toBe(80)
  })
  it('counts a grade of 0 and gives no credits for a failure', () => {
    expect(getStats([course('0', 5), course('100', 5)])).toMatchObject({ average: 50, earned: 5 })
  })
  it('gives credits for a pass without changing the average', () => {
    expect(getStats([course('B', 4), course('80', 2)])).toMatchObject({ average: 80, earned: 6 })
  })
  it('keeps courses without a grade apart', () => {
    expect(getStats([course('', 4), course('None', 3), course(null, 1)])).toMatchObject({ average: null, earned: 0, pending: 8 })
  })
  it('ignores excluded courses', () => {
    expect(getStats([course('90', 5), course('10', 5, { is_included: false })]).average).toBe(90)
  })
  it('counts Judaic Studies with the percentage of the student', () => {
    const judaic = { course_name: 'Judaic Studies' }
    const courses = [course('90', 5), course('75', 0, judaic), course('85', 0, judaic)]
    expect(getStats(courses, 20)).toMatchObject({ average: 90, judaicAverage: 80 })
    expect(getStats(courses, 20).degreeAverage).toBeCloseTo(88)
    expect(getStats(courses, 27).degreeAverage).toBeCloseTo(87.3)
    expect(getStats(courses, 0).degreeAverage).toBe(90)
  })
  it('does not guess the degree average without the percentage', () => {
    const stats = getStats([course('90', 5), course('80', 0, { course_name: 'Judaic Studies' })])
    expect(stats).toMatchObject({ judaicAverage: 80, degreeAverage: null })
  })
})

describe('judaicPercent', () => {
  const official = { judaic_percent: 27, judaic_average: 80, academic_average: 90, degree_average: 87.33 }
  it('finds the percentage behind the rounded one', () => {
    expect(judaicPercent(official)).toBe(26.7)
  })
  it('never moves away from the printed percentage', () => {
    expect(judaicPercent({ ...official, degree_average: 85 })).toBe(27.5)
    expect(judaicPercent({ ...official, judaic_average: 90 })).toBe(27)
    expect(judaicPercent({ ...official, degree_average: null })).toBe(27)
  })
  it('gives nothing when the transcript has none', () => {
    expect(judaicPercent({ judaic_percent: null })).toBeNull()
  })
})

it('reads a typed percentage', () => {
  expect(['27', '0', '26.7'].map(readPercent)).toEqual([27, 0, 26.7])
  expect(['', '-1', '101', 'abc', null].map(readPercent)).toEqual([null, null, null, null, null])
})

it('finds the average needed to reach a target', () => {
  const stats = getStats([course('80', 10)])
  expect(neededAverage(stats, 85, 10)).toBe(90)
  expect(neededAverage(stats, 85, 0)).toBeNull()
})

it('simulates only valid grades, without changing the originals', () => {
  const courses = [course('50', 5), course('70', 5, { id: 2 })]
  expect(simulate(courses, { 1: '90', 2: '300' }).map((c) => c.grade)).toEqual(['90', '70'])
  expect(courses[0].grade).toBe('50')
})

it('reads and checks grades', () => {
  expect(readGrade('credit').kind).toBe('pass')
  expect(['', '0', '100', '88.5', 'b'].every(isValidGrade)).toBe(true)
  expect(['101', '-1', 'abc'].some(isValidGrade)).toBe(false)
})

it('puts the newest year first and semesters in order', () => {
  const groups = groupCourses([
    { year: '2024-2025', semester: 'Spring' }, { year: '2024-2025', semester: 'Summer' }, { year: '2025-2026', semester: 'Fall' },
  ])
  expect(groups.map(([year, s]) => [year, s.map(([name]) => name)])).toEqual([
    ['2025-2026', ['Fall']], ['2024-2025', ['Summer', 'Spring']],
  ])
})

it('starts the academic year in August', () => {
  expect(currentYear(new Date(2026, 6, 31))).toBe('2025-2026')
  expect(currentYear(new Date(2026, 7, 1))).toBe('2026-2027')
})
