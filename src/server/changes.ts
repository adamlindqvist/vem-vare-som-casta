import { Writes, getMany, getPrefix } from './db'
import type { Character, GuildEvent, Item, LeaderboardsData } from '../lib/types'

/**
 * Feed events found by comparing each character with what the last data run saw: new gear, new recipes,
 * reputation, a dungeon's last boss killed for the first time, PvP rank and honorable kill milestones, Alliance killed
 * (and killed by Alliance) outside battlegrounds, new hunter pets and deaths.
 * Blizzard has no times for these, so an event gets the time of the run that saw it (exact for a boss killed once).
 *
 * What a character had is saved under `feedstate:{slug}`. A character seen for the first time, or a part of its
 * data that was missing before (saved before that part was fetched), is only recorded, so nothing old shows up as new.
 * The events are kept under `events:changes` for the feed's window.
 */
type Event = Omit<GuildEvent, 'link'>
type State = {
  /** Every item id seen equipped, so swapping back to an old item isn't news. */
  items?: number[]
  /** Reputation tier by faction id (or name). */
  reps?: Record<string, number>
  /** Known recipe ids per profession. */
  recipes?: Record<string, number[]>
  /** Kill count per boss statistic id. */
  bosses?: Record<string, number>
  pvpRank?: string | null
  hk?: number | null
  /** World Honorable Kills (WORLD_HK): Alliance killed outside battlegrounds. */
  worldHk?: number
  /** "name|creature" of every pet seen. */
  pets?: string[]
  /** The death statistics in DEATH_STATS, deaths from the opposite faction (key "faction") and battleground deaths summed (key "bg"). */
  deaths?: Record<string, number>
}

const STATE_PREFIX = 'feedstate:'
const EVENTS_KEY = 'events:changes'
const WEEKLY_KEY = 'weekly:last'
const WINDOW = 30 * 24 * 3600_000
const MAX_ITEMS = 400
const NOTABLE = new Set(['RARE', 'EPIC', 'LEGENDARY', 'ARTIFACT'])
/** Reputation tiers worth a line: Revered and Exalted. Honored comes too easily. */
const REP_TIERS: Record<number, string> = { 6: 'Revered', 7: 'Exalted' }
/**
 * Deaths worth a line of their own, by statistic id (/achievements/statistics). Blizzard leaves out statistics
 * that are 0, so a missing one counts as 0. Fatigue, fire and lava had no value in the guild when this was written;
 * their ids are the game's usual ones. "gank" is deaths from the opposite faction (318) minus battleground deaths.
 */
export const DEATH_STATS: Record<string, number> = { drowned: 112, fatigue: 113, fell: 114, fire: 115, lava: 116, dungeon: 918, duel: 320 }
/**
 * World Honorable Kills: Alliance the member helped kill outside battlegrounds. On Forever, Total Honorable Kills (588)
 * is this plus battleground kills (382) plus Darkspear Islands, so battlegrounds aren't in it.
 */
const WORLD_HK = 381
const BG_DEATHS = [56, 59, 64182]
const FACTION_DEATHS = 318

export const HK_MILESTONES = [100, 250, 500, 1000, 2500, 5000, 10000, 25000, 50000, 100000]

const who = (c: Character) => ({ slug: c.slug, name: c.name, surname: c.surname, classId: c.classId })
const repKey = (r: { id: number | null; name: string }) => String(r.id ?? r.name)
const petKey = (p: { name: string; creature: string | null }) => `${p.name}|${p.creature ?? ''}`
const rankNumber = (r: string | null | undefined) => Number(/(\d+)/.exec(r ?? '')?.[1] ?? NaN)

/** What the feed compares, taken from the character data. Parts Blizzard didn't return are left out. */
export function stateOf(c: Character, prevItems: number[] = []): State {
  const s: State = {}
  if (c.equipment.length) s.items = [...new Set([...prevItems, ...c.equipment.map((i) => i.id)])].slice(-MAX_ITEMS)
  if (c.reputations) s.reps = Object.fromEntries(c.reputations.map((r) => [repKey(r), r.tier]))
  if (c.professions) s.recipes = Object.fromEntries(c.professions.filter((p) => p.recipes).map((p) => [p.name, p.recipes!.map((r) => r.id)]))
  if (c.bossKills) s.bosses = Object.fromEntries(c.bossKills.map((b) => [String(b.id), b.count]))
  if (c.pvp) {
    s.pvpRank = c.pvp.rank
    s.hk = c.pvp.honorableKills
  }
  if (c.pets) s.pets = c.pets.map(petKey)
  if (c.counters) {
    s.deaths = deathCounts(c.counters)
    s.worldHk = c.counters[WORLD_HK] ?? 0
  }
  return s
}

