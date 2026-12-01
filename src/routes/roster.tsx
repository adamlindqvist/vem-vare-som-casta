import { Link, createFileRoute, useNavigate } from '@tanstack/react-router'
import { useMemo } from 'react'
import { fetchRoster, forceRosterRefresh } from '../functions/guild'
import { DataNotices } from '../components/Notices'
import { RefreshButton } from '../components/RefreshButton'
import { rankName } from '../guild.config'
import { classColor, classIcon } from '../lib/wow'
import { errorMessage } from '../lib/format'
import type { RosterMember } from '../lib/types'

type SortKey = 'name' | 'level' | 'class' | 'rank'
type Search = { q?: string; class?: string; sort?: SortKey; desc?: boolean }

export const Route = createFileRoute('/roster')({
  validateSearch: (s: Record<string, unknown>): Search => ({
    q: typeof s.q === 'string' && s.q ? s.q : undefined,
    class: typeof s.class === 'string' && s.class ? s.class : undefined,
    sort: ['name', 'level', 'class', 'rank'].includes(s.sort as string) ? (s.sort as SortKey) : undefined,
    desc: s.desc === true || s.desc === 'true' ? true : undefined,
  }),
  loader: () => fetchRoster(),
  head: () => ({ meta: [{ title: 'Roster' }] }),
  component: Roster,
  errorComponent: ({ error }) => (
    <main className="page">
      <p className="notice notice--error">Couldn't load the roster: {errorMessage(error)}</p>
    </main>
  ),
})

const compare: Record<SortKey, (a: RosterMember, b: RosterMember) => number> = {
  name: (a, b) => a.name.localeCompare(b.name, 'sv'),
  level: (a, b) => a.level - b.level,
  class: (a, b) => a.className.localeCompare(b.className),
  rank: (a, b) => a.rank - b.rank,
}

function Roster() {
  const data = Route.useLoaderData()
  const search = Route.useSearch()
  const navigate = useNavigate({ from: '/roster' })
  const sort = search.sort ?? 'rank'
  // Rank sorts ascending (Guild Master first); level defaults to highest first.
  const desc = search.desc ?? sort === 'level'

  const classes = useMemo(() => [...new Set(data.members.map((m) => m.className))].sort(), [data.members])

  const rows = useMemo(() => {
    const q = search.q?.toLowerCase() ?? ''
    return data.members
      .filter((m) => !search.class || m.className === search.class)
      .filter((m) => !q || `${m.name} ${m.surname ?? ''}`.toLowerCase().includes(q))
      .sort((a, b) => {
        const primary = compare[sort](a, b) * (desc ? -1 : 1)
        return primary || b.level - a.level || a.name.localeCompare(b.name, 'sv')
      })
  }, [data.members, search.q, search.class, sort, desc])

  const set = (patch: Partial<Search>) => navigate({ search: (prev) => ({ ...prev, ...patch }), replace: true })
  const sortBy = (key: SortKey) =>
    set({ sort: key, desc: sort === key ? !desc : key === 'level' ? true : undefined })

  const header = (key: SortKey, label: string, className?: string) => (
    <th className={className} aria-sort={sort === key ? (desc ? 'descending' : 'ascending') : undefined}>
      <button onClick={() => sortBy(key)}>
        {label}
        {sort === key && <span aria-hidden="true">{desc ? '▼' : '▲'}</span>}
      </button>
    </th>
  )

  return (
    <main className="page">
      <DataNotices meta={data} />
      <div className="page-head">
        <div>
          <h1>Roster</h1>
          <p className="muted">
            {data.members.length} members in {data.guild.name}
          </p>
        </div>
        {!data.demo && <RefreshButton fetchedAt={data.fetchedAt} onRefresh={() => forceRosterRefresh()} />}
      </div>

      <div className="toolbar">
        <label className="field">
          <span className="visually-hidden">Search by name</span>
          <input
            className="input"
            type="search"
            placeholder="Search by name"
            value={search.q ?? ''}
            onChange={(e) => set({ q: e.target.value || undefined })}
          />
        </label>
        <label className="field">
          <span className="visually-hidden">Class</span>
          <select className="select" value={search.class ?? ''} onChange={(e) => set({ class: e.target.value || undefined })}>
            <option value="">All classes</option>
            {classes.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
      </div>

      <div className="table-wrap">
        <table className="roster">
          <thead>
            <tr>
              {header('name', 'Name')}
              {header('level', 'Level', 'num')}
              <th className="hide-sm">Race</th>
              {header('class', 'Class', 'hide-sm')}
              {header('rank', 'Rank')}
            </tr>
          </thead>
          <tbody>
            {rows.map((m) => (
              <tr key={m.slug}>
                <td>
                  <Link to="/character/$slug" params={{ slug: m.slug }} className="member" style={{ color: classColor(m.classId) }}>
                    {classIcon(m.classId) && <img src={classIcon(m.classId)!} alt="" loading="lazy" />}
                    <span>
                      {m.name} {m.surname && <small>{m.surname}</small>}
                    </span>
                  </Link>
                </td>
                <td className="num">{m.level}</td>
                <td className="hide-sm">{m.raceName}</td>
                <td className="hide-sm" style={{ color: classColor(m.classId) }}>
                  {m.className}
                </td>
                <td>{rankName(m.rank)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {rows.length === 0 && (
          <p className="empty">
            No members match.{' '}
            <button className="button button--small" onClick={() => set({ q: undefined, class: undefined })}>
              Clear filters
            </button>
          </p>
        )}
      </div>
      <p className="muted" style={{ marginTop: '1rem', fontSize: '0.9rem' }}>
        New members show up once they've reached level 10 and logged out once.
      </p>
    </main>
  )
}
