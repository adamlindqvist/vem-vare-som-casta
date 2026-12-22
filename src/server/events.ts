import { Writes, getMany } from './db'
import { levelUpTime } from './history'
import type { Character, GuildEvent, GuildFirst, RosterMember } from '../lib/types'

/**
 * The front page's feed, and each character page's own. Level-ups and achievements are read from the character data
 * on every run, so they need no storage of their own. Gear, recipes, reputation, bosses, PvP, pets and weekly
 * leaderboard winners, milestones, mounts and new leaders come from src/server/changes.ts. Joins and leaves are found by comparing the roster with the
 * one seen last run (`members:seen`); those events are kept under `events:roster`.
 */
const SEEN_KEY = 'members:seen'
const ROSTER_EVENTS_KEY = 'events:roster'
const DAY = 24 * 3600_000
const WEEK = 7 * DAY
/** A level-up after this long without one says so. */
const IDLE_WEEKS = 2
/** How far back the feed goes, and how many events it keeps. */
const WINDOW = 30 * DAY
/** Enough for every member's own feed on their character page; the front page shows the newest. */
const MAX_EVENTS = 500

type Seen = Record<string, { name: string; surname: string | null; classId: number }>
type Who = Pick<GuildEvent, 'slug' | 'name' | 'surname' | 'classId'>

const who = (m: Who): Who => ({ slug: m.slug, name: m.name, surname: m.surname, classId: m.classId })
const stockholmDay = (t: number) => new Date(t).toLocaleDateString('sv-SE', { timeZone: 'Europe/Stockholm' })

/**
 * Level-ups from the recorded history, one per level reached: two levels the same day are two events, and so is a jump
 * from 39 to 41 between two data runs (both get that point's time). The times are approximate (see levelUpTime),
 * so the feed shows only the day for them.
 */
export function levelEvents(c: Character, since: number): Omit<GuildEvent, 'link'>[] {
  const out: Omit<GuildEvent, 'link'>[] = []
  const h = c.history ?? []
  // The first point is when the site first saw the character, not a level-up.
  for (let i = 1; i < h.length; i++) {
    const p = h[i]
    // Points saved before the last login was used: the latest one can still be moved back to it.
    const t = i === h.length - 1 ? levelUpTime(h[i - 1], p.t, c.lastLogin) : p.t
    if (t < since) continue
    // Counted from the first point too: the member hasn't levelled since the site first saw them.
    const weeks = Math.floor((t - h[i - 1].t) / WEEK)
    const idle = weeks >= IDLE_WEEKS ? { idleWeeks: weeks } : {}
    for (let level = h[i - 1].level + 1; level <= p.level; level++) out.push({ kind: 'level', t, ...who(c), level, ...idle })
  }
  return out
}

export function achievementEvents(c: Character, since: number): Omit<GuildEvent, 'link'>[] {
  return (c.achievements?.recent ?? [])
    // "Level 40" achievements repeat the level-up line.
    .filter((a) => a.completedAt >= since && !/^level \d+$/i.test(a.name.trim()))
    .map((a) => ({ kind: 'achievement', t: a.completedAt, ...who(c), achievement: a.name, achievementId: a.id, achievementIcon: a.icon }))
}

/** Compares the roster with last run's and stores joins and leaves. The first run only records the roster. */
export async function rosterEvents(members: RosterMember[], now = Date.now()): Promise<Omit<GuildEvent, 'link'>[]> {
  const saved = await getMany([SEEN_KEY, ROSTER_EVENTS_KEY])
  const seen = saved.get(SEEN_KEY)?.data as Seen | undefined
  const kept = ((saved.get(ROSTER_EVENTS_KEY)?.data ?? []) as Omit<GuildEvent, 'link'>[]).filter((e) => e.t >= now - WINDOW)

  const current: Seen = Object.fromEntries(members.map((m) => [m.slug, { name: m.name, surname: m.surname, classId: m.classId }]))
  const fresh: Omit<GuildEvent, 'link'>[] = []
  if (seen) {
    for (const m of members) if (!seen[m.slug]) fresh.push({ kind: 'joined', t: now, ...who(m) })
    for (const [slug, m] of Object.entries(seen)) if (!current[slug]) fresh.push({ kind: 'left', t: now, slug, ...m })
  }
  const all = [...kept, ...fresh]
  const writes = new Writes()
  writes.set(SEEN_KEY, current)
  writes.set(ROSTER_EVENTS_KEY, all)
  await writes.flush()
  return all
}

/**
 * Marks the feed's level-ups, profession achievements, bosses and exalted that made someone first in the guild.
 * Other achievements aren't marked: in a small guild nearly every one is a first, and the /firsts page lists them all.
 * A level-up is marked when it's the same member, level and day as a level first. Boss and exalted firsts from before
 * the feed compared characters between runs (src/server/changes.ts) have no event, so they're added.
 */
export function markFirsts(events: Omit<GuildEvent, 'link'>[], firsts: GuildFirst[], since: number): Omit<GuildEvent, 'link'>[] {
  const used = new Set<GuildFirst>()
  const mark = (e: Omit<GuildEvent, 'link'>, f: GuildFirst | undefined) => {
    if (!f) return e
    used.add(f)
    return { ...e, first: f.label }
  }
  const marked = events.map((e) => {
    switch (e.kind) {
      case 'achievement':
        return mark(e, firsts.find((f) => f.group === 'profession' && f.slug === e.slug && f.t === e.t && f.label === e.achievement))
      case 'level':
        return mark(e, firsts.find((f) => f.group === 'level' && !f.before && f.slug === e.slug && f.label === `Level ${e.level}` && stockholmDay(f.t) === stockholmDay(e.t)))
      case 'boss':
        return mark(e, firsts.find((f) => f.group === 'boss' && f.slug === e.slug && f.label === e.boss))
      case 'reputation':
        return e.standing === 'Exalted' ? mark(e, firsts.find((f) => f.group === 'exalted' && f.slug === e.slug && f.label === e.faction)) : e
      default:
        return e
    }
  })
  const base = (f: GuildFirst) => ({ t: f.t, slug: f.slug, name: f.name, surname: f.surname, classId: f.classId })
  const exalted = firsts
    .filter((f) => f.group === 'exalted' && f.t >= since && !used.has(f))
    .map((f) => ({ kind: 'reputation' as const, ...base(f), faction: f.label, standing: 'Exalted', first: 'Exalted' }))
  // Only boss firsts with a known time are added.
  const bosses = firsts
    .filter((f) => f.group === 'boss' && !f.before && f.t >= since && !used.has(f))
    .map((f) => ({ kind: 'boss' as const, ...base(f), boss: f.label, place: f.place ?? null, first: f.label }))
  return [...marked, ...exalted, ...bosses]
}

/** Newest first (the higher level first when a jump gave several the same time), within the window, with `link` set for members that have a character page. */
export function buildFeed(events: Omit<GuildEvent, 'link'>[], pages: Set<string>, now = Date.now()): GuildEvent[] {
  return events
    .filter((e) => e.t >= now - WINDOW && e.t <= now + DAY)
    .map((e) => ({ ...e, link: e.kind !== 'left' && pages.has(e.slug), ...(e.over && { over: { ...e.over, link: pages.has(e.over.slug) } }) }))
    .sort((a, b) => b.t - a.t || (b.level ?? 0) - (a.level ?? 0))
    .slice(0, MAX_EVENTS)
}

export const feedSince = (now = Date.now()) => now - WINDOW