function deathCounts(counters: Record<string, number>): Record<string, number> {
  const n = (id: number) => counters[id] ?? 0
  return {
    ...Object.fromEntries(Object.entries(DEATH_STATS).map(([k, id]) => [k, n(id)])),
    faction: n(FACTION_DEATHS),
    bg: BG_DEATHS.reduce((sum, id) => sum + n(id), 0),
  }
}

/** The events between what was saved (`prev`) and the character now. */
export function diffCharacter(prev: State, c: Character, now: number): Event[] {
  const out: Event[] = []
  const base = { t: now, ...who(c) }

  if (prev.items) {
    const seen = new Set(prev.items)
    const fresh = new Map<number, Item>()
    for (const i of c.equipment) if (!seen.has(i.id) && NOTABLE.has(i.quality)) fresh.set(i.id, i)
    for (const item of fresh.values()) out.push({ kind: 'item', ...base, item })
  }

  if (prev.reps) {
    for (const r of c.reputations ?? []) {
      // A faction not in the list before is skipped: no telling when that standing was reached.
      const was = prev.reps[repKey(r)]
      if (was == null) continue
      // The highest tier reached since last run, if it's one worth a line.
      const tier = [7, 6].find((t) => r.tier >= t && was < t)
      if (tier != null) out.push({ kind: 'reputation', ...base, faction: r.name, standing: REP_TIERS[tier] })
    }
  }

  if (prev.recipes) {
    for (const p of c.professions ?? []) {
      // A profession just learned: its Apprentice achievement already says so.
      const had = prev.recipes[p.name]
      if (!had || !p.recipes) continue
      const known = new Set(had)
      const fresh = p.recipes.filter((r) => !known.has(r.id))
      if (fresh.length) out.push({ kind: 'recipes', ...base, profession: p.name, recipes: fresh.map((r) => r.name) })
    }
  }

  if (prev.bosses) {
    for (const b of c.bossKills ?? []) {
      if (b.count < 1 || (prev.bosses[String(b.id)] ?? 0) > 0) continue
      // Killed once: Blizzard's last_updated is the kill itself.
      const t = b.count === 1 && b.last && b.last <= now ? b.last : now
      out.push({ kind: 'boss', ...base, t, boss: b.boss, place: b.place })
    }
  }

  if (prev.pvpRank !== undefined && c.pvp?.rank && c.pvp.rank !== prev.pvpRank) {
    const [was, is] = [rankNumber(prev.pvpRank), rankNumber(c.pvp.rank)]
    // Ranks decay in the game; only a higher rank is news.
    if (Number.isNaN(was) || Number.isNaN(is) || is > was) out.push({ kind: 'pvprank', ...base, rank: c.pvp.rank })
  }

  if (prev.hk != null && c.pvp?.honorableKills != null) {
    const hk = c.pvp.honorableKills
    const milestone = HK_MILESTONES.filter((m) => prev.hk! < m && hk >= m).pop()
    if (milestone) out.push({ kind: 'hk', ...base, kills: milestone })
  }

  if (prev.deaths && c.counters) {
    const now = deathCounts(c.counters)
    const was = (k: string) => prev.deaths![k] ?? now[k]
    for (const k of Object.keys(DEATH_STATS)) {
      const count = now[k] - was(k)
      if (count > 0) out.push({ kind: 'death', ...base, death: k, count })
    }
  }

  // Out in the world: Alliance killed, and killed by Alliance (the faction count includes battleground deaths).
  // Both in the same run make one line.
  if (c.counters) {
    const kills = prev.worldHk != null ? (c.counters[WORLD_HK] ?? 0) - prev.worldHk : 0
    const deaths = prev.deaths ? deathCounts(c.counters) : null
    const was = (k: string) => prev.deaths![k] ?? deaths![k]
    const ganked = deaths ? deaths.faction - was('faction') - (deaths.bg - was('bg')) : 0
    if (kills > 0) out.push({ kind: 'worldkill', ...base, count: kills, ...(ganked > 0 && { died: ganked }) })
    else if (ganked > 0) out.push({ kind: 'death', ...base, death: 'gank', count: ganked })
  }

  if (prev.pets && c.pets) {
    const seen = new Set(prev.pets)
    for (const p of c.pets) if (!seen.has(petKey(p))) out.push({ kind: 'pet', ...base, pet: p.name, family: p.family ?? p.creature })
  }
  return out
}

