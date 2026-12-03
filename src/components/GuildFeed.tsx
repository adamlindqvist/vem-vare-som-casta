import { Link } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import { catchTime, catches, findMember, recordCatches } from '../lib/fishing'
import { dayAgo, formatDate } from '../lib/format'
import { classColor, classIcon } from '../lib/wow'
import type { GuildEvent, RosterMember } from '../lib/types'

/**
 * "Senaste i guilden": level-ups, achievements, joins and leaves from public/data/events.json
 * (src/server/events.ts), plus new all-time fishing records from content/catches.
 */
/** `dayOnly`: the time is known to the day, not the hour (level-ups). */
type Line = { key: string; t: number; dayOnly?: boolean; who: React.ReactNode; text: React.ReactNode }

const SHOWN = 8
const WINDOW = 30 * 24 * 3600_000

function Who({ e }: { e: Pick<GuildEvent, 'slug' | 'name' | 'classId' | 'link'> }) {
  const style = { color: classColor(e.classId) }
  const icon = classIcon(e.classId) && <img src={classIcon(e.classId)!} alt="" loading="lazy" />
  return e.link ? (
    <Link to="/character/$slug" params={{ slug: e.slug }} className="feed__who" style={style}>
      {icon}
      {e.name}
    </Link>
  ) : (
    <span className="feed__who" style={style}>
      {icon}
      {e.name}
    </span>
  )
}

function eventText(e: GuildEvent) {
  switch (e.kind) {
    case 'level':
      return (
        <>
          nådde <b>level {e.level}</b>
        </>
      )
    case 'achievement':
      return (
        <>
          fick achievement <b className="feed__achievement">{e.achievement}</b>
        </>
      )
    case 'joined':
      return 'gick med i guilden'
    case 'left':
      return 'lämnade guilden'
  }
}

/**
 * Fixed at build time; the browser updates the relative times after loading. Every row shows calendar days
 * ("i dag", "i går"), so rows with an exact time don't read differently from level-ups; the exact time is in the tooltip.
 */
function useNow(builtAt: number) {
  const [now, setNow] = useState(builtAt)
  useEffect(() => {
    setNow(Date.now())
    const id = setInterval(() => setNow(Date.now()), 60_000)
    return () => clearInterval(id)
  }, [])
  return now
}

export function GuildFeed({ events, members, builtAt }: { events: GuildEvent[]; members: RosterMember[]; builtAt: number }) {
  const [all, setAll] = useState(false)
  const now = useNow(builtAt)

  const fish: Line[] = recordCatches(catches).flatMap((c) => {
    const t = catchTime(c)
    if (t < builtAt - WINDOW) return []
    const m = findMember(c.character, members)
    return [
      {
        key: `fish-${c.id}`,
        t,
        who: m ? <Who e={{ ...m, link: true }} /> : <span className="feed__who">{c.character}</span>,
        text: (
          <>
            satte nytt fiskrekord: <Link to="/fishing">{c.fish}</Link> ({c.weight!.toLocaleString('en-GB')} lb)
          </>
        ),
      },
    ]
  })
  const lines = [
    ...events.map((e) => ({ key: `${e.kind}-${e.slug}-${e.t}-${e.achievement ?? ''}`, t: e.t, dayOnly: e.kind === 'level', who: <Who e={e} />, text: eventText(e) })),
    ...fish,
  ].sort((a, b) => b.t - a.t)

  return (
    <section>
      <div className="section-head">
        <h2>Senaste i guilden</h2>
      </div>
      {lines.length === 0 ? (
        <p className="muted">Inget har hänt de senaste 30 dagarna. Level-ups och achievements dyker upp här.</p>
      ) : (
        <>
          <ul className="feed">
            {(all ? lines : lines.slice(0, SHOWN)).map((l) => (
              <li key={l.key}>
                <span className="feed__text">
                  {l.who} {l.text}
                </span>
                <time dateTime={new Date(l.t).toISOString()} title={l.dayOnly ? formatDate(l.t) : new Date(l.t).toLocaleString('sv-SE', { dateStyle: 'medium', timeStyle: 'short' })} suppressHydrationWarning>
                  {dayAgo(l.t, now)}
                </time>
              </li>
            ))}
          </ul>
          {lines.length > SHOWN && (
            <button type="button" className="link-button" onClick={() => setAll((v) => !v)}>
              {all ? 'Visa färre' : `Visa alla ${lines.length}`}
            </button>
          )}
        </>
      )}
    </section>
  )
}
