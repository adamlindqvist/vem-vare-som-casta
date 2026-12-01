import { useRef, useState, type KeyboardEvent } from 'react'
import { formatDate, formatNumber } from '../lib/format'
import type { Battleground, Character, LevelPoint } from '../lib/types'

const TABS = ['Stats', 'Talents', 'Professions', 'Achievements', 'PvP', 'Level history'] as const
type Tab = (typeof TABS)[number]

export function CharacterTabs({ character }: { character: Character }) {
  const [tab, setTab] = useState<Tab>('Stats')
  const refs = useRef<(HTMLButtonElement | null)[]>([])

  function onKey(e: KeyboardEvent, i: number) {
    const dir = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
    if (!dir) return
    const next = (i + dir + TABS.length) % TABS.length
    setTab(TABS[next])
    refs.current[next]?.focus()
  }

  return (
    <section className="tabs">
      <div className="tablist" role="tablist" aria-label="Character details">
        {TABS.map((t, i) => (
          <button
            key={t}
            ref={(el) => {
              refs.current[i] = el
            }}
            role="tab"
            className="tab"
            id={`tab-${i}`}
            aria-selected={tab === t}
            aria-controls="tabpanel"
            tabIndex={tab === t ? 0 : -1}
            onClick={() => setTab(t)}
            onKeyDown={(e) => onKey(e, i)}
          >
            {t}
          </button>
        ))}
      </div>
      <div className="tabpanel" role="tabpanel" id="tabpanel" aria-labelledby={`tab-${TABS.indexOf(tab)}`}>
        {tab === 'Stats' && <Stats c={character} />}
        {tab === 'Talents' && <Talents c={character} />}
        {tab === 'Professions' && <Professions c={character} />}
        {tab === 'Achievements' && <Achievements c={character} />}
        {tab === 'PvP' && <Pvp c={character} />}
        {tab === 'Level history' && <LevelHistory points={character.history} level={character.level} />}
      </div>
    </section>
  )
}

const Missing = ({ what }: { what: string }) => (
  <p className="muted">Blizzard's API doesn't return {what} for this character yet. It'll show up here once it does.</p>
)

function Stats({ c }: { c: Character }) {
  if (!c.stats) return <Missing what="stats" />
  return (
    <div className="stat-groups">
      {c.stats.map((g) => (
        <div className="panel" key={g.name}>
          <h3>{g.name}</h3>
          <dl className="kv">
            {g.stats.map((s) => (
              <div key={s.label} style={{ display: 'contents' }}>
                <dt>{s.label}</dt>
                <dd>{s.value}</dd>
              </div>
            ))}
          </dl>
        </div>
      ))}
    </div>
  )
}

