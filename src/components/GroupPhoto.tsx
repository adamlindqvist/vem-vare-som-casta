import { useEffect, useRef, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { takeOff } from '../lib/flight'
import { fullName } from '../lib/format'
import type { RosterMember } from '../lib/types'

/** More than this and the figures get too small to make out. */
const MAX_FIGURES = 24
/** Up to this many fit in one row; more go in two rows. */
const ONE_ROW = 9

/** The part of each 1600x1200 render a figure box shows (see .group-photo in styles.css). */
const CROP = { x: 250, y: 260, w: 1000, h: 760 }
/** Hit masks are the crop at this resolution. */
const MASK_W = 100
const MASK_H = 76
/** Without a mask (not loaded yet, or the canvas can't be read), the middle of the box counts as the figure. */
const FALLBACK = { top: 0.05, side: 0.33 }

/** Center first, then alternating left and right, so the first members end up in the middle. */
function centerOut<T>(items: T[]): T[] {
  const out: T[] = []
  items.forEach((item, i) => (i % 2 ? out.unshift(item) : out.push(item)))
  return out
}

/** Which pixels of the cropped render are part of the character, from its alpha channel. */
function buildMask(img: HTMLImageElement): Uint8Array | null {
  try {
    const scale = img.naturalWidth / 1600
    const canvas = document.createElement('canvas')
    canvas.width = MASK_W
    canvas.height = MASK_H
    const ctx = canvas.getContext('2d', { willReadFrequently: true })
    if (!ctx) return null
    ctx.drawImage(img, CROP.x * scale, CROP.y * scale, CROP.w * scale, CROP.h * scale, 0, 0, MASK_W, MASK_H)
    const data = ctx.getImageData(0, 0, MASK_W, MASK_H).data
    const mask = new Uint8Array(MASK_W * MASK_H)
    for (let i = 0; i < mask.length; i++) mask[i] = data[i * 4 + 3] > 40 ? 1 : 0
    return mask
  } catch {
    return null // tainted canvas: the render was served without CORS
  }
}

/**
 * The guild lined up like a group photo, built from Blizzard's character renders.
 * The renders share one scale and camera, so a tauren stands taller than an undead, as in the game.
 * Highest rank and level stand front and center; hidden when no member has a render yet.
 * A clicked figure flies over to its paper doll on the character page (src/lib/flight.ts).
 * Figures overlap, so hover follows the drawn character (its alpha mask), front row first.
 */
export function GroupPhoto({ members }: { members: RosterMember[] }) {
  const sectionRef = useRef<HTMLElement>(null)
  const masks = useRef(new Map<string, Uint8Array | null>())
  const [hovered, setHovered] = useState<string | null>(null)
  const [live, setLive] = useState(false)
  useEffect(() => {
    // Renders that finished loading before hydration never fire onLoad here.
    sectionRef.current?.querySelectorAll<HTMLElement>('.group-photo__figure').forEach((figure) => {
      const img = figure.querySelector('img')
      if (img?.complete && img.naturalWidth > 0) masks.current.set(figure.dataset.slug!, buildMask(img))
    })
    setLive(true)
  }, [])

  const posed = members
    .filter((m): m is RosterMember & { render: string } => Boolean(m.render))
    .sort((a, b) => a.rank - b.rank || b.level - a.level)
    .slice(0, MAX_FIGURES)
  if (posed.length === 0) return null

  const frontCount = posed.length <= ONE_ROW ? posed.length : Math.ceil(posed.length / 2)
  const rows = [posed.slice(frontCount), posed.slice(0, frontCount)].filter((r) => r.length > 0)

  /** The front-most figure drawn under the pointer: later in the DOM is painted on top. */
  function figureAt(x: number, y: number): string | null {
    const figures = sectionRef.current?.querySelectorAll<HTMLElement>('.group-photo__figure') ?? []
    for (let i = figures.length - 1; i >= 0; i--) {
      const box = figures[i].getBoundingClientRect()
      const fx = (x - box.left) / box.width
      const fy = (y - box.top) / box.height
      if (fx < 0 || fx >= 1 || fy < 0 || fy >= 1) continue
      const slug = figures[i].dataset.slug!
      const mask = masks.current.get(slug)
      const hit = mask
        ? mask[Math.floor(fy * MASK_H) * MASK_W + Math.floor(fx * MASK_W)] === 1
        : fy >= FALLBACK.top && fx >= FALLBACK.side && fx <= 1 - FALLBACK.side
      if (hit) return slug
    }
    return null
  }

  return (
    <section
      ref={sectionRef}
      className={`group-photo${live ? ' group-photo--live' : ''}`}
      aria-label="Guilden"
      onPointerMove={(e) => setHovered(figureAt(e.clientX, e.clientY))}
      onPointerLeave={() => setHovered(null)}
    >
      {rows.map((row, i) => (
        <div
          key={i}
          className={`group-photo__row${i === 0 && rows.length > 1 ? ' group-photo__row--back' : ''}`}
          style={{ '--n': row.length } as React.CSSProperties}
        >
          {centerOut(row).map((m, pos) => (
            <figure
              className={`group-photo__figure${hovered === m.slug ? ' is-hovered' : ''}`}
              key={m.slug}
              data-slug={m.slug}
              // Steps from the middle, for the front page intro (.stage--intro).
              style={{ '--from-center': Math.abs(pos - (row.length - 1) / 2) } as React.CSSProperties}
            >
              <img
                src={m.render}
                alt=""
                loading="lazy"
                decoding="async"
                crossOrigin="anonymous"
                onLoad={(e) => masks.current.set(m.slug, buildMask(e.currentTarget))}
              />
              <Link
                to="/character/$slug"
                params={{ slug: m.slug }}
                className="group-photo__hit"
                viewTransition
                onClick={(e) => {
                  // A modified click opens a new tab, so nothing leaves the photo.
                  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
                  takeOff(m.slug, e.currentTarget.closest('.group-photo__figure')!.querySelector('img'))
                }}
              >
                <span className="group-photo__name">
                  {fullName(m.name, m.surname)}
                  <small>
                    Level {m.level} {m.className}
                  </small>
                </span>
              </Link>
            </figure>
          ))}
        </div>
      ))}
    </section>
  )
}
