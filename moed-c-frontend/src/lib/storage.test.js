import { beforeEach, expect, it, vi } from 'vitest'
import { forgetCourses, loadCourses, storeCourses } from './storage'

beforeEach(() => {
  const saved = new Map()
  vi.stubGlobal('localStorage', { getItem: (k) => saved.get(k) ?? null, setItem: (k, v) => saved.set(k, v) })
})

it('gives the kept courses only to the user they belong to', () => {
  storeCourses('A', [{ id: 1 }])
  expect(loadCourses('A')).toEqual([{ id: 1 }])
  expect(loadCourses('B')).toBeNull()
})

it('keeps nothing after signing out', () => {
  storeCourses('A', [{ id: 1 }])
  forgetCourses()
  expect(loadCourses('A')).toBeNull()
})

it('ignores damaged or blocked storage', () => {
  localStorage.setItem('moedc-courses', '{')
  expect(loadCourses('A')).toBeNull()
  vi.stubGlobal('localStorage', undefined)
  expect(loadCourses('A')).toBeNull()
})
