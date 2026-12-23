// The C of the logo: three quarters of a circle, drawn like the letter, from the top.
const RADIUS = 80
const point = (percent, radius) => {
  const angle = ((-45 - (percent / 100) * 270) * Math.PI) / 180
  return [100 + radius * Math.cos(angle), 100 + radius * Math.sin(angle)]
}
const [START, END] = [point(0, RADIUS), point(100, RADIUS)]
const PATH = `M${START}A${RADIUS} ${RADIUS} 0 1 0 ${END}`

const arc = { d: PATH, fill: 'none', pathLength: 100 }

function Tick({ percent, className }) {
  const [x1, y1] = point(percent, RADIUS - 17)
  const [x2, y2] = point(percent, RADIUS + 17)
  return <line {...{ x1, y1, x2, y2 }} strokeWidth="3" className={className} />
}

/** A gauge from 0 to 100. `goal` and `ghost` are marks on it: the target and the real average. */
export default function Ring({ value, goal, ghost, isSimulated, children }) {
  return (
    <div className="relative mx-auto aspect-square w-full max-w-[19rem]">
      <svg viewBox="0 0 200 200" aria-hidden="true" className="h-full w-full overflow-visible">
        <path {...arc} strokeWidth="26" className="stroke-plum" />
        <path
          {...arc} strokeWidth="26" strokeDasharray={`${value ?? 0} 100`}
          className={`draw ${isSimulated ? 'stroke-marker' : 'stroke-lilac'}`}
          style={{ transition: 'stroke-dasharray 0.6s var(--glide), stroke 0.4s' }}
        />
        {ghost != null && <Tick percent={ghost} className="stroke-night" />}
        {goal > 0 && <Tick percent={goal} className="stroke-white" />}
      </svg>
      <div className="absolute inset-0 grid place-content-center text-center">{children}</div>
    </div>
  )
}

export function Logo({ className = '' }) {
  return (
    <svg viewBox="0 0 200 200" aria-hidden="true" className={className}>
      <path {...arc} strokeWidth="40" stroke="currentColor" />
    </svg>
  )
}

export function Spinner() {
  return (
    <svg viewBox="0 0 200 200" aria-hidden="true" className="mx-auto h-24 w-24">
      <path {...arc} strokeWidth="32" className="stroke-plum" />
      <path {...arc} strokeWidth="32" className="loop stroke-marker" />
    </svg>
  )
}