/** Compares every character with its saved state, stores the new events and returns all kept ones. */
export async function changeEvents(chars: Character[], now = Date.now()): Promise<Event[]> {
  const saved = await getPrefix(STATE_PREFIX)
  const kept = ((await getMany([EVENTS_KEY])).get(EVENTS_KEY)?.data ?? []) as Event[]
  const writes = new Writes()
  const fresh: Event[] = []
  for (const c of chars) {
    const key = STATE_PREFIX + c.slug
    const prev = saved.get(key)?.data as State | undefined
    if (prev) fresh.push(...diffCharacter(prev, c, now))
    // A part missing now keeps what was saved for it.
    const next = { ...prev, ...stateOf(c, prev?.items) }
    if (JSON.stringify(next) !== JSON.stringify(prev)) writes.set(key, next)
  }
  const all = [...kept.filter((e) => e.t >= now - WINDOW), ...fresh]
  if (fresh.length || all.length !== kept.length) writes.set(EVENTS_KEY, all)
  await writes.flush()
  return all
}

type WeeklyWinners = { week: string; weekNumber: number; winners: { board: string; slug: string; name: string; surname: string | null; classId: number }[] }

function winnersOf(boards: LeaderboardsData): WeeklyWinners {
  return {
    week: boards.week.key,
    weekNumber: Number(boards.week.key.split('-W')[1]),
    winners: boards.boards.flatMap((b) => (b.week[0] ? [{ board: b.label, ...b.week[0] }] : []).map(({ value: _, ...w }) => w)),
  }
}

/** One event per member who won a weekly board, in order of the boards. */
export function weeklyEvents(last: WeeklyWinners, t: number): Event[] {
  const bySlug = new Map<string, Event>()
  for (const w of last.winners) {
    const e = bySlug.get(w.slug) ?? { kind: 'weekly', t, slug: w.slug, name: w.name, surname: w.surname, classId: w.classId, week: last.weekNumber, boards: [] }
    e.boards!.push(w.board)
    bySlug.set(w.slug, e)
  }
  return [...bySlug.values()]
}

/**
 * Last week's leaderboard winners, once the week is over. Each run saves this week's leaders under `weekly:last`;
 * the first run of a new week turns the saved ones into events (kept with the other change events).
 */
export async function weeklyWinnerEvents(boards: LeaderboardsData, now = Date.now()): Promise<Event[]> {
  const saved = await getMany([WEEKLY_KEY, EVENTS_KEY])
  const last = saved.get(WEEKLY_KEY)?.data as WeeklyWinners | undefined
  const current = winnersOf(boards)
  const writes = new Writes()
  let fresh: Event[] = []
  if (last && last.week !== current.week) {
    fresh = weeklyEvents(last, now)
    const kept = (saved.get(EVENTS_KEY)?.data ?? []) as Event[]
    writes.set(EVENTS_KEY, [...kept, ...fresh])
  }
  writes.set(WEEKLY_KEY, current)
  await writes.flush()
  return fresh
}

/**
 * Demo data has no earlier run, so it pretends each character got a little of everything in the last days:
 * its best item, its last recipes, its highest reputation, a boss, honorable kills, its last pet, a death and,
 * for every other member, Alliance killed out in the world.
 */
export function demoChangeEvents(chars: Character[], boards: LeaderboardsData, now = Date.now()): Event[] {
  const out: Event[] = []
  chars.forEach((c, n) => {
    const order = ['EPIC', 'RARE']
    const best = [...c.equipment].filter((i) => NOTABLE.has(i.quality)).sort((a, b) => order.indexOf(a.quality) - order.indexOf(b.quality))[0]
    const top = [...(c.reputations ?? [])].sort((a, b) => b.tier - a.tier)[0]
    const prev: State = {
      ...stateOf(c),
      items: c.equipment.filter((i) => i !== best).map((i) => i.id),
      recipes: Object.fromEntries((c.professions ?? []).filter((p) => p.recipes).map((p) => [p.name, p.recipes!.slice(0, -2).map((r) => r.id)])),
      reps: Object.fromEntries((c.reputations ?? []).map((r) => [repKey(r), r === top ? r.tier - 1 : r.tier])),
      bosses: Object.fromEntries((c.bossKills ?? []).map((b, i) => [String(b.id), i === 0 ? 0 : b.count])),
      pvpRank: null,
      hk: c.pvp?.honorableKills != null ? Math.max(0, c.pvp.honorableKills - 400) : null,
      pets: (c.pets ?? []).slice(0, -1).map(petKey),
      // One death of a different kind for each member.
      deaths: c.counters
        ? Object.fromEntries(Object.entries(deathCounts(c.counters)).map(([k, v], i) => [k, i === n % 8 ? v - 1 - (n % 3) : v]))
        : undefined,
      worldHk: c.counters && n % 2 === 0 ? Math.max(0, (c.counters[WORLD_HK] ?? 0) - 1 - (n % 3)) : undefined,
    }
    out.push(...diffCharacter(prev, { ...c, bossKills: c.bossKills?.map((b) => ({ ...b, last: null })) }, now - (n + 1) * 7 * 3600_000))
  })
  return [...out, ...weeklyEvents(winnersOf(boards), now - 2 * 24 * 3600_000)]
}
