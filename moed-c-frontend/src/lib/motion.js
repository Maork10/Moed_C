import { useEffect, useRef, useState } from 'react'

export const prefersStill = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** Follows `target` smoothly. Returns null while the target is null. */
export function useAnimatedNumber(target, duration = 700) {
  const [shown, setShown] = useState(target === null ? null : 0)
  const current = useRef(0)

  useEffect(() => {
    const from = current.current
    const start = performance.now()
    const length = prefersStill() ? 0 : duration
    let frame = requestAnimationFrame(function step(now) {
      if (target === null) {
        current.current = 0
        return setShown(null)
      }
      const progress = length ? Math.min(1, Math.max(0, now - start) / length) : 1
      current.current = from + (target - from) * (1 - (1 - progress) ** 4)
      setShown(current.current)
      if (progress < 1) frame = requestAnimationFrame(step)
    })
    return () => cancelAnimationFrame(frame)
  }, [target, duration])

  return shown
}

const PAPERS = ['#D9FF4A', '#B79CFF', '#FFFFFF', '#5B2BD9']

/** Throws pieces of paper from the middle of `element`, or from the top of the screen if it scrolled away. */
export function celebrate(element) {
  if (!element || prefersStill()) return
  const box = element.getBoundingClientRect()
  const top = Math.max(80, box.top + box.height / 2)
  for (let i = 0; i < 44; i++) {
    const paper = document.createElement('i')
    const size = 7 + Math.random() * 9
    Object.assign(paper.style, {
      position: 'fixed', zIndex: 60, pointerEvents: 'none',
      left: `${box.left + box.width / 2}px`, top: `${top}px`,
      width: `${size}px`, height: `${size * 0.6}px`, background: PAPERS[i % PAPERS.length],
    })
    document.body.append(paper)
    const angle = Math.random() * Math.PI * 2
    const reach = 90 + Math.random() * 210
    const x = Math.cos(angle) * reach
    const y = Math.sin(angle) * reach - 90
    const turn = Math.random() * 900 - 450
    paper.animate(
      [
        { transform: 'translate(0, 0)', opacity: 1 },
        { transform: `translate(${x}px, ${y}px) rotate(${turn}deg)`, opacity: 1, offset: 0.4, easing: 'ease-in' },
        { transform: `translate(${x * 1.2}px, ${y + 320}px) rotate(${turn * 2}deg)`, opacity: 0 },
      ],
      { duration: 1500 + Math.random() * 700, easing: 'cubic-bezier(0.1, 0.8, 0.3, 1)' },
    ).onfinish = () => paper.remove()
  }
}
