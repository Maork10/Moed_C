import { supabase } from './supabase'

const API_URL = '/api'

const FILE_ERRORS = ['not_a_pdf', 'unreadable', 'no_courses', 'too_many_pages', 'too_large']

/** `code` is a key of the `errors` texts in i18n.js. */
export class ApiError extends Error {
  constructor(code) {
    super(code)
    this.code = code
  }
}

async function request(path, { method = 'GET', json, form } = {}) {
  const { data } = await supabase.auth.getSession()
  if (!data.session) throw new ApiError('signed_out')

  const headers = { Authorization: `Bearer ${data.session.access_token}` }
  if (json) headers['Content-Type'] = 'application/json'

  let response
  try {
    response = await fetch(API_URL + path, { method, headers, body: json ? JSON.stringify(json) : form })
  } catch {
    throw new ApiError('network')
  }
  if (response.status === 204) return null

  const body = await response.json().catch(() => null)
  if (response.ok) return body
  if (response.status === 401) throw new ApiError('signed_out')
  // Vercel answers this by itself for a very large file.
  if (response.status === 413) throw new ApiError('too_large')
  if (FILE_ERRORS.includes(body?.detail)) throw new ApiError(body.detail)
  throw new ApiError(response.status === 422 ? 'invalid' : 'server')
}

export const api = {
  /** The server stops when nobody uses it. Called as soon as the site opens. */
  wake: () => fetch(`${API_URL}/health`).catch(() => {}),
  list: () => request('/courses/'),
  add: (course) => request('/courses/', { method: 'POST', json: course }),
  update: (id, changes) => request(`/courses/${id}`, { method: 'PUT', json: changes }),
  remove: (id) => request(`/courses/${id}`, { method: 'DELETE' }),
  preview: (file) => {
    const form = new FormData()
    form.append('file', file)
    return request('/transcript/preview', { method: 'POST', form })
  },
  /** Erases all the courses of the student and saves these. */
  replaceAll: (courses) => request('/courses/', { method: 'PUT', json: { courses } }),
}
