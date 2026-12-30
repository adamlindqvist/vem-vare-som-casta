import { Link, createFileRoute, useNavigate } from '@tanstack/react-router'
import { useMemo } from 'react'
import { DataNotices } from '../components/Notices'
import { UpdatedAt } from '../components/UpdatedAt'
import { loadRoster } from '../lib/data'
import { classColor, classIcon } from '../lib/wow'
import { errorMessage, fullName } from '../lib/format'
import type { HonoraryMember } from '../lib/types'

type SortKey = 'name' | 'level' | 'class'
type Search = { q?: string; class?: string; sort?: SortKey; desc?: boolean }

export const Route = createFileRoute('/roster')({
  validateSearch: (s: Record<string, unknown>): Search => ({
    q: typeof s.q === 'string' && s.q ? s.q : undefined,
    class: typeof s.class === 'string' && s.class ? s.class : undefined,
    sort: ['name', 'level', 'class'].includes(s.sort as string) ? (s.sort as SortKey) : undefined,
    desc: s.desc === true || s.desc === 'true' ? true : undefined,
  }),
  loader: () => loadRoster(),
  head: () => ({ meta: [{ title: 'Roster' }] }),
  component: Roster,
  errorComponent: ({ error }) => (
    <main className="page">
      <p className="notice notice--error">Kunde inte ladda rostern: {errorMessage(error)}</p>
    </main>
  ),
})

const compare: Record<SortKey, (a: HonoraryMember, b: HonoraryMember) => number> = {
  name: (a, b) => a.name.localeCompare(b.name, 'sv'),
  level: (a, b) => a.level - b.level,
  class: (a, b) => a.className.localeCompare(b.className),
}

function MemberRow({ m }: { m: HonoraryMember }) {
  return (
    <tr>
      <td>
        <Link to="/character/$slug" params={{ slug: m.slug }} className="member" style={{ color: classColor(m.classId) }}>
          {classIcon(m.classId) && <img src={classIcon(m.classId)!} alt="" loading="lazy" />}
          <span>
            {fullName(m.name, m.surname)}
          </span>
        </Link>
      </td>
      <td className="num">{m.level}</td>
      <td className="hide-sm">{m.raceName}</td>
      <td className="hide-sm" style={{ color: classColor(m.classId) }}>
        {m.className}
      </td>
    </tr>
  )
}

function Roster() {
  const data = Route.useLoaderData()
  const search = Route.useSearch()
  const navigate = useNavigate({ from: '/roster' })
  const sort = search.sort ?? 'level'
  // Level defaults to highest first.
  const desc = search.desc ?? sort === 'level'

  const classes = useMemo(() => [...new Set([...data.members, ...data.honorary].map((m) => m.className))].sort(), [data.members, data.honorary])

  const [rows, honorary] = useMemo(() => {
    const q = search.q?.toLowerCase() ?? ''
    const pick = (list: HonoraryMember[]) =>
      list
        .filter((m) => !search.class || m.className === search.class)
        .filter((m) => !q || `${m.name} ${m.surname ?? ''}`.toLowerCase().includes(q))
        .sort((a, b) => {
          const primary = compare[sort](a, b) * (desc ? -1 : 1)
          return primary || b.level - a.level || a.name.localeCompare(b.name, 'sv')
        })
    return [pick(data.members), pick(data.honorary)]
  }, [data.members, data.honorary, search.q, search.class, sort, desc])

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
            {data.members.length} medlemmar i {data.guild.name}. Leta upp en crafter under{' '}
            <Link to="/crafting">Vem kan crafta?</Link>
          </p>
        </div>
        {!data.demo && <UpdatedAt fetchedAt={data.fetchedAt} />}
      </div>

      <div className="toolbar">
        <label className="field">
          <span className="visually-hidden">Sök på namn</span>
          <input
            className="input"
            type="search"
            placeholder="Sök på namn"
            value={search.q ?? ''}
            onChange={(e) => set({ q: e.target.value || undefined })}
          />
        </label>
        <label className="field">
          <span className="visually-hidden">Klass</span>
          <select className="select" value={search.class ?? ''} onChange={(e) => set({ class: e.target.value || undefined })}>
            <option value="">Alla klasser</option>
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
              {header('name', 'Namn')}
              {header('level', 'Level', 'num')}
              <th className="hide-sm">Ras</th>
              {header('class', 'Klass', 'hide-sm')}
            </tr>
          </thead>
          <tbody>
            {rows.map((m) => (
              <MemberRow key={m.slug} m={m} />
            ))}
          </tbody>
        </table>
        {rows.length === 0 && (
          <p className="empty">
            Inga medlemmar matchar.{' '}
            <button className="button button--small" onClick={() => set({ q: undefined, class: undefined })}>
              Rensa filter
            </button>
          </p>
        )}
      </div>
      <p className="muted" style={{ marginTop: '1rem', fontSize: '0.9rem' }}>
        Nya medlemmar dyker upp inom en timme när de har nått level 10 och loggat ut en gång.
      </p>

      {honorary.length > 0 && (
        <section className="honorary">
          <div className="section-head">
            <h2>Hedersmedlemmar</h2>
          </div>
          <p className="muted">Vänner till guilden som spelar på annat håll.</p>
          <div className="table-wrap">
            <table className="roster">
              <thead>
                <tr>
                  <th>Namn</th>
                  <th className="num">Level</th>
                  <th className="hide-sm">Ras</th>
                  <th className="hide-sm">Klass</th>
                </tr>
              </thead>
              <tbody>
                {honorary.map((m) => (
                  <MemberRow key={m.slug} m={m} />
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </main>
  )
}
