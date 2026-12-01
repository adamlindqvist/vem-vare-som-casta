import { guildConfig } from '../guild.config'
import type { RosterMember } from './types'

/**
 * Fish catches are JSON files in /content/catches, one file per catch, registered through
 * /fishing/register (which opens GitHub with the file filled in). Commit, and the deploy shows it.
 *
 *   content/catches/2026-12-01-börje-15-pound-mud-snapper.json
 *   { "character": "Börje", "fish": "15 Pound Mud Snapper", "weight": 15, "date": "2026-12-01", "time": "21:14", "zone": "Stranglethorn Vale" }
 *
 * Only `character`, `fish` and `date` are required. `weight` is in pounds; fish without one count as
 * catches but can't top a leaderboard. Files that don't parse are skipped with a warning in the build log.
 */
export type Catch = {
  id: string
  character: string
  fish: string
  /** Pounds, or null when the fish has no weight. */
  weight: number | null
  /** YYYY-MM-DD, the in-game date of the catch. */
  date: string
  /** HH:MM, optional. */
  time: string | null
  zone: string | null
}

const files = import.meta.glob('/content/catches/*.json', { query: '?raw', import: 'default', eager: true }) as Record<string, string>

const DATE = /^\d{4}-\d{2}-\d{2}$/
const TIME = /^\d{1,2}:\d{2}$/
const str = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim() : null)

/** "15 Pound Mud Snapper" → 15. */
export function weightFromName(fish: string): number | null {
  const m = fish.match(/(\d+(?:[.,]\d+)?)\s*(?:pound|lb)s?\b/i)
  return m ? Number(m[1].replace(',', '.')) : null
}

export function parseCatch(id: string, raw: unknown): Catch | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Record<string, unknown>
  const character = str(r.character)
  const fish = str(r.fish)
  const date = str(r.date)
  if (!character || !fish || !date || !DATE.test(date) || Number.isNaN(Date.parse(date))) return null
  const w = typeof r.weight === 'number' ? r.weight : typeof r.weight === 'string' ? Number(r.weight) : NaN
  const time = str(r.time)
  return {
    id,
    character,
    fish,
    weight: Number.isFinite(w) && w > 0 ? w : weightFromName(fish),
    date,
    time: time && TIME.test(time) ? time.padStart(5, '0') : null,
    zone: str(r.zone),
  }
}

export const catches: Catch[] = Object.entries(files)
  .flatMap(([path, raw]) => {
    const id = path.split('/').pop()!.replace(/\.json$/, '')
    let c: Catch | null = null
    try {
      c = parseCatch(id, JSON.parse(raw))
    } catch {}
    if (!c) console.warn(`[fishing] skipped ${path}: needs "character", "fish" and "date" (YYYY-MM-DD)`)
    return c ? [c] : []
  })
  .sort((a, b) => byNewest(a, b))

export function byNewest(a: Catch, b: Catch) {
  return b.date.localeCompare(a.date) || (b.time ?? '').localeCompare(a.time ?? '') || a.id.localeCompare(b.id)
}

/** Heaviest first; on equal weight the earlier catch wins, since it got there first. */
export function byWeight(a: Catch, b: Catch) {
  return (b.weight ?? -1) - (a.weight ?? -1) || a.date.localeCompare(b.date) || (a.time ?? '').localeCompare(b.time ?? '')
}

export function biggest(list: Catch[]): Catch | null {
  const weighed = list.filter((c) => c.weight != null)
  return weighed.length ? [...weighed].sort(byWeight)[0] : null
}

/** Catches that beat the all-time record when they were caught, oldest first. The first weighed catch counts. */
export function recordCatches(list: Catch[]): Catch[] {
  const out: Catch[] = []
  for (const c of [...list].reverse()) {
    if (c.weight != null && (!out.length || c.weight > out[out.length - 1].weight!)) out.push(c)
  }
  return out
}

/** When a catch happened as a timestamp; catches without a time count as noon. */
export const catchTime = (c: Catch) => Date.parse(`${c.date}T${c.time ?? '12:00'}:00Z`)

// ---------- Weeks (ISO: Monday to Sunday) ----------

export type Week = { key: string; year: number; week: number; start: string; end: string }

const iso = (d: Date) => d.toISOString().slice(0, 10)

/** The ISO week a YYYY-MM-DD date falls in. Dates are handled as UTC so time zones can't shift them. */
export function weekOf(date: string): Week {
  const d = new Date(`${date}T00:00:00Z`)
  const day = (d.getUTCDay() + 6) % 7 // Monday = 0
  const start = new Date(d.getTime() - day * 86_400_000)
  const thursday = new Date(start.getTime() + 3 * 86_400_000)
  const year = thursday.getUTCFullYear()
  const week = Math.floor((thursday.getTime() - Date.UTC(year, 0, 1)) / (7 * 86_400_000)) + 1
  return {
    key: `${year}-W${String(week).padStart(2, '0')}`,
    year,
    week,
    start: iso(start),
    end: iso(new Date(start.getTime() + 6 * 86_400_000)),
  }
}

