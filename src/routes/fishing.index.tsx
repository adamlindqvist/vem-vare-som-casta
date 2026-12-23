import { Link, createFileRoute, useNavigate } from '@tanstack/react-router'
import { useMemo } from 'react'
import { Pond } from '../components/Pond'
import { loadRoster } from '../lib/data'
import {
  biggest,
  catches,
  fisherKey,
  fishers,
  findMember,
  formatDay,
  today,
  weekLabel,
  weekOf,
  weeklyWinners,
  type Catch,
} from '../lib/fishing'
import { fullName } from '../lib/format'
import { classColor, classIcon } from '../lib/wow'
import type { RosterMember } from '../lib/types'
import { guildConfig } from '../guild.config'

/** The addon's folder on GitHub; its README has the install steps. */
const addonUrl = `https://github.com/${guildConfig.github.repo}/tree/${guildConfig.github.branch}/addons/casta-fishing`
/** The same folder zipped at build (scripts/zip-addon.mjs). */
const addonZip = `${import.meta.env.BASE_URL}casta-fishing.zip`

type Search = { who?: string }

export const Route = createFileRoute('/fishing/')({
  validateSearch: (s: Record<string, unknown>): Search => ({
    who: typeof s.who === 'string' && s.who ? s.who : undefined,
  }),
  // The roster only adds class colours and links; the page works without it.
  // "Today" is fixed when the page is built (hourly), so the browser renders the same week.
  loader: async () => ({
    members: await loadRoster().then((r) => r.members, () => [] as RosterMember[]),
    today: today(),
  }),
  head: () => ({ meta: [{ title: 'Fishing' }] }),
  component: Fishing,
})

function Fisher({ character, members }: { character: string; members: RosterMember[] }) {
  const m = findMember(character, members)
  if (!m) return <span className="member">{character}</span>
  return (
    <Link to="/character/$slug" params={{ slug: m.slug }} className="member" style={{ color: classColor(m.classId) }}>
      {classIcon(m.classId) && <img src={classIcon(m.classId)!} alt="" loading="lazy" />}
      <span>
        {fullName(m.name, m.surname)}
      </span>
    </Link>
  )
}

const lb = (w: number | null) => (w == null ? '–' : `${w.toLocaleString('en-GB')} lb`)

function Record({ title, sub, c, members, empty, pond }: { title: string; sub: string; c: Catch | null; members: RosterMember[]; empty: string; pond?: boolean }) {
  return (
    <section className="panel fish-record">
      <h2 className="fish-record__title">{title}</h2>
      <p className="muted fish-record__sub">{sub}</p>
      {c ? (
        <>
          <p className="fish-record__weight">{lb(c.weight)}</p>
          <p className="fish-record__fish">{c.fish}</p>
          <div className="fish-record__by">
            <Fisher character={c.character} members={members} />
            <span className="muted">
              {formatDay(c.date)}
              {c.zone && `, ${c.zone}`}
            </span>
          </div>
        </>
      ) : (
        <p className="muted fish-record__empty">{empty}</p>
      )}
      {pond && <Pond caught={!!c} />}
    </section>
  )
}

