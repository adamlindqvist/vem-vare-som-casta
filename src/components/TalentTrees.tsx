import type { ClassTalents, TalentLayout, TalentNode, TalentTree } from '../lib/types'
import { iconUrl } from '../lib/wow'
import { FloatingTooltip, useTooltip } from './Tooltip'

// Grid geometry in px. The arrows are drawn in the same units, so CSS gets these as variables.
const CELL_W = 52
const CELL_H = 56
const ICON = 36
const COLS = 4

type Spent = { rank: number; description: string | null }

/** The character's points in one tree, matched by talent id, or by name on data saved before ids were kept. */
function spentIn(tree: TalentLayout, mine: TalentTree | undefined) {
  const byNode = new Map<number, Spent>()
  if (!mine) return byNode
  for (const n of tree.nodes) {
    const t = mine.talents.find((x) => (x.id != null && x.id === n.talentId) || x.name === n.name)
    if (t?.rank) byNode.set(n.id, { rank: t.rank, description: t.description })
  }
  return byNode
}

/** Talents drawn like the in-game talent frame: three trees side by side, every talent in place. */
export function TalentTrees({ layout, talents }: { layout: ClassTalents; talents: TalentTree[] }) {
  const trees = layout.trees.map((tree) => {
    const mine = talents.find((t) => (t.id != null && t.id === tree.specId) || t.name === tree.name)
    return { tree, spent: spentIn(tree, mine), points: mine?.points ?? 0 }
  })
  const main = trees.reduce((a, b) => (b.points > a.points ? b : a))

  return (
    <>
      {main.points > 0 && (
        <p className="spec-badge">
          {main.tree.icon && <img src={main.tree.icon} alt="" />}
          {main.tree.name}
        </p>
      )}
      <div className="talent-trees" style={{ ['--cell-w' as string]: `${CELL_W}px`, ['--cell-h' as string]: `${CELL_H}px`, ['--icon' as string]: `${ICON}px` }}>
        {trees.map(({ tree, spent, points }) => (
          <Tree key={tree.specId} tree={tree} spent={spent} points={points} />
        ))}
      </div>
    </>
  )
}

function Tree({ tree, spent, points }: { tree: TalentLayout; spent: Map<number, Spent>; points: number }) {
  const rows = Math.max(...tree.nodes.map((n) => n.row))
  const byId = new Map(tree.nodes.map((n) => [n.id, n]))
  const w = CELL_W * COLS, h = CELL_H * rows
  const cx = (n: TalentNode) => (n.col - 0.5) * CELL_W
  const cy = (n: TalentNode) => (n.row - 0.5) * CELL_H
  const half = ICON / 2

  return (
    <section className="talent-tree" aria-label={`${tree.name}, ${points} points`}>
      <header className="talent-tree__head">
        <span className="talent-tree__icon">
          {tree.icon && <img src={tree.icon} alt="" />}
          <b>{points}</b>
        </span>
        <h3>{tree.name}</h3>
      </header>
      <div className="talent-tree__grid" style={{ width: w, height: h }}>
        <svg className="talent-tree__arrows" width={w} height={h} aria-hidden="true">
          {tree.nodes.flatMap((n) =>
            n.requires.map((reqId) => {
              const req = byId.get(reqId)
              if (!req) return null
              const lit = (spent.get(req.id)?.rank ?? 0) >= req.maxRank
              const x2 = cx(n), y2 = cy(n) - half - 2
              // Straight down from the talent above, or out of its side and then down.
              const d =
                req.col === n.col
                  ? `M${cx(req)},${cy(req) + half + 2} V${y2}`
                  : `M${cx(req) + Math.sign(n.col - req.col) * (half + 2)},${cy(req)} H${x2} V${y2}`
              return (
                <g key={`${req.id}-${n.id}`} className={lit ? 'is-lit' : undefined}>
                  <path d={d} />
                  <path className="head" d={`M${x2 - 4},${y2 - 6} L${x2},${y2} L${x2 + 4},${y2 - 6}`} />
                </g>
              )
            }),
          )}
        </svg>
        {tree.nodes.map((n) => (
          <Talent key={n.id} node={n} spent={spent.get(n.id)} />
        ))}
      </div>
    </section>
  )
}

function Talent({ node: n, spent }: { node: TalentNode; spent?: Spent }) {
  const tip = useTooltip<HTMLButtonElement>()
  const rank = spent?.rank ?? 0
  const state = rank >= n.maxRank ? 'maxed' : rank > 0 ? 'partial' : 'empty'
  const current = rank > 0 ? (spent?.description ?? n.ranks[rank - 1]) : null
  const next = rank < n.maxRank ? n.ranks[rank] : null

  return (
    <>
      <button
        ref={tip.ref}
        className={`talent talent--${state}`}
        style={{ gridRow: n.row, gridColumn: n.col }}
        aria-label={`${n.name}, rank ${rank} of ${n.maxRank}`}
        {...tip.props}
      >
        <img
          src={n.icon ?? iconUrl('inv_misc_questionmark')}
          alt=""
          loading="lazy"
          onError={(e) => ((e.currentTarget as HTMLImageElement).src = iconUrl('inv_misc_questionmark'))}
        />
        <span className="talent__rank">
          {rank}/{n.maxRank}
        </span>
      </button>
      {tip.open && (
        <FloatingTooltip anchor={tip.ref} id={tip.id}>
          <div className="tooltip__name">{n.name}</div>
          <div>
            Rank {rank}/{n.maxRank}
          </div>
          {current && <div className="tooltip__gold tooltip__gap">{current}</div>}
          {next && (
            <div className="tooltip__gap">
              {rank > 0 && <div>Next rank:</div>}
              <div className="tooltip__gold">{next}</div>
            </div>
          )}
        </FloatingTooltip>
      )}
    </>
  )
}
