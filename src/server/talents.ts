import { bnet } from './blizzard'
import { Writes, getMany, isFresh } from './db'
import type { ClassTalents, TalentLayout, TalentNode } from '../lib/types'

/**
 * Talent tree layouts (rows, columns, max ranks, arrows, icons) per class, from the static namespace:
 * playable-class/{id} → playable-specialization/{spec} → talent-tree/{tree}/playable-specialization/{spec},
 * plus media/spell for each talent's icon. Forever has its own talents, so a Classic talent database won't do.
 *
 * Layouts barely change, so they're saved for 30 days. A cold class costs about 60 API calls, so all
 * nine classes cost about 540, well inside Blizzard's 36,000 an hour. CLASSES_PER_RUN covers every class,
 * so a new class gets its trees on the first run; it only stops a runaway roster from spending more.
 */
const TTL = 30 * 24 * 3600_000
const CLASSES_PER_RUN = 9
const key = (classId: number) => `talents:${classId}`

const iconOf = (media: any): string | null => media?.assets?.find((a: any) => a.key === 'icon')?.value ?? null
const idFromHref = (href: unknown, re: RegExp) => {
  const m = typeof href === 'string' ? href.match(re) : null
  return m ? Number(m[1]) : null
}

const STEP = 600 // raw_position units between two talents
const MAX_ROWS = 11
const MAX_COLS = 4

/**
 * Row and column (from 1) for each node within its own tree. display_col keeps counting across the
 * class's trees (1–4, 7–10, 14–17), and a few nodes have raw positions ten times too large
 * (Improved Serpent Sting at display_row 63), so positions come from raw_position_x/y relative to the
 * tree's top-left talent, scaling outliers down. Nodes that still don't fit the grid are left out.
 */
function gridPositions(raw: any[]) {
  const out = new Map<number, { row: number; col: number }>()
  const hasRaw = raw.every((n) => typeof n.raw_position_x === 'number' && typeof n.raw_position_y === 'number')
  const xs = raw.map((n) => (hasRaw ? n.raw_position_x : (n.display_col - 1) * STEP))
  const ys = raw.map((n) => (hasRaw ? n.raw_position_y : (n.display_row - 1) * STEP))
  if (!raw.length || xs.some((v) => typeof v !== 'number' || !Number.isFinite(v))) return out
  const x0 = Math.min(...xs), y0 = Math.min(...ys)
  const fit = (v: number, v0: number, max: number) => {
    for (let i = 0; i < 3; i++, v /= 10) {
      const cell = Math.round((v - v0) / STEP) + 1
      if (cell >= 1 && cell <= max) return cell
    }
    return null
  }
  raw.forEach((n, i) => {
    const row = fit(ys[i], y0, MAX_ROWS), col = fit(xs[i], x0, MAX_COLS)
    if (row != null && col != null) out.set(n.id, { row, col })
  })
  return out
}

async function fetchSpec(specId: number): Promise<TalentLayout | null> {
  const spec = await bnet(`/data/wow/playable-specialization/${specId}`, 'static')
  const treeId = idFromHref(spec?.spec_talent_tree?.key?.href, /talent-tree\/(\d+)/)
  if (!spec || treeId == null) return null
  const [tree, specMedia] = await Promise.all([
    bnet(`/data/wow/talent-tree/${treeId}/playable-specialization/${specId}`, 'static'),
    bnet(`/data/wow/media/playable-specialization/${specId}`, 'static').catch(() => null),
  ])
  const raw: any[] = (Array.isArray(tree?.spec_talent_nodes) ? tree.spec_talent_nodes : []).filter((n: any) => typeof n?.id === 'number')
  const grid = gridPositions(raw)

  const placed = raw.filter((n) => grid.has(n.id))
  const nodes = await Promise.all(
    placed.map(async (n): Promise<TalentNode> => {
      const { row, col } = grid.get(n.id)!
      const ranks: any[] = Array.isArray(n.ranks) ? n.ranks : []
      const first = ranks[0]?.tooltip
      const spellId = first?.spell_tooltip?.spell?.id
      const media = typeof spellId === 'number' ? await bnet(`/data/wow/media/spell/${spellId}`, 'static').catch(() => null) : null
      return {
        id: n.id,
        talentId: first?.talent?.id ?? null,
        name: first?.talent?.name ?? first?.spell_tooltip?.spell?.name ?? 'Talent',
        icon: iconOf(media),
        row,
        col,
        maxRank: Math.max(1, ranks.length),
        ranks: ranks.map((r) => r?.tooltip?.spell_tooltip?.description ?? ''),
        // The API lists some prerequisites both ways (a node "locked by" the talent below it).
        // Only talents on a row above count, which is how the game draws its arrows.
        requires: (Array.isArray(n.locked_by) ? n.locked_by : []).filter((id: number) => (grid.get(id)?.row ?? Infinity) < row),
      }
    }),
  )
  if (!nodes.length) return null
  return { specId, name: spec.name ?? tree?.name ?? 'Talents', icon: iconOf(specMedia), nodes }
}

async function fetchClass(classId: number): Promise<ClassTalents | null> {
  const cls = await bnet(`/data/wow/playable-class/${classId}`, 'static')
  const specIds: number[] = (cls?.specializations ?? []).map((s: any) => s.id).filter((id: unknown) => typeof id === 'number')
  if (!specIds.length) return null
  const trees = await Promise.all(specIds.map(fetchSpec))
  // All or nothing: a class missing one of its trees would draw wrong.
  if (trees.some((t) => !t)) return null
  return { classId, trees: trees as TalentLayout[] }
}

/** Saved layouts for these classes, refreshing the stalest few. Classes with nothing saved are left out. */
export async function resolveTalentLayouts(classIds: number[]): Promise<Map<number, ClassTalents>> {
  const unique = [...new Set(classIds)]
  const saved = await getMany(unique.map(key))
  const out = new Map<number, ClassTalents>()
  const due: number[] = []
  for (const id of unique) {
    const e = saved.get(key(id))
    if (e) out.set(id, e.data)
    if (!isFresh(e, TTL)) due.push(id)
  }
  due.sort((a, b) => (saved.get(key(a))?.fetchedAt ?? 0) - (saved.get(key(b))?.fetchedAt ?? 0))

  const writes = new Writes()
  for (const id of due.slice(0, CLASSES_PER_RUN)) {
    try {
      const layout = await fetchClass(id)
      if (layout) {
        out.set(id, layout)
        writes.set(key(id), layout)
      } else {
        console.warn(`[data] talent trees for class ${id}: Blizzard returned no layout; keeping the saved one`)
      }
    } catch (e) {
      console.warn(`[data] talent trees for class ${id}: ${(e as Error).message}`)
    }
  }
  await writes.flush()
  return out
}
