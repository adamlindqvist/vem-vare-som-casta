import { Writes, getPrefix } from './db'
import { today, weekOf } from '../lib/week'
import type { Character, Leaderboard, LeaderRow, LeaderboardsData } from '../lib/types'

/**
 * Leaderboards from the game's statistics (Character.counters, /achievements/statistics).
 * All-time numbers come straight from Blizzard. Blizzard has no history, so for "this week" each member's
 * numbers are saved under `statweek:{slug}`: `base` is what they had when the week began (the last numbers
 * seen the week before), and this week = now − base. A member first seen mid-week counts from then.
 */
export const BOARDS: { id: number; label: string; group: string }[] = [
  { id: 588, label: 'Honorable kills', group: 'PvP' },
  // Not 1487 (Total Killing Blows): on Forever it counts creatures too.
  { id: 1491, label: 'Killing blows i battlegrounds', group: 'PvP' },
  { id: 840, label: 'Vunna battlegrounds', group: 'PvP' },
  { id: 1501, label: 'Dödad av andra spelare', group: 'PvP' },
  { id: 107, label: 'Dödade monster', group: 'Äventyr' },
  { id: 98, label: 'Avklarade quests', group: 'Äventyr' },
  { id: 932, label: 'Dungeon-besök', group: 'Äventyr' },
  { id: 349, label: 'Flygturer', group: 'Äventyr' },
  { id: 1518, label: 'Fångade fiskar', group: 'Fritid' },
  { id: 64222, label: 'Gånger campat', group: 'Fritid' },
  { id: 347, label: 'Uppätna måltider', group: 'Fritid' },
  { id: 346, label: 'Drycker', group: 'Fritid' },
  { id: 60, label: 'Dödsfall', group: 'Olyckor' },
  { id: 114, label: 'Dött av fallskador', group: 'Olyckor' },
  { id: 112, label: 'Drunknat', group: 'Olyckor' },
  { id: 94, label: 'Övergivna quests', group: 'Olyckor' },
]

const TOP = 5
type Counters = Record<string, number>
type WeekRecord = { week: string; base: Counters; latest: Counters }
const weekKey = (slug: string) => `statweek:${slug}`

/** Updates each member's week record and returns the numbers this week started from, by slug. */
export async function weekBases(chars: Character[], week = weekOf(today()).key): Promise<Map<string, Counters>> {
  const saved = await getPrefix('statweek:')
  const writes = new Writes()
  const bases = new Map<string, Counters>()
  for (const c of chars) {
    if (!c.counters) continue
    const rec = saved.get(weekKey(c.slug))?.data as WeekRecord | undefined
    const base = !rec ? c.counters : rec.week === week ? rec.base : rec.latest
    bases.set(c.slug, base)
    writes.set(weekKey(c.slug), { week, base, latest: c.counters } satisfies WeekRecord)
  }
  await writes.flush()
  return bases
}

export function buildLeaderboards(chars: Character[], bases: Map<string, Counters>, now = new Date()): LeaderboardsData {
  const w = weekOf(today(now))
  const withStats = chars.filter((c) => c.counters)
  const row = (c: Character, value: number): LeaderRow => ({ slug: c.slug, name: c.name, surname: c.surname, classId: c.classId, value })
  // Highest first; ties by name so the order doesn't jump between builds.
  const top = (rows: LeaderRow[]) =>
    rows.filter((r) => r.value > 0).sort((a, b) => b.value - a.value || a.name.localeCompare(b.name, 'sv')).slice(0, TOP)

  const boards: Leaderboard[] = BOARDS.map((b) => ({
    ...b,
    allTime: top(withStats.map((c) => row(c, c.counters![b.id] ?? 0))),
    week: top(
      withStats.map((c) => {
        const base = bases.get(c.slug)?.[b.id]
        // A statistic the member didn't have at the start of the week (0 then) counts in full.
        return row(c, Math.max(0, (c.counters![b.id] ?? 0) - (base ?? 0)))
      }),
    ),
  }))
  return { week: { key: w.key, start: w.start, end: w.end }, boards, members: withStats.length, fetchedAt: now.getTime() }
}
