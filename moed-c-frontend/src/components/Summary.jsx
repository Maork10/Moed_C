import { useState } from 'react'
import { format, formatCredits, neededAverage } from '../lib/grades'
import { useLanguage } from '../lib/i18n'
import { load, store } from '../lib/storage'

const useSaved = (key) => {
  const [value, setValue] = useState(() => load(key))
  return [value, (next) => { setValue(next); store(key, next) }]
}

export function Averages({ stats, simulated }) {
  const { t } = useLanguage()
  const [total, setTotal] = useSaved('degree-credits')
  const shown = simulated ?? stats
  const progress = Number(total) > 0 ? Math.min(100, (shown.earned / Number(total)) * 100) : 0

  return (
    <section className="rounded-2xl bg-moed-indigo p-6 text-white">
      <p className="text-violet-200">{simulated ? t.simulated : t.average}</p>
      <p className="text-6xl font-bold tabular-nums tracking-tight" data-testid="average">{format(shown.average)}</p>
      {simulated && <p className="mt-1 text-violet-200">{format(stats.average)} {t.now}</p>}
      {shown.degreeAverage !== null && (
        <p className="mt-4 border-t border-white/20 pt-4">
          <span className="flex justify-between font-semibold">{t.degreeAverage} <span className="tabular-nums">{format(shown.degreeAverage)}</span></span>
          <span className="text-sm text-violet-200">{t.degreeHint}</span>
        </p>
      )}
      <div className="mt-4 border-t border-white/20 pt-4">
        <p className="flex justify-between font-semibold">
          {t.creditsEarned}
          <span className="tabular-nums">{formatCredits(shown.earned)}{Number(total) > 0 && ` ${t.of} ${total}`}</span>
        </p>
        {Number(total) > 0 && (
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/20">
            <div className="h-full rounded-full bg-emerald-400" style={{ width: `${progress}%` }} />
          </div>
        )}
        <label className="mt-3 flex items-center justify-between gap-3 text-sm text-violet-200">
          {t.degreeTotal}
          <input
            type="number" dir="ltr" min="1" max="400" value={total} onChange={(e) => setTotal(e.target.value)}
            className="min-h-11 w-20 rounded-lg border border-white/30 bg-white/10 px-2 text-center text-white focus:outline-none focus:ring-2 focus:ring-white"
          />
        </label>
      </div>
    </section>
  )
}

export function Goal({ stats }) {
  const { t } = useLanguage()
  const [target, setTarget] = useSaved('target')
  // Starts from the courses without a grade, until the student types another number.
  const [typedCredits, setTypedCredits] = useState(null)
  const credits = typedCredits ?? (stats.pending ? formatCredits(stats.pending) : '')

  const isReady = Number(target) > 0 && Number(target) <= 100 && Number(credits) > 0
  const needed = isReady ? neededAverage(stats, Number(target), Number(credits)) : null

  let message = t.goalEmpty
  if (needed !== null) {
    if (needed <= 0) message = t.goalDone
    else if (needed > 100) message = t.goalImpossible(needed.toFixed(1))
    // Rounded up, so that the grade shown is always enough.
    else message = t.goalNeed((Math.ceil(needed * 10 - 1e-9) / 10).toFixed(1))
  }

  return (
    <section className="card p-6">
      <h2 className="mb-3 text-lg font-bold text-moed-indigo">{t.goal}</h2>
      <div className="grid grid-cols-2 items-end gap-3">
        <label className="label">
          {t.goalTarget}
          <input type="number" dir="ltr" min="0" max="100" step="any" className="field" value={target} onChange={(e) => setTarget(e.target.value)} />
        </label>
        <label className="label">
          {t.goalCredits}
          <input type="number" dir="ltr" min="0" step="any" className="field" value={credits} onChange={(e) => setTypedCredits(e.target.value)} />
        </label>
      </div>
      <p role="status" className="mt-3 text-sm">{message}</p>
    </section>
  )
}