function Fishing() {
  const { members, today: now } = Route.useLoaderData()
  const search = Route.useSearch()
  const navigate = useNavigate({ from: '/fishing/' })
  const thisWeek = weekOf(now)

  const weekly = useMemo(() => weeklyWinners(catches), [])
  const board = useMemo(
    () => fishers(catches, members).sort((a, b) => (b.biggest?.weight ?? -1) - (a.biggest?.weight ?? -1) || b.catches - a.catches),
    [members],
  )
  const shown = useMemo(
    () => (search.who ? catches.filter((c) => fisherKey(c.character, members) === search.who) : catches),
    [search.who, members],
  )
  const filtered = board.find((f) => f.key === search.who)

  const setWho = (who?: string) => navigate({ search: { who }, replace: true, resetScroll: false })

  return (
    <main className="page">
      <div className="page-head">
        <div>
          <h1>Fishing</h1>
          <p className="muted">
            {catches.length === 0
              ? 'No catches registered yet.'
              : `${catches.length} ${catches.length === 1 ? 'catch' : 'catches'} by ${board.length} ${board.length === 1 ? 'fisher' : 'fishers'}`}
          </p>
        </div>
        <div className="page-head__actions">
          <a href={addonZip} className="button" download>
            Download the addon (.zip)
          </a>
          <Link to="/fishing/register" className="button button--primary">
            Register a catch
          </Link>
        </div>
      </div>

      <div className="fish-records">
        <Record
          title="Biggest this week"
          sub={weekLabel(thisWeek)}
          c={biggest(catches.filter((c) => weekOf(c.date).key === thisWeek.key))}
          members={members}
          empty="Nothing weighed in yet this week. Get your line in the water."
          pond
        />
        <Record title="Biggest of all time" sub="The guild record" c={biggest(catches)} members={members} empty="No weighed catches yet." />
      </div>

      <div className="fish-grid">
        <section>
          <div className="section-head">
            <h2>Fishers</h2>
          </div>
          {board.length === 0 ? (
            <p className="muted">No one has registered a catch yet.</p>
          ) : (
            <div className="table-wrap">
              <table className="roster">
                <thead>
                  <tr>
                    <th>Name</th>
                    <th className="num">Catches</th>
                    <th>Biggest</th>
                  </tr>
                </thead>
                <tbody>
                  {board.map((f) => (
                    <tr key={f.key} className={f.key === search.who ? 'is-selected' : undefined}>
                      <td>
                        <Fisher character={f.character} members={members} />
                      </td>
                      <td className="num">
                        <button className="link-button" onClick={() => setWho(f.key === search.who ? undefined : f.key)}>
                          {f.catches}
                        </button>
                      </td>
                      <td>
                        {f.biggest ? (
                          <>
                            {lb(f.biggest.weight)} <span className="muted">{f.biggest.fish}</span>
                          </>
                        ) : (
                          <span className="muted">–</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section>
          <div className="section-head">
            <h2>Weekly winners</h2>
          </div>
          {weekly.length === 0 ? (
            <p className="muted">The first weighed catch makes the first winner.</p>
          ) : (
            <ol className="fish-weeks">
              {weekly.map(({ week, winner, catches: n }) => (
                <li key={week.key}>
                  <div>
                    <b>{weekLabel(week)}</b>
                    {week.key === thisWeek.key && <span className="badge fish-weeks__now">This week</span>}
                    <span className="muted">
                      {n} {n === 1 ? 'catch' : 'catches'}
                    </span>
                  </div>
                  <div className="fish-weeks__winner">
                    <Fisher character={winner.character} members={members} />
                    <span>
                      {lb(winner.weight)} <span className="muted">{winner.fish}</span>
                    </span>
                  </div>
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>

      <section className="fish-log">
        <div className="section-head">
          <h2>Catches</h2>
          <label className="field">
            <span className="visually-hidden">Fisher</span>
            <select className="select" value={search.who ?? ''} onChange={(e) => setWho(e.target.value || undefined)}>
              <option value="">Everyone</option>
              {[...board]
                .sort((a, b) => a.character.localeCompare(b.character, 'sv'))
                .map((f) => (
                  <option key={f.key} value={f.key}>
                    {f.member ? fullName(f.member.name, f.member.surname) : f.character}
                  </option>
                ))}
            </select>
          </label>
        </div>
        {search.who && !filtered && (
          <p className="notice">
            No catches for that fisher.{' '}
            <button className="button button--small" onClick={() => setWho(undefined)}>
              Show everyone
            </button>
          </p>
        )}
        {shown.length > 0 && (
          <div className="table-wrap">
            <table className="roster">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Name</th>
                  <th>Fish</th>
                  <th className="num">Weight</th>
                  <th className="hide-sm">Zone</th>
                </tr>
              </thead>
              <tbody>
                {shown.map((c) => (
                  <tr key={c.id}>
                    <td>
                      <time dateTime={c.time ? `${c.date}T${c.time}` : c.date}>{formatDay(c.date)}</time>
                      {c.time && <span className="muted"> {c.time}</span>}
                    </td>
                    <td>
                      <Fisher character={c.character} members={members} />
                    </td>
                    <td>{c.fish}</td>
                    <td className="num">{lb(c.weight)}</td>
                    <td className="hide-sm muted">{c.zone ?? '–'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <p className="muted fish-note">
        The <a href={addonZip} download>casta-fishing addon</a> posts big catches in guild chat. Extract the zip into the game's{' '}
        <code>{'Interface\\AddOns'}</code> folder (<a href={addonUrl} target="_blank" rel="noopener noreferrer">install guide</a>
        ). Register catches here to get them on the board; the page updates a few minutes after a catch is saved.
      </p>
    </main>
  )
}
