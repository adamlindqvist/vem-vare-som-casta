import type { ReactNode } from 'react'
import { formatDate, formatNumber } from '../lib/format'
import type { Battleground, Character, ClassTalents, HunterPet, LevelPoint, Reputation } from '../lib/types'
import { PaperDoll } from './PaperDoll'
import { TalentTrees } from './TalentTrees'

/**
 * Everything on the character sheet on one page, no tabs: gear and attributes on the left,
 * talents beside them and the rest underneath.
 */
export function CharacterSections({ character: c, talentLayout }: { character: Character; talentLayout: ClassTalents | null }) {
  const split = c.talents && talentLayout ? talentLayout.trees.map((t) => c.talents!.find((x) => (x.id != null && x.id === t.specId) || x.name === t.name)?.points ?? 0) : c.talents?.map((t) => t.points)
  const bgs = c.pvp?.battlegrounds as Battleground[] | undefined
  return (
    <div className="char-grid">
      <div className="char-grid__side">
        <Section title="Gear">
          <PaperDoll character={c} />
        </Section>
        <Section title="Stats">
          <Stats c={c} />
        </Section>
      </div>
      <div className="char-grid__main">
        <Section title="Talents" sub={split?.join(' / ')}>
          <Talents c={c} layout={talentLayout} />
        </Section>
        {/* Hunters only; hidden on data saved before pets were fetched, until the next fetch. */}
        {c.pets !== undefined && (
          <Section title="Pets">
            <Pets c={c} />
          </Section>
        )}
        <Section title="Professions">
          <Professions c={c} />
        </Section>
        {/* Hidden on data saved before reputations were fetched, until the next fetch. */}
        {c.reputations !== undefined && (
          <Section title="Reputation">
            <Reputations c={c} />
          </Section>
        )}
        <Section title="PvP">
          <Pvp c={c} bgs={bgs} />
        </Section>
        <Section title="Achievements">
          <Achievements c={c} />
        </Section>
        <Section title="Levelhistorik">
          <LevelHistory points={c.history} level={c.level} />
        </Section>
      </div>
    </div>
  )
}

function Section({ title, sub, children }: { title: string; sub?: string; children: ReactNode }) {
  return (
    <section className="sheet-section">
      <h2 className="sheet-section__title">
        {title}
        {sub && <span className="sheet-section__sub">{sub}</span>}
      </h2>
      {children}
    </section>
  )
}

const Missing = ({ what }: { what: string }) => (
  <p className="muted">Blizzards API returnerar inte {what} för den här karaktären än. Det dyker upp här så fort det gör det.</p>
)

