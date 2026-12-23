import { useState } from 'react'
import { errorText, useLanguage } from '../lib/i18n'
import { supabase } from '../lib/supabase'
import { Logo } from './Ring'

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
    <main className="relative grid min-h-dvh items-center overflow-hidden bg-night text-white">
      <svg viewBox="0 0 200 200" aria-hidden="true" className="pointer-events-none absolute -bottom-1/4 -start-1/4 h-[120%] max-w-none sm:-start-[8%]">
        <path d="M156.6 43.4A80 80 0 1 0 156.6 156.6" pathLength="100" strokeDasharray="100 100" fill="none" strokeWidth="26" className="draw stroke-plum" />
      </svg>
      <button type="button" onClick={toggle} className="btn absolute end-4 top-4 z-10 hover:bg-plum">{t.switchTo}</button>

      <div className="relative mx-auto grid w-full max-w-5xl items-center gap-8 px-4 py-16 sm:px-8 lg:grid-cols-[1fr_24rem] lg:gap-16">
        <div>
          <p className="mb-6 flex items-center gap-2 text-xl font-extrabold"><Logo className="h-8 w-8 text-marker" /> Moed C</p>
          <h1 className="text-5xl font-extrabold leading-[1.15] sm:text-7xl lg:text-8xl">
            {t.moeds.slice(0, 2).map((name, i) => (
              <span key={name} aria-hidden="true" className="hidden text-lilac/70 sm:block">
                <span className="stroke stroke-out" style={{ '--delay': `${0.5 + i * 0.5}s` }}>{name}</span>
              </span>
            ))}
            <span className="stroke stroke-marker ms-[0.18em] text-night" style={{ '--delay': '1.4s' }}>{t.moeds[2]}</span>
          </h1>
          <p className="mt-6 max-w-md text-lg text-lilac sm:text-xl">{t.tagline}</p>
        </div>

        <div className="squared rise rounded-3xl p-6 text-night sm:p-8" style={{ '--delay': '0.2s' }}>
        <form onSubmit={submit} className="space-y-4">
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
          {error && <p role="alert" className="error">{errorText(t, error)}</p>}
          {notice && <p role="status" className="text-sm font-medium text-violet">{notice}</p>}
          <button type="submit" disabled={isBusy} className="btn-primary w-full">{submitText}</button>
          {mode === 'signIn' && (
            <button type="button" onClick={() => switchTo('forgot')} className="block w-full text-sm text-violet hover:underline">
              {t.forgot}
            </button>
          )}
        </form>

        <div className="mt-6 space-y-4 text-center text-sm">
          {mode === 'forgot' && (
            <button type="button" onClick={() => switchTo('signIn')} className="font-semibold text-violet hover:underline">{t.back}</button>
          )}
          {(mode === 'signIn' || mode === 'signUp') && (
            <p>
              {mode === 'signIn' ? t.noAccount : t.haveAccount}{' '}
              <button
                type="button" className="font-semibold text-violet hover:underline"
                onClick={() => switchTo(mode === 'signIn' ? 'signUp' : 'signIn')}
              >
                {mode === 'signIn' ? t.signUp : t.signIn}
              </button>
            </p>
          )}
        </div>
        </div>
      </div>
    </main>
  )
}
