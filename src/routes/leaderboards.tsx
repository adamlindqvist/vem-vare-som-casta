import { useRef } from 'react'
import { Link, createFileRoute, useNavigate } from '@tanstack/react-router'
import { UpdatedAt } from '../components/UpdatedAt'
import { loadLeaderboards } from '../lib/data'
import { formatNumber, fullName } from '../lib/format'
import { useInView } from '../lib/useInView'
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

function Row({ r, place }: { r: LeaderRow; place: number }) {
  return (
    <li className={place === 1 ? 'board__row board__row--first' : 'board__row'}>
      <span className="board__place">{place}</span>
      <Link to="/character/$slug" params={{ slug: r.slug }} className="board__who" style={{ color: classColor(r.classId) }}>
        {classIcon(r.classId) && <img src={classIcon(r.classId)!} alt="" loading="lazy" />}
        {fullName(r.name, r.surname)}
      </Link>
      <span className="board__value">{formatNumber(r.value)}</span>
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
            <Row key={r.slug} r={r} place={rows.findIndex((x) => x.value === r.value) + 1 || i + 1} />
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
