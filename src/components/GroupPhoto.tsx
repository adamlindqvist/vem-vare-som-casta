import { Link } from '@tanstack/react-router'
import type { RosterMember } from '../lib/types'

/** More than this and the figures get too small to make out. */
const MAX_FIGURES = 24
/** Up to this many fit in one row; more go in two rows. */
const ONE_ROW = 9

/** Center first, then alternating left and right, so the first members end up in the middle. */
function centerOut<T>(items: T[]): T[] {
  const out: T[] = []
  items.forEach((item, i) => (i % 2 ? out.unshift(item) : out.push(item)))
  return out
}

/**
 * The guild lined up like a group photo, built from Blizzard's character renders.
 * The renders share one scale and camera, so a tauren stands taller than an undead, as in the game.
 * Highest rank and level stand front and center; hidden when no member has a render yet.
 */
export function GroupPhoto({ members }: { members: RosterMember[] }) {
  const posed = members
    .filter((m): m is RosterMember & { render: string } => Boolean(m.render))
    .sort((a, b) => a.rank - b.rank || b.level - a.level)
    .slice(0, MAX_FIGURES)
  if (posed.length === 0) return null

  const frontCount = posed.length <= ONE_ROW ? posed.length : Math.ceil(posed.length / 2)
  const rows = [posed.slice(frontCount), posed.slice(0, frontCount)].filter((r) => r.length > 0)

  return (
    <section className="group-photo" aria-label="The guild">
      {rows.map((row, i) => (
        <div
          key={i}
          className={`group-photo__row${i === 0 && rows.length > 1 ? ' group-photo__row--back' : ''}`}
          style={{ '--n': row.length } as React.CSSProperties}
        >
          {centerOut(row).map((m) => (
            <figure className="group-photo__figure" key={m.slug}>
              <img src={m.render} alt="" loading="lazy" decoding="async" />
              <Link to="/character/$slug" params={{ slug: m.slug }} className="group-photo__hit">
                <span className="group-photo__name">
                  {m.name}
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