function Talents({ c }: { c: Character }) {
  if (!c.talents) return <Missing what="talents" />
  return (
    <>
      <p className="talent-split">{c.talents.map((t) => t.points).join(' / ')}</p>
      <div className="talent-trees">
        {c.talents.map((t) => (
          <div className="panel talent-tree" key={t.name}>
            <h3>{t.name}</h3>
            <div className="talent-tree__points">{t.points}</div>
            {t.talents.length > 0 ? (
              <ul>
                {t.talents.map((x) => (
                  <li key={x.name}>
                    {x.name}
                    {x.rank != null && <span>{x.rank}</span>}
                    {x.description && <p>{x.description}</p>}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="muted">No points spent.</p>
            )}
          </div>
        ))}
      </div>
    </>
  )
}

function Professions({ c }: { c: Character }) {
  if (!c.professions) return <Missing what="professions" />
  if (c.professions.length === 0) return <p className="muted">{c.name} hasn't learned a profession yet.</p>
  return (
    <div className="bars">
      {c.professions.map((p) => (
        <div key={p.name}>
          <div className="bar__label">
            <span>
              {p.name} {p.secondary && <span className="muted">(secondary)</span>}
            </span>
            <span className="muted">
              {p.skill ?? '?'} / {p.max ?? '?'}
            </span>
          </div>
          <div className="bar__track">
            <div className="bar__fill" style={{ width: `${p.skill && p.max ? Math.min(100, (p.skill / p.max) * 100) : 0}%` }} />
          </div>
        </div>
      ))}
    </div>
  )
}

function Achievements({ c }: { c: Character }) {
  if (!c.achievements) return <Missing what="achievements" />
  const a = c.achievements
  return (
    <>
      <div className="big-numbers">
        {a.points != null && (
          <div className="big-number">
            <strong>{formatNumber(a.points)}</strong>
            <span className="muted">Achievement points</span>
          </div>
        )}
        {a.total != null && (
          <div className="big-number">
            <strong>{formatNumber(a.total)}</strong>
            <span className="muted">Achievements earned</span>
          </div>
        )}
      </div>
      {a.recent.length > 0 && (
        <>
          <h3 style={{ marginTop: '2rem' }}>Most recent</h3>
          <ul className="ach-list">
            {a.recent.map((x) => (
              <li key={x.name + x.completedAt}>
                <span>{x.name}</span>
                <time className="muted">{formatDate(x.completedAt)}</time>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  )
}

function Pvp({ c }: { c: Character }) {
  if (!c.pvp) return <Missing what="PvP stats" />
  // Undefined on data saved before battlegrounds were parsed; hide the section until the next refresh.
  const bgs = c.pvp.battlegrounds as Battleground[] | undefined
  return (
    <>
    <div className="big-numbers">
      {c.pvp.honorableKills != null && (
        <div className="big-number">
          <strong>{formatNumber(c.pvp.honorableKills)}</strong>
          <span className="muted">Honorable kills</span>
        </div>
      )}
      {c.pvp.rank && (
        <div className="big-number">
          <strong>{c.pvp.rank}</strong>
          <span className="muted">PvP rank</span>
        </div>
      )}
    </div>
    {bgs && (
      <>
        <h3 className="bg-heading">Battlegrounds</h3>
        {bgs.length ? <BattlegroundTable rows={bgs} /> : <p className="muted">No battlegrounds played yet.</p>}
      </>
    )}
    </>
  )
}

const winRate = (b: Battleground) => (b.played ? `${Math.round((b.won / b.played) * 100)}%` : '–')

function BattlegroundTable({ rows }: { rows: Battleground[] }) {
  const total: Battleground = rows.reduce(
    (t, b) => ({ name: 'Total', played: t.played + b.played, won: t.won + b.won, lost: t.lost + b.lost }),
    { name: 'Total', played: 0, won: 0, lost: 0 },
  )
  const row = (b: Battleground) => (
    <>
      <td>{b.name}</td>
      <td className="num">{formatNumber(b.played)}</td>
      <td className="num">{formatNumber(b.won)}</td>
      <td className="num">{formatNumber(b.lost)}</td>
      <td className="num">{winRate(b)}</td>
    </>
  )
  return (
    <div className="table-wrap bg-table">
      <table className="roster">
        <thead>
          <tr>
            <th>Battleground</th>
            <th className="num">Played</th>
            <th className="num">Won</th>
            <th className="num">Lost</th>
            <th className="num">Win rate</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((b) => (
            <tr key={b.name}>{row(b)}</tr>
          ))}
        </tbody>
        {rows.length > 1 && (
          <tfoot>
            <tr>{row(total)}</tr>
          </tfoot>
        )}
      </table>
    </div>
  )
}

/** Step chart of levels the site has recorded over time. */
function LevelHistory({ points, level }: { points: LevelPoint[]; level: number }) {
  if (points.length < 2)
    return (
      <p className="muted">
        The site started tracking this character at level {points[0]?.level ?? level}. The chart fills in as they level up.
      </p>
    )
  const W = 760, H = 260, P = { l: 36, r: 12, t: 12, b: 28 }
  const t0 = points[0].t
  const t1 = Math.max(Date.now(), points[points.length - 1].t + 1)
  const maxL = 60
  const x = (t: number) => P.l + ((t - t0) / (t1 - t0)) * (W - P.l - P.r)
  const y = (l: number) => H - P.b - (l / maxL) * (H - P.t - P.b)
  let d = `M${x(points[0].t)},${y(points[0].level)}`
  for (let i = 1; i < points.length; i++) d += ` H${x(points[i].t)} V${y(points[i].level)}`
  d += ` H${x(t1)}`
  const gridLevels = [0, 10, 20, 30, 40, 50, 60]
  return (
    <svg className="chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Level over time, from ${points[0].level} to ${level}`}>
      {gridLevels.map((l) => (
        <g key={l}>
          <line x1={P.l} x2={W - P.r} y1={y(l)} y2={y(l)} stroke="#262b35" />
          <text x={P.l - 8} y={y(l) + 4} textAnchor="end">
            {l}
          </text>
        </g>
      ))}
      <text x={P.l} y={H - 8}>{formatDate(t0)}</text>
      <text x={W - P.r} y={H - 8} textAnchor="end">
        Today
      </text>
      <path d={d} fill="none" stroke="#e9b44c" strokeWidth="2.5" strokeLinejoin="round" />
      <circle cx={x(points[points.length - 1].t)} cy={y(points[points.length - 1].level)} r="4" fill="#ffd57d" />
    </svg>
  )
}
