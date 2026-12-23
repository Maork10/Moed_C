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

export function useSaved(key) {
  const [value, setValue] = useState(() => load(key))
  return [value, (next) => { setValue(next); store(key, next) }]
}