export function formatDay(date: string) {
  return new Date(`${date}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
}

export function weekLabel(w: Week) {
  const opts = { day: 'numeric', month: 'short', timeZone: 'UTC' } as const
  const from = new Date(`${w.start}T00:00:00Z`).toLocaleDateString('en-GB', opts)
  return `Week ${w.week}, ${from} – ${formatDay(w.end)}`
}

/** Today as YYYY-MM-DD in the guild's time zone (EU realms run on Central European time). */
export function today(now = new Date()) {
  return now.toLocaleDateString('sv-SE', { timeZone: 'Europe/Stockholm' })
}

export type WeekWinner = { week: Week; winner: Catch; catches: number }

/** The heaviest fish of every week that has a weighed catch, newest week first. */
export function weeklyWinners(list: Catch[]): WeekWinner[] {
  const weeks = new Map<string, { week: Week; list: Catch[] }>()
  for (const c of list) {
    const w = weekOf(c.date)
    const entry = weeks.get(w.key) ?? { week: w, list: [] }
    entry.list.push(c)
    weeks.set(w.key, entry)
  }
  return [...weeks.values()]
    .flatMap(({ week, list }) => {
      const winner = biggest(list)
      return winner ? [{ week, winner, catches: list.length }] : []
    })
    .sort((a, b) => b.week.key.localeCompare(a.week.key))
}

// ---------- Characters ----------

/**
 * Catches name a character the way it shows in game ("Börje") or in full ("Börje Blyhagel").
 * Matches the full slug first, then a first name that only one member has.
 */
export function findMember(character: string, members: RosterMember[]): RosterMember | null {
  const key = character.trim().toLowerCase().replace(/\s+/g, '-')
  const exact = members.find((m) => m.slug === key)
  if (exact) return exact
  const first = key.split('-')[0]
  const named = members.filter((m) => m.name.toLowerCase() === first)
  return named.length === 1 ? named[0] : null
}

/** Groups catches by fisher: a roster member's slug when found, otherwise the name as written. */
export function fisherKey(character: string, members: RosterMember[]) {
  return findMember(character, members)?.slug ?? character.trim().toLowerCase()
}

export type Fisher = { key: string; character: string; member: RosterMember | null; catches: number; biggest: Catch | null; last: Catch }

export function fishers(list: Catch[], members: RosterMember[]): Fisher[] {
  const groups = new Map<string, Catch[]>()
  for (const c of list) {
    const k = fisherKey(c.character, members)
    groups.set(k, [...(groups.get(k) ?? []), c])
  }
  return [...groups].map(([key, cs]) => {
    const sorted = [...cs].sort(byNewest)
    return { key, character: sorted[0].character, member: findMember(sorted[0].character, members), catches: cs.length, biggest: biggest(cs), last: sorted[0] }
  })
}

// ---------- Registering ----------

const fileSlug = (s: string) =>
  s.trim().toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '').slice(0, 60)

export function catchFileName(c: Omit<Catch, 'id'>) {
  const time = c.time ? `-${c.time.replace(':', '')}` : ''
  return `${c.date}${time}-${fileSlug(c.character)}-${fileSlug(c.fish)}.json`
}

export function catchFileContent(c: Omit<Catch, 'id'>) {
  const out: Record<string, unknown> = { character: c.character, fish: c.fish }
  if (c.weight != null) out.weight = c.weight
  out.date = c.date
  if (c.time) out.time = c.time
  if (c.zone) out.zone = c.zone
  return `${JSON.stringify(out, null, 2)}\n`
}

/**
 * GitHub's "new file" page with the catch filled in. People with write access commit it straight
 * to the branch (which deploys the site); everyone else is offered a pull request instead.
 */
export function githubNewFileUrl(c: Omit<Catch, 'id'>) {
  const { repo, branch } = guildConfig.github
  const params = new URLSearchParams({
    filename: `content/catches/${catchFileName(c)}`,
    value: catchFileContent(c),
    message: `Register catch: ${c.character}, ${c.fish}`,
  })
  return `https://github.com/${repo}/new/${branch}?${params}`
}

/**
 * Reads the line casta-fishing posts in guild chat, copied with or without the chat prefix:
 *   [21:14] [Börje]: [Casta Fishing] caught [15 Pound Mud Snapper] (15 lb) in Stranglethorn Vale on 2026-12-01 21:14
 */
export function parseChatLine(line: string): Partial<Omit<Catch, 'id'>> {
  const out: Partial<Omit<Catch, 'id'>> = {}
  // The sender is the bracketed name right before the colon; some chat-copy addons drop the brackets.
  const sender = line.match(/\[([^\]]+)\]:/) ?? line.match(/^\s*(?:\[[\d:]+\]\s*)?([^\s:[\]]+):/)
  if (sender) out.character = sender[1].replace(/-.*$/, '').trim()
  const fish = line.match(/caught\s+\[([^\]]+)\]/i)
  if (fish) out.fish = fish[1].trim()
  const weight = line.match(/\((\d+(?:[.,]\d+)?)\s*lb\)/i)
  if (weight) out.weight = Number(weight[1].replace(',', '.'))
  else if (out.fish) out.weight = weightFromName(out.fish)
  const zone = line.match(/\bin\s+(.+?)\s+on\s+\d{4}-/i)
  if (zone) out.zone = zone[1].trim()
  const when = line.match(/\bon\s+(\d{4}-\d{2}-\d{2})(?:\s+(\d{1,2}:\d{2}))?/i)
  if (when) {
    out.date = when[1]
    if (when[2]) out.time = when[2].padStart(5, '0')
  }
  return out
}
