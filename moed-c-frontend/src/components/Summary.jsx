import { useState } from 'react'
import { format, formatCredits, neededAverage } from '../lib/grades'
import { useLanguage } from '../lib/i18n'
import { useAnimatedNumber } from '../lib/motion'
import { useSaved } from '../lib/storage'
import Ring from './Ring'

export function Averages({ stats, simulated, target, percent, onPercent, ringRef }) {
  const { t } = useLanguage()
  const [total, setTotal] = useSaved('degree-credits')
  const shown = simulated ?? stats
  const average = useAnimatedNumber(shown.average)
  const progress = Number(total) > 0 ? Math.min(100, (shown.earned / Number(total)) * 100) : 0

  return (
    <section>
      <div ref={ringRef}>
        <Ring value={shown.average} goal={target} ghost={simulated && stats.average} isSimulated={Boolean(simulated)}>
          <p className="text-sm font-medium text-lilac">{simulated ? t.simulated : t.average}</p>
          <p className={`text-5xl font-extrabold tabular-nums tracking-tight transition-colors ${simulated ? 'text-marker' : 'text-white'}`}>
            <span aria-hidden="true">{format(average)}</span>
            <span className="sr-only" data-testid="average">{format(shown.average)}</span>
          </p>
          {simulated && <p className="text-sm text-lilac"><span className="tabular-nums">{format(stats.average)}</span> {t.now}</p>}
        </Ring>
      </div>

      <dl className="mx-auto mt-4 max-w-sm space-y-4">
        {shown.judaicAverage !== null && (
          <div>
            <div className="flex items-center justify-between gap-4">
              <dt className="font-semibold">{t.degreeAverage}</dt>
              <dd className="text-2xl font-bold tabular-nums">{format(shown.degreeAverage)}</dd>
            </div>
            <label className="mt-2 flex items-center justify-between gap-4 text-sm text-lilac">
              {t.judaicPercent}
              <input
                type="number" dir="ltr" min="0" max="100" step="any" placeholder="?" value={percent} onChange={(e) => onPercent(e.target.value)}
                className="h-11 w-20 rounded-xl border-2 border-lilac/50 bg-transparent text-center text-lg font-bold text-white placeholder:text-lilac focus:border-marker focus:outline-none"
              />
            </label>
            {shown.degreeAverage === null && <p className="mt-1 text-sm text-lilac">{t.judaicMissing}</p>}
          </div>
        )}
        <div>
          <div className="flex items-center justify-between gap-4">
            <dt className="font-semibold">{t.creditsEarned}</dt>
            <dd className="flex items-center gap-2 text-2xl font-bold tabular-nums">
              {formatCredits(shown.earned)}
              <span className="text-sm font-normal text-lilac">{t.of}</span>
              <input
                type="number" dir="ltr" min="1" max="400" placeholder="?" aria-label={t.degreeTotal} title={t.degreeTotal}
                value={total} onChange={(e) => setTotal(e.target.value)}
                className="h-11 w-20 rounded-xl border-2 border-lilac/50 bg-transparent text-center text-lg font-bold text-white placeholder:text-lilac focus:border-marker focus:outline-none"
              />
            </dd>
          </div>
          {progress > 0 && (
            <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-plum">
              <div className="h-full rounded-full bg-lilac" style={{ width: `${progress}%`, transition: 'width 0.8s var(--glide)' }} />
            </div>
          )}
        </div>
      </dl>
    </section>
  )
}

export function Goal({ stats, target, onTarget }) {
  const { t } = useLanguage()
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
    <section className="rounded-3xl bg-marker p-6">
      <h2 className="text-2xl font-extrabold">{t.goal}</h2>
      <p role="status" className="mb-4 mt-1 text-lg font-medium leading-snug">{message}</p>
      <div className="grid grid-cols-2 items-end gap-3">
        <label className="label text-night">
          {t.goalTarget}
          <input type="number" dir="ltr" min="0" max="100" step="any" className="field border-night font-bold" value={target} onChange={(e) => onTarget(e.target.value)} />
        </label>
        <label className="label text-night">
          {t.goalCredits}
          <input type="number" dir="ltr" min="0" step="any" className="field border-night font-bold" value={credits} onChange={(e) => setTypedCredits(e.target.value)} />
        </label>
      </div>
    </section>
  )
}
