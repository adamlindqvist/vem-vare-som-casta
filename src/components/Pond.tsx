import { useRef } from 'react'
import { useInView } from '../lib/useInView'

/** [sideways, up] in SVG units for each drop of the splash. */
const DROPS = [[-34, 26], [-24, 42], [-13, 52], [-4, 38], [6, 56], [15, 44], [25, 36], [35, 22]]

/** Water with a bobbing float. With `caught`, a fish leaps out with a splash the first time it's on screen. */
export function Pond({ caught }: { caught: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  const inView = useInView(ref, 0.8)
  return (
    <div ref={ref} className={`pond${caught && inView ? ' pond--splash' : ''}`} aria-hidden="true">
      <svg className="pond__scene" viewBox="0 0 160 90">
        <g className="pond__fish">
          <path d="M-17,0 C-10,-9 5,-9 13,-1 L22,-8 L20,1 L23,9 L13,3 C5,9 -10,8 -17,0 Z" />
          <circle cx="-10" cy="-1.5" r="1.4" />
        </g>
        <g className="pond__float">
          <g className="pond__bob">
            <path className="pond__line" d="M80,37 Q112,18 170,-30" />
            <path className="pond__stick" d="M80,37 V48" />
            <path className="pond__top" d="M70,57 A10,10 0 0 1 90,57 Z" />
            <path className="pond__bottom" d="M70,57 A10,10 0 0 0 90,57 Z" />
          </g>
        </g>
        {DROPS.map(([x, y], i) => (
          <circle key={i} className="pond__drop" cx="80" cy="58" r={i % 3 ? 2 : 2.8} style={{ '--x': `${x}px`, '--y': `${-y}px` } as React.CSSProperties} />
        ))}
        <ellipse className="pond__ripple" cx="80" cy="60" rx="34" ry="6" />
        <ellipse className="pond__ripple" cx="80" cy="60" rx="34" ry="6" />
      </svg>
      <div className="pond__water" />
    </div>
  )
}
