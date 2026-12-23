import { useEffect, useState, type RefObject } from 'react'

/** True from the first time at least `share` of the element is on screen. `rootMargin` shrinks the area that counts. */
export function useInView(ref: RefObject<Element | null>, share = 0.4, rootMargin = '0px') {
  const [inView, setInView] = useState(false)
  useEffect(() => {
    if (!ref.current) return
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting || entry.intersectionRatio < share) return
        setInView(true)
        io.disconnect()
      },
      { threshold: share, rootMargin },
    )
    io.observe(ref.current)
    return () => io.disconnect()
  }, [ref, share, rootMargin])
  return inView
}
