import { Writes, getMany } from './db'
import { levelUpTime } from './history'
import type { Character, FirstGroup, FirstsData, GuildFirst } from '../lib/types'

/**
 * Guild firsts: the first member to reach a level milestone, earn an achievement, become exalted with a faction
 * or kill a boss.
 * Saved under `firsts:records` so a first stays when its holder leaves the guild or their data changes.
 * A saved first is replaced only by an earlier one (an achievement Blizzard dates before it, say).
 *
 * - Levels: from the recorded level history. The first point is when the site first saw the character,
 *   so a member already past a milestone then reached it by that time at the latest (`before`).
 *   Firsts count while the site follows the guild: someone who joins at 60 doesn't take a first set before.
 * - Achievements: Blizzard's completed_timestamp, exact.
 * - Bosses: the statistics' Boss Kills. The time is when the count last changed, so with one kill it's exact;
 *   with more it's "by then at the latest" (`before`).
 * - Exalted: Blizzard has no time, so it's the data run that first sees it. `firsts:exalted` remembers what each
 *   member was already exalted with when the site first saw their reputations; only later ones count.
 */
const RECORDS_KEY = 'firsts:records'
const SINCE_KEY = 'firsts:since'
const EXALTED_KEY = 'firsts:exalted'
/** Members whose reputations the site has seen, and every "slug|faction" seen at exalted. */
type ExaltedSeen = { members: string[]; pairs: string[] }
export const LEVEL_MILESTONES = [40, 50, 60]

type Record = Omit<GuildFirst, 'link'>
type Who = Pick<GuildFirst, 'slug' | 'name' | 'surname' | 'classId'>
const who = (c: Character): Who => ({ slug: c.slug, name: c.name, surname: c.surname, classId: c.classId })

function achievementGroup(name: string): FirstGroup {
  if (/^(Apprentice|Journeyman|Expert|Artisan|Master) /i.test(name)) return 'profession'
  if (/^Explore /i.test(name)) return 'explore'
  return 'achievement'
}

/** Every first each character could hold, with its time. `newExalted`: factions this member just became exalted with. */
function candidates(c: Character, now: number, newExalted: Set<string>): Record[] {
  const out: Record[] = []
  const h = c.history ?? []
  for (const level of LEVEL_MILESTONES) {
    if (h[0] && h[0].level >= level) {
      out.push({ key: `level:${level}`, group: 'level', label: `Level ${level}`, t: h[0].t, dayOnly: true, before: true, ...who(c) })
      continue
    }
    for (let i = 1; i < h.length; i++) {
      if (h[i - 1].level < level && h[i].level >= level) {
        const t = i === h.length - 1 ? levelUpTime(h[i - 1], h[i].t, c.lastLogin) : h[i].t
        out.push({ key: `level:${level}`, group: 'level', label: `Level ${level}`, t, dayOnly: true, ...who(c) })
        break
      }
    }
  }
  for (const a of c.achievements?.completed ?? []) {
    // "Level 40" achievements repeat the level milestones.
    if (/^level \d+$/i.test(a.name.trim())) continue
    out.push({ key: `achievement:${a.id}`, group: achievementGroup(a.name), label: a.name, t: a.completedAt, dayOnly: false, ...who(c) })
  }
  for (const b of c.bossKills ?? []) {
    if (b.last == null) continue
    out.push({
      key: `boss:${b.id}`, group: 'boss', label: b.boss, place: b.place, t: b.last, dayOnly: false,
      ...(b.count > 1 && { before: true }), ...who(c),
    })
  }
  for (const r of c.reputations ?? []) {
    if (r.tier >= 7 && newExalted.has(String(r.id ?? r.name))) out.push({ key: `exalted:${r.id ?? r.name}`, group: 'exalted', label: r.name, t: now, dayOnly: true, ...who(c) })
  }
  return out
}

type Records = { [key: string]: Record }

/**
 * Merges this run's candidates into the saved firsts. Exalted a member already had when the site first saw
 * their reputations happened at some unknown time before, so only exalted reached since then counts.
 * Without `seen` (demo data) every exalted counts.
 */
export function mergeFirsts(chars: Character[], saved: Records, seen: ExaltedSeen | null, now = Date.now()) {
  const records: Records = { ...saved }
  const members = new Set(seen?.members)
  const pairs = new Set(seen?.pairs)
  let changed = false
  for (const c of chars) {
    const exalted = (c.reputations ?? []).filter((r) => r.tier >= 7).map((r) => String(r.id ?? r.name))
    const fresh = new Set(seen && !members.has(c.slug) ? [] : exalted.filter((f) => !pairs.has(`${c.slug}|${f}`)))
    // Data saved before reputations were fetched: wait until they're there.
    if (c.reputations !== undefined) members.add(c.slug)
    for (const f of exalted) pairs.add(`${c.slug}|${f}`)
    for (const cand of candidates(c, now, fresh)) {
      const cur = records[cand.key]
      if (!cur || cand.t < cur.t) {
        records[cand.key] = cand
        changed = true
      }
    }
  }
  const nextSeen: ExaltedSeen = { members: [...members], pairs: [...pairs] }
  const seenChanged = !seen || nextSeen.members.length !== seen.members.length || nextSeen.pairs.length !== seen.pairs.length
  return { records, changed, seen: nextSeen, seenChanged }
}

export function firstsData(records: Records, pages: Set<string>, since: number | null, now = Date.now()): FirstsData {
  const firsts: GuildFirst[] = Object.values(records)
    .map((r) => ({ ...r, link: pages.has(r.slug) }))
    .sort((a, b) => b.t - a.t)
  const waiting = LEVEL_MILESTONES.filter((l) => !records[`level:${l}`]).map((l) => ({ key: `level:${l}`, label: `Level ${l}` }))
  return { firsts, waiting, since, fetchedAt: now }
}

/** Updates the saved firsts from this run's characters and returns firsts.json. */
export async function updateFirsts(chars: Character[], pages: Set<string>, now = Date.now()): Promise<FirstsData> {
  const saved = await getMany([RECORDS_KEY, SINCE_KEY, EXALTED_KEY])
  const firstRun = !saved.get(SINCE_KEY)
  // When the site began following the guild: the oldest recorded level point (history predates this file).
  const oldest = Math.min(now, ...chars.flatMap((c) => (c.history?.[0] ? [c.history[0].t] : [])))
  const since: number = saved.get(SINCE_KEY)?.data ?? oldest
  const { records, changed, seen, seenChanged } = mergeFirsts(
    chars,
    saved.get(RECORDS_KEY)?.data ?? {},
    saved.get(EXALTED_KEY)?.data ?? { members: [], pairs: [] },
    now,
  )
  if (changed || seenChanged || firstRun) {
    const writes = new Writes()
    writes.set(RECORDS_KEY, records)
    writes.set(SINCE_KEY, since)
    writes.set(EXALTED_KEY, seen)
    await writes.flush()
  }
  return firstsData(records, pages, since, now)
}
