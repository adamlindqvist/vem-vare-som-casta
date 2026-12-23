import { Link } from '@tanstack/react-router'
import { useState, type PointerEvent, type ReactNode } from 'react'
import { formatDate, formatDateTime, formatNumber, stockholmTime, TIME_ZONE } from '../lib/format'
import type { Battleground, Character, ClassTalents, HunterPet, LevelPoint, Reputation } from '../lib/types'
import { AchievementName } from './AchievementTooltip'
import { PaperDoll } from './PaperDoll'
import { TalentTrees } from './TalentTrees'

/**
 * Everything on the character sheet on one page, no tabs: gear and attributes on the left,
 * talents beside them and the rest underneath.
 */
export function CharacterSections({ character: c, talentLayout, feed }: { character: Character; talentLayout: ClassTalents | null; feed?: ReactNode }) {
  const split = c.talents && talentLayout ? talentLayout.trees.map((t) => c.talents!.find((x) => (x.id != null && x.id === t.specId) || x.name === t.name)?.points ?? 0) : c.talents?.map((t) => t.points)
  const bgs = c.pvp?.battlegrounds as Battleground[] | undefined
  return (
    <div className="char-grid">
      <div className="char-grid__side">
        <Section title="Gear">
          <PaperDoll key={c.slug} character={c} />
        </Section>
        <Section title="Stats">
          <Stats c={c} />
        </Section>
        {feed && <Section title="Senaste händelser">{feed}</Section>}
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
    <>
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
      <p className="muted prof-more">
        Se vem i guilden som kan ett visst recept under <Link to="/crafting">Vem kan crafta?</Link>
      </p>
    </>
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
                {x.id != null ? <AchievementName achievement={{ id: x.id, name: x.name, icon: x.icon }} /> : <span>{x.name}</span>}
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

/** Midnight (Swedish time) of each day between t0 and t1, thinned to at most `max` ticks. */
function dayTicks(t0: number, t1: number, max: number) {
  const days: number[] = []
  const day = (t: number) => new Date(t).toLocaleDateString('sv-SE', { timeZone: TIME_ZONE })
  let d = day(t0)
  for (let i = 0; i < 1000; i++) {
    const next = new Date(Date.parse(d + 'T12:00:00Z') + 86_400_000).toISOString().slice(0, 10)
    const t = stockholmTime(next, '00:00')
    if (t >= t1) break
    days.push(t)
    d = next
  }
  const step = Math.ceil(days.length / max)
  return days.filter((_, i) => i % step === 0)
}

const shortDate = (t: number) => new Date(t).toLocaleDateString('sv-SE', { day: 'numeric', month: 'short', timeZone: TIME_ZONE })

/** Step chart of levels the site has recorded over time. Hover or tap shows the date of each point. */
function LevelHistory({ points, level }: { points: LevelPoint[]; level: number }) {
  const [active, setActive] = useState<number | null>(null)
  if (points.length < 2)
    return (
      <p className="muted">
        Sajten började följa den här karaktären på level {points[0]?.level ?? level} {formatDate(points[0]?.t ?? Date.now())}. Grafen fylls på när karaktären levlar.
      </p>
    )
  const W = 760, H = 260, P = { l: 36, r: 12, t: 12, b: 28 }
  const t0 = points[0].t
  const t1 = Math.max(Date.now(), points[points.length - 1].t + 1)
  // The y-axis runs from the first recorded level to the highest, with grid lines at a step that gives at most six of them.
  const minL = points[0].level
  const maxL = Math.max(level, ...points.map((p) => p.level), minL + 1)
  const step = [1, 2, 5, 10].find((s) => (maxL - minL) / s <= 6) ?? 10
  const x = (t: number) => P.l + ((t - t0) / (t1 - t0)) * (W - P.l - P.r)
  const y = (l: number) => H - P.b - ((l - minL) / (maxL - minL)) * (H - P.t - P.b)
  // Straight lines between the points (XP builds up gradually between levels), then flat from the last point to today.
  let d = `M${x(points[0].t)},${y(points[0].level)}`
  for (let i = 1; i < points.length; i++) d += ` L${x(points[i].t)},${y(points[i].level)}`
  d += ` H${x(t1)}`
  // Lines at the first and highest level, and at round steps between them that keep more than half a step clear of
  // both (12 to 23 by 2s: 12, 14, 16, 18, 20, 23; 22 would crowd 23).
  const gridLevels = [minL]
  for (let l = Math.ceil(minL / step) * step; l < maxL; l += step) if (l - minL > step / 2 && maxL - l > step / 2) gridLevels.push(l)
  gridLevels.push(maxL)
  // Keep day ticks clear of the first date (left) and "Idag" (right) labels.
  // Today's tick is skipped too: "Idag" already marks it.
  const today = shortDate(t1)
  const ticks = dayTicks(t0, t1, 6).filter((t) => x(t) - P.l > 70 && W - P.r - x(t) > 40 && shortDate(t) !== today)

  // The point nearest the pointer along the time axis.
  const pick = (e: PointerEvent<SVGSVGElement>) => {
    const box = e.currentTarget.getBoundingClientRect()
    const px = ((e.clientX - box.left) / box.width) * W
    let best = 0
    for (let i = 1; i < points.length; i++) if (Math.abs(x(points[i].t) - px) < Math.abs(x(points[best].t) - px)) best = i
    setActive(best)
  }
  const a = active != null ? points[active] : null

  return (
    <div className="level-chart">
      <svg
        className="chart"
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label={`Level över tid, från ${points[0].level} till ${level}`}
        onPointerMove={pick}
        onPointerDown={pick}
        onPointerLeave={(e) => e.pointerType === 'mouse' && setActive(null)}
      >
        {gridLevels.map((l) => (
          <g key={l}>
            <line x1={P.l} x2={W - P.r} y1={y(l)} y2={y(l)} stroke="#262b35" />
            <text x={P.l - 8} y={y(l) + 4} textAnchor="end">
              {l}
            </text>
          </g>
        ))}
        {ticks.map((t) => (
          <g key={t}>
            <line x1={x(t)} x2={x(t)} y1={H - P.b} y2={H - P.b + 4} stroke="#3a4150" />
            <text x={x(t)} y={H - 8} textAnchor="middle">
              {shortDate(t)}
            </text>
          </g>
        ))}
        <text x={P.l} y={H - 8}>{formatDate(t0)}</text>
        <text x={W - P.r} y={H - 8} textAnchor="end">
          Idag
        </text>
        {a && <line x1={x(a.t)} x2={x(a.t)} y1={P.t} y2={H - P.b} stroke="#5a5040" strokeDasharray="3 3" />}
        <path d={d} fill="none" stroke="#e9b44c" strokeWidth="2.5" strokeLinejoin="round" />
        {points.map((p, i) => (
          <circle key={i} cx={x(p.t)} cy={y(p.level)} r={i === active ? 6 : 4} fill={i === active ? '#fff3cf' : '#ffd57d'} />
        ))}
        {/* A wide transparent layer so the pointer is tracked anywhere on the chart. */}
        <rect x={P.l} y={P.t} width={W - P.l - P.r} height={H - P.t - P.b} fill="transparent" />
      </svg>
      {a && (
        <div
          className="level-chart__tip"
          style={{ left: `${(x(a.t) / W) * 100}%`, top: `${(y(a.level) / H) * 100}%` }}
          data-edge={x(a.t) < W * 0.2 ? 'left' : x(a.t) > W * 0.8 ? 'right' : undefined}
        >
          <strong>Level {a.level}</strong>
          <span>{active === 0 ? `Började följas ${formatDateTime(a.t)}` : formatDateTime(a.t)}</span>
        </div>
      )}
    </div>
  )
}
