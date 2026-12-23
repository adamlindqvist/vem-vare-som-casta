import { useEffect, useState, type RefObject } from 'react'

/** True from the first time at least `share` of the element is on screen. */
export function useInView(ref: RefObject<Element | null>, share = 0.4) {
  const [inView, setInView] = useState(false)
  useEffect(() => {
    if (!ref.current) return
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return
        setInView(true)
        io.disconnect()
      },
      { threshold: share },
    )
    io.observe(ref.current)
    return () => io.disconnect()
  }, [ref, share])
  return inView
}

export const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches
