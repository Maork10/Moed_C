import { useEffect, useMemo, useState } from 'react'
import Auth from './components/Auth'
import Dashboard from './components/Dashboard'
import { LanguageContext, texts } from './lib/i18n'
import { api } from './lib/api'
import { forgetCourses, load, store } from './lib/storage'
import { supabase } from './lib/supabase'

const firstLanguage = () => {
  const saved = load('lang')
  if (texts[saved]) return saved
  return navigator.language?.startsWith('he') ? 'he' : 'en'
}

export default function App() {
  const [lang, setLang] = useState(firstLanguage)
  // undefined until Supabase has checked for a saved session
  const [userId, setUserId] = useState(undefined)
  const [isRecovering, setIsRecovering] = useState(false)

  useEffect(() => {
    document.documentElement.lang = lang
    document.documentElement.dir = lang === 'he' ? 'rtl' : 'ltr'
    store('lang', lang)
  }, [lang])

  useEffect(() => {
    api.wake()
  }, [])

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY') setIsRecovering(true)
      if (event === 'SIGNED_OUT') {
        setIsRecovering(false)
        forgetCourses()
      }
      setUserId(session?.user.id ?? null)
    })
    return () => data.subscription.unsubscribe()
  }, [])

  const language = useMemo(
    () => ({ lang, t: texts[lang], toggle: () => setLang(lang === 'he' ? 'en' : 'he') }),
    [lang],
  )

  let screen = null
  if (userId && !isRecovering) screen = <Dashboard key={userId} userId={userId} />
  else if (userId !== undefined) {
    screen = <Auth key={isRecovering} isRecovering={isRecovering} onRecovered={() => setIsRecovering(false)} />
  }
  return <LanguageContext.Provider value={language}>{screen}</LanguageContext.Provider>
}
