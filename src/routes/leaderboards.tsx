import { useEffect, useRef, useState } from 'react'
import { Link, createFileRoute, useHydrated, useNavigate } from '@tanstack/react-router'
import { UpdatedAt } from '../components/UpdatedAt'
import { loadLeaderboards } from '../lib/data'
import { formatNumber, fullName } from '../lib/format'
import { reducedMotion, useInView } from '../lib/useInView'
import { classColor, classIcon } from '../lib/wow'
import type { Leaderboard, LeaderRow } from '../lib/types'

type Period = 'week' | 'all'
type Search = { period?: Period }

export const Route = createFileRoute('/leaderboards')({
  validateSearch: (s: Record<string, unknown>): Search => ({ period: s.period === 'week' ? 'week' : undefined }),
  loader: () => loadLeaderboards(),
  head: () => ({ meta: [{ title: 'Topplistor' }] }),
  component: Leaderboards,
})

const dayMonth = (date: string) =>
  // "6 dec." → "6 dec", so it can end a sentence.
  new Date(`${date}T00:00:00Z`).toLocaleDateString('sv-SE', { day: 'numeric', month: 'short', timeZone: 'UTC' }).replace(/\.$/, '')

const COUNT_MS = 900
/** Numbers already on screen this long after the page started loading are being read, so they stay put. */
const TOO_LATE_MS = 1000

/** Counts up from 0 the first time its board comes into view. Screen readers always get the real number. */
function CountUp({ value, inView }: { value: number; inView: boolean }) {
  const ref = useRef<HTMLSpanElement>(null)
  const prerendered = useRef(!useHydrated())
  const [shown, setShown] = useState<number | null>(null)
  const phase = useRef<'new' | 'waiting' | 'done'>('new')

  useEffect(() => {
    if (phase.current !== 'new') return
    const box = ref.current!.getBoundingClientRect()
    const visible = box.top < window.innerHeight && box.bottom > 0
    // inView already: a row that came in when the period was switched.
    if (reducedMotion() || inView || (visible && prerendered.current && performance.now() > TOO_LATE_MS)) {
      phase.current = 'done'
      return
    }
    phase.current = 'waiting'
    setShown(0)
    // Only decided once, when the row first shows.
  }, [])

  useEffect(() => {
    if (!inView || phase.current !== 'waiting') return
    let frame = 0
    const start = performance.now()
    const tick = (now: number) => {
      const t = Math.min(Math.max((now - start) / COUNT_MS, 0), 1)
      setShown(t < 1 ? Math.round(value * (1 - (1 - t) ** 3)) : null)
      if (t < 1) frame = requestAnimationFrame(tick)
      else phase.current = 'done'
    }
    frame = requestAnimationFrame(tick)
    return () => {
      // Switched period mid-count: show the new number straight away.
      cancelAnimationFrame(frame)
      phase.current = 'done'
      setShown(null)
    }
  }, [inView, value])

  const text = formatNumber(value)
  return (
    <span ref={ref} className="board__value" style={{ minWidth: `${text.length}ch` }}>
      <span className="visually-hidden">{text}</span>
      <span aria-hidden="true">{formatNumber(shown ?? value)}</span>
    </span>
  )
}

function Row({ r, place, inView }: { r: LeaderRow; place: number; inView: boolean }) {
  return (
    <li className={place === 1 ? 'board__row board__row--first' : 'board__row'}>
      <span className="board__place">{place}</span>
      <Link to="/character/$slug" params={{ slug: r.slug }} className="board__who" style={{ color: classColor(r.classId) }}>
        {classIcon(r.classId) && <img src={classIcon(r.classId)!} alt="" loading="lazy" />}
        {fullName(r.name, r.surname)}
      </Link>
      <CountUp value={r.value} inView={inView} />
    </li>
  )
}

function Board({ b, period }: { b: Leaderboard; period: Period }) {
  const rows = period === 'week' ? b.week : b.allTime
  const ref = useRef<HTMLElement>(null)
  const inView = useInView(ref)
  return (
    <section ref={ref} className={`panel board${inView ? ' board--seen' : ''}`}>
      <h3>{b.label}</h3>
      {b.about && <p className="board__about">{b.about}</p>}
      {rows.length === 0 ? (
        <p className="muted board__empty">{period === 'week' ? 'Ingen än den här veckan.' : 'Ingen än.'}</p>
      ) : (
        <ol className="board__rows">
          {/* Equal values share a place. */}
          {rows.map((r, i) => (
            <Row key={r.slug} r={r} place={rows.findIndex((x) => x.value === r.value) + 1 || i + 1} inView={inView} />
          ))}
        </ol>
      )}
    </section>
  )
}

function Leaderboards() {
  const data = Route.useLoaderData()
  const period: Period = Route.useSearch().period ?? 'all'
  const navigate = useNavigate({ from: '/leaderboards' })
  const setPeriod = (p: Period) => navigate({ search: { period: p === 'week' ? 'week' : undefined }, replace: true, resetScroll: false })

  if (!data) {
    return (
      <main className="page">
        <h1>Topplistor</h1>
        <p className="muted">Inga topplistor än. De skapas vid nästa datakörning.</p>
      </main>
    )
  }

  const groups = [...new Set(data.boards.map((b) => b.group))]
  const week = data.week.key.split('-W')[1].replace(/^0/, '')

  return (
    <main className="page">
      <div className="page-head">
        <div>
          <h1>Topplistor</h1>
          <p className="muted">
            {period === 'week'
              ? `Vecka ${week}, ${dayMonth(data.week.start)} – ${dayMonth(data.week.end)}. Räknas från måndag.`
              : `Totalt sedan karaktären skapades, för ${data.members} medlemmar.`}
          </p>
        </div>
        <div className="page-head__actions">
          <Link to="/firsts" className="button">
            Först i guilden
          </Link>
          <div className="segmented" role="group" aria-label="Period">
          <button type="button" aria-pressed={period === 'all'} onClick={() => setPeriod('all')}>
            Totalt
          </button>
          <button type="button" aria-pressed={period === 'week'} onClick={() => setPeriod('week')}>
            Den här veckan
          </button>
          </div>
        </div>
      </div>

      {groups.map((g) => (
        <section key={g} className="board-group">
          <h2>{g}</h2>
          <div className="board-grid">
            {data.boards
              .filter((b) => b.group === g)
              .map((b) => (
                <Board key={b.id} b={b} period={period} />
              ))}
          </div>
        </section>
      ))}
      <UpdatedAt fetchedAt={data.fetchedAt} />
    </main>
  )
}