function Stats({ c }: { c: Character }) {
  if (!c.stats) return <Missing what="stats" />
  return (
    <div className="panel stat-groups">
      {c.stats.map((g) => (
        <div key={g.name}>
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

function Talents({ c, layout }: { c: Character; layout: ClassTalents | null }) {
  if (!c.talents) return <Missing what="talents" />
  if (layout) return <TalentTrees layout={layout} talents={c.talents} />
  // No tree layout fetched for this class yet: list the talents with points in them.
  return (
    <div className="talent-list">
      {c.talents.map((t) => (
        <div className="panel" key={t.name}>
          <h3>
            {t.name} <span className="muted">{t.points}</span>
          </h3>
          {t.talents.length > 0 ? (
            <ul>
              {t.talents.map((x) => (
                <li key={x.name}>
                  {x.name}
                  {x.rank != null && <span>{x.rank}</span>}
                </li>
              ))}
            </ul>
          ) : (
            <p className="muted">Inga poäng placerade.</p>
          )}
        </div>
      ))}
    </div>
  )
}

function Pets({ c }: { c: Character }) {
  if (!c.pets) return <Missing what="pets" />
  if (c.pets.length === 0) return <p className="muted">{c.name} har inte tämjt något pet än.</p>
  return (
    <ul className="pets">
      {c.pets.map((p, i) => (
        <PetCard key={i} pet={p} />
      ))}
    </ul>
  )
}

function PetCard({ pet: p }: { pet: HunterPet }) {
  const kind = [p.level != null && `Level ${p.level}`, p.family].filter(Boolean).join(' ')
  return (
    <li className={`pet${p.active ? ' pet--active' : ''}`}>
      <div className="pet__render">{p.image && <img src={p.image} alt="" loading="lazy" />}</div>
      <div className="pet__text">
        <h3 className="pet__name">{p.name}</h3>
        {kind && <div>{kind}</div>}
        {p.creature && p.creature !== p.name && <div className="muted">{p.creature}</div>}
        {p.active ? <span className="badge pet__badge">Aktiv</span> : <span className="muted pet__stable">I stallet</span>}
      </div>
    </li>
  )
}

function Professions({ c }: { c: Character }) {
  if (!c.professions) return <Missing what="professions" />
  if (c.professions.length === 0) return <p className="muted">{c.name} har inte lärt sig någon profession än.</p>
  return (
    <div className="bars">
      {c.professions.map((p) => (
        <div key={p.name}>
          <div className="bar__label">
            <span>
              {p.name} {p.secondary && <span className="muted">(sekundär)</span>}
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

/** Faction groups as in the game's reputation pane; anything not listed goes under Other. */
const REP_GROUPS: [string, number[]][] = [
  ['Horde', [76, 81, 530, 68]],
  ['Horde Forces', [889, 510, 729]],
  ['Alliance', [72, 69, 47, 54]],
  ['Alliance Forces', [890, 509, 730]],
  ['Steamwheedle Cartel', [21, 369, 470, 577]],
]

function Reputations({ c }: { c: Character }) {
  if (!c.reputations) return <Missing what="reputation" />
  if (c.reputations.length === 0) return <p className="muted">{c.name} har ingen reputation hos någon faction än.</p>
  const groups = [...REP_GROUPS.map(([name, ids]) => ({ name, reps: c.reputations!.filter((r) => r.id != null && ids.includes(r.id)) }))]
  const grouped = new Set(groups.flatMap((g) => g.reps))
  groups.push({ name: 'Other', reps: c.reputations.filter((r) => !grouped.has(r)) })
  return (
    <div className="reps">
      {groups
        .filter((g) => g.reps.length)
        .map((g) => (
          <div key={g.name} className="reps__group">
            <h3>{g.name}</h3>
            {[...g.reps]
              .sort((a, b) => a.name.localeCompare(b.name, 'en'))
              .map((r) => (
                <RepRow key={r.id ?? r.name} r={r} />
              ))}
          </div>
        ))}
    </div>
  )
}

const repColor = (tier: number) => (tier <= 1 ? 'hostile' : tier === 2 ? 'unfriendly' : tier === 3 ? 'neutral' : 'friendly')

function RepRow({ r }: { r: Reputation }) {
  const pct = r.max > 0 ? Math.min(100, Math.max(0, (r.value / r.max) * 100)) : 100
  return (
    <div className="rep">
      <span className="rep__name">{r.name}</span>
      <div className={`rep__bar rep__bar--${repColor(r.tier)}`} title={r.max > 0 ? `${formatNumber(r.value)} / ${formatNumber(r.max)}` : undefined}>
        <div className="rep__fill" style={{ width: `${pct}%` }} />
        <span className="rep__standing">{r.standing}</span>
      </div>
      <span className="rep__num muted">{r.max > 0 ? `${formatNumber(r.value)} / ${formatNumber(r.max)}` : ''}</span>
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
            <span className="muted">Avklarade achievements</span>
          </div>
        )}
      </div>
      {a.recent.length > 0 && (
        <>
          <h3 className="bg-heading">Senaste</h3>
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

function Pvp({ c, bgs }: { c: Character; bgs: Battleground[] | undefined }) {
  if (!c.pvp) return <Missing what="PvP-statistik" />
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
      {/* Undefined on data saved before battlegrounds were parsed; hidden until the next fetch. */}
      {bgs && (
        <>
          <h3 className="bg-heading">Battlegrounds</h3>
          {bgs.length ? <BattlegroundTable rows={bgs} /> : <p className="muted">Inga battlegrounds spelade än.</p>}
        </>
      )}
    </>
  )
}

const winRate = (b: Battleground) => (b.played ? `${Math.round((b.won / b.played) * 100)}%` : '–')

function BattlegroundTable({ rows }: { rows: Battleground[] }) {
  const total: Battleground = rows.reduce(
    (t, b) => ({ name: 'Totalt', played: t.played + b.played, won: t.won + b.won, lost: t.lost + b.lost }),
    { name: 'Totalt', played: 0, won: 0, lost: 0 },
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
            <th className="num">Spelade</th>
            <th className="num">Vunna</th>
            <th className="num">Förlorade</th>
            <th className="num">Vinstandel</th>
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
        Sajten började följa den här karaktären på level {points[0]?.level ?? level}. Grafen fylls på när karaktären levlar.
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
    <svg className="chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Level över tid, från ${points[0].level} till ${level}`}>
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
        Idag
      </text>
      <path d={d} fill="none" stroke="#e9b44c" strokeWidth="2.5" strokeLinejoin="round" />
      <circle cx={x(points[points.length - 1].t)} cy={y(points[points.length - 1].level)} r="4" fill="#ffd57d" />
    </svg>
  )
}
