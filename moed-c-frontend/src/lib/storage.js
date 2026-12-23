import { useState } from 'react'

/** Small preferences kept in the browser. Storage can be blocked, so a failure is ignored. */
export function load(key) {
  try {
    return localStorage.getItem(`moedc-${key}`) ?? ''
  } catch {
    return ''
  }
}

export function store(key, value) {
  try {
    localStorage.setItem(`moedc-${key}`, value)
  } catch {
    // The preference is lost on reload, nothing else.
  }
}

/** The last courses received, shown while the server wakes up. They belong to one user. */
export function loadCourses(userId) {
  try {
    const saved = JSON.parse(load('courses'))
    return saved.userId === userId && saved.courses.length > 0 ? saved.courses : null
  } catch {
    return null
  }
}

export const storeCourses = (userId, courses) => store('courses', JSON.stringify({ userId, courses }))
export const forgetCourses = () => store('courses', '')

export function useSaved(key) {
  const [value, setValue] = useState(() => load(key))
  return [value, (next) => { setValue(next); store(key, next) }]
}
