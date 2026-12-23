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

/**
 * True once the element has been scrolled well into view (below the sticky header, above the bottom fifth of the
 * window), false again when all of it has left the window, so an animation plays where people look and can replay.
 */
export function useOnScreen(ref: RefObject<Element | null>) {
  const [onScreen, setOnScreen] = useState(false)
  useEffect(() => {
    if (!ref.current) return
    // Not exactly 1: rounding can keep the ratio just below it.
    const enter = new IntersectionObserver((entries) => entries[entries.length - 1].intersectionRatio >= 0.95 && setOnScreen(true), {
      rootMargin: '-64px 0px -20% 0px',
      threshold: 0.95,
    })
    const leave = new IntersectionObserver((entries) => !entries[entries.length - 1].isIntersecting && setOnScreen(false))
    enter.observe(ref.current)
    leave.observe(ref.current)
    return () => {
      enter.disconnect()
      leave.disconnect()
    }
  }, [ref])
  return onScreen
}

export const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches
