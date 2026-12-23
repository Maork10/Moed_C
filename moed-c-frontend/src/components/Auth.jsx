import { useState } from 'react'
import { errorText, useLanguage } from '../lib/i18n'
import { supabase } from '../lib/supabase'

export default function Auth({ isRecovering, onRecovered }) {
  const { t, toggle } = useLanguage()
  // 'signIn', 'signUp', 'forgot' or 'recover'
  const [mode, setMode] = useState(isRecovering ? 'recover' : 'signIn')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [isBusy, setIsBusy] = useState(false)
  const [error, setError] = useState(null)
  const [notice, setNotice] = useState('')

  const switchTo = (next) => {
    setMode(next)
    setError(null)
    setNotice('')
  }

  const actions = {
    signIn: () => supabase.auth.signInWithPassword({ email, password }),
    signUp: () => supabase.auth.signUp({ email, password }),
    forgot: () => supabase.auth.resetPasswordForEmail(email, { redirectTo: window.location.origin }),
    recover: () => supabase.auth.updateUser({ password }),
  }

  const submit = async (event) => {
    event.preventDefault()
    setIsBusy(true)
    setError(null)
    setNotice('')
    const { data, error: failure } = await actions[mode]()
    setIsBusy(false)
    if (failure) {
      // Network failures have no code from Supabase.
      setError(failure.name === 'AuthRetryableFetchError' ? { code: 'network' } : failure)
    } else if (mode === 'recover') {
      onRecovered()
    } else if (mode === 'forgot') {
      setNotice(t.resetSent)
    } else if (mode === 'signUp' && !data.session) {
      setMode('signIn')
      setNotice(t.checkEmail)
    }
  }

  const submitText = { signIn: t.signIn, signUp: t.signUp, forgot: t.sendLink, recover: t.savePassword }[mode]
  const isNewPassword = mode === 'signUp' || mode === 'recover'

  return (
    <main className="flex min-h-screen flex-col items-center justify-center p-4">
      <div className="w-full max-w-sm">
        <div className="mb-8 text-center">
          <img src="/logo.png" alt="" width="72" height="72" className="mx-auto mb-4 rounded-2xl" />
          <h1 className="text-3xl font-bold text-moed-indigo">Moed C</h1>
          <p className="mt-1 text-slate-600">{t.tagline}</p>
        </div>

        <form onSubmit={submit} className="card space-y-4 p-6">
          {mode !== 'recover' && (
            <label className="label">
              {t.email}
              <input
                type="email" dir="ltr" required autoComplete="email" className="field"
                value={email} onChange={(e) => setEmail(e.target.value)}
              />
            </label>
          )}
          {mode !== 'forgot' && (
            <label className="label">
              {mode === 'recover' ? t.newPassword : t.password}
              <input
                type="password" dir="ltr" required className="field"
                minLength={isNewPassword ? 8 : undefined}
                autoComplete={isNewPassword ? 'new-password' : 'current-password'}
                value={password} onChange={(e) => setPassword(e.target.value)}
              />
              {isNewPassword && <span className="mt-1 block text-xs font-normal">{t.passwordHint}</span>}
            </label>
          )}
          {error && <p role="alert" className="text-sm text-red-700">{errorText(t, error)}</p>}
          {notice && <p role="status" className="text-sm text-moed-green">{notice}</p>}
          <button type="submit" disabled={isBusy} className="btn-primary w-full">{submitText}</button>
          {mode === 'signIn' && (
            <button type="button" onClick={() => switchTo('forgot')} className="block w-full text-sm text-moed-card hover:underline">
              {t.forgot}
            </button>
          )}
        </form>

        <div className="mt-6 space-y-4 text-center text-sm">
          {mode === 'forgot' && (
            <button type="button" onClick={() => switchTo('signIn')} className="font-semibold text-moed-card hover:underline">{t.back}</button>
          )}
          {(mode === 'signIn' || mode === 'signUp') && (
            <p>
              {mode === 'signIn' ? t.noAccount : t.haveAccount}{' '}
              <button
                type="button" className="font-semibold text-moed-card hover:underline"
                onClick={() => switchTo(mode === 'signIn' ? 'signUp' : 'signIn')}
              >
                {mode === 'signIn' ? t.signUp : t.signIn}
              </button>
            </p>
          )}
          <button type="button" onClick={toggle} className="text-slate-600 hover:underline">{t.switchTo}</button>
        </div>
      </div>
    </main>
  )
}
