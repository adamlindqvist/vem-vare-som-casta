import { Writes, getPrefix } from './db'
import { today, weekOf } from '../lib/week'
import type { Character, Leaderboard, LeaderRow, LeaderboardsData } from '../lib/types'

/**
 * Leaderboards from the game's statistics (Character.counters, /achievements/statistics).
 * All-time numbers come straight from Blizzard. Blizzard has no history, so for "this week" each member's
 * numbers are saved under `statweek:{slug}`: `base` is what they had when the week began (the last numbers
 * seen the week before), and this week = now − base. A member first seen mid-week counts from then.
 */
/**
 * `about` is the short line under each card's title: what the game counts, in plain words.
 * `sum`: a board of several statistics added together; its `id` is then only a key (negative, so it can't clash).
 */
export const BOARDS: { id: number; label: string; group: string; about: string; sum?: number[] }[] = [
  { id: 588, label: 'Honorable kills', group: 'PvP', about: 'Spelare från Alliance du varit med och dödat, i open world och battlegrounds.' },
  // Not 1487 (Total Killing Blows): on Forever it counts creatures too.
  { id: 1491, label: 'Killing blows i battlegrounds', group: 'PvP', about: 'Spelare du gett det dödande slaget i battlegrounds.' },
  { id: 840, label: 'Vunna battlegrounds', group: 'PvP', about: 'Battlegrounds där ditt lag vann.' },
  { id: 1501, label: 'Dödad av andra spelare', group: 'PvP', about: 'Gånger en annan spelare tagit livet av dig.' },
  { id: 107, label: 'Dödade monster', group: 'Äventyr', about: 'Monster du varit med och dödat, även när någon annan gav sista slaget.' },
  { id: 98, label: 'Avklarade quests', group: 'Äventyr', about: 'Quests du lämnat in.' },
  { id: 932, label: 'Dungeon-besök', group: 'Äventyr', about: 'Gånger du gått in i en 5-player dungeon. Samma dungeon räknas varje gång.' },
  { id: 349, label: 'Flygturer', group: 'Äventyr', about: 'Resor med flight master.' },
  { id: 1518, label: 'Fångade fiskar', group: 'Fritid', about: 'Fiskar du dragit upp med spöet.' },
  { id: 64222, label: 'Gånger campat', group: 'Fritid', about: 'Gånger du slagit läger ute i världen.' },
  { id: 347, label: 'Uppätna måltider', group: 'Fritid', about: 'Mat du ätit, oftast för att få tillbaka health.' },
  { id: 346, label: 'Drycker', group: 'Fritid', about: 'Gånger du druckit, oftast vatten för att få tillbaka mana.' },
  { id: -1, label: 'Mest social', group: 'Socialt', about: 'Kramar, LOL, vinkningar och hejarop tillsammans.', sum: [1042, 1066, 1065, 1045] },
  { id: 1042, label: 'Kramar', group: 'Socialt', about: 'Gånger du kramat någon med /hug.' },
  { id: 1066, label: 'LOL', group: 'Socialt', about: 'Gånger du skrattat med /lol.' },
  { id: 1065, label: 'Vinkningar', group: 'Socialt', about: 'Gånger du vinkat med /wave.' },
  { id: 1045, label: 'Hejarop', group: 'Socialt', about: 'Gånger du hejat med /cheer.' },
  { id: 60, label: 'Dödsfall', group: 'Olyckor', about: 'Alla dödsfall, oavsett orsak.' },
  { id: 114, label: 'Dött av fallskador', group: 'Olyckor', about: 'Gånger du fallit för långt.' },
  { id: 112, label: 'Drunknat', group: 'Olyckor', about: 'Gånger luften tog slut under vatten.' },
  { id: 94, label: 'Övergivna quests', group: 'Olyckor', about: 'Quests du gett upp och tagit bort ur questloggen.' },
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

  const value = (counters: Counters | undefined, ids: number[]) => ids.reduce((total, id) => total + (counters?.[id] ?? 0), 0)
  const boards: Leaderboard[] = BOARDS.map(({ sum, ...b }) => {
    const ids = sum ?? [b.id]
    return {
      ...b,
      allTime: top(withStats.map((c) => row(c, value(c.counters!, ids)))),
      // A statistic the member didn't have at the start of the week (0 then) counts in full.
      week: top(withStats.map((c) => row(c, Math.max(0, value(c.counters!, ids) - value(bases.get(c.slug), ids))))),
    }
  })
  return { week: { key: w.key, start: w.start, end: w.end }, boards, members: withStats.length, fetchedAt: now.getTime() }
}
