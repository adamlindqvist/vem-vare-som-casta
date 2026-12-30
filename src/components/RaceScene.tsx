import { useEffect, useRef, useState } from 'react'
import { raceScene } from '../lib/wow'

/** The race's home across the top of a character's page, behind everything, fading into the page color further down. */
export function RaceScene({ raceName }: { raceName: string }) {
  const src = raceScene(raceName)
  // Fades in once it has loaded; it may have loaded before React took over the page.
  const ref = useRef<HTMLImageElement>(null)
  const [ready, setReady] = useState(false)
  useEffect(() => {
    if (ref.current?.complete && ref.current.naturalWidth > 0) setReady(true)
  }, [])
  if (!src) return null
  return (
    <div className={`scene${ready ? ' scene--ready' : ''}`} aria-hidden="true">
      <img ref={ref} src={src} alt="" onLoad={() => setReady(true)} />
    </div>
  )
}
