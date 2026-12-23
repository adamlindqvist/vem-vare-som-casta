import type { GuildEvent } from './types'

/**
 * Which level-ups this browser has already celebrated in the feed. Only level-ups after the first visit count as
 * new, so nobody's first look at the feed goes off all at once.
 */
const KEY = 'casta:levels'
/** More than the feed holds in its 30 days. */
const MAX_SEEN = 500

type Seen = { since: number; seen: string[] }

export const levelKey = (e: GuildEvent) => `${e.slug}-${e.level}`

function read(): Seen {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null')
    if (typeof saved?.since === 'number' && Array.isArray(saved.seen)) return saved
  } catch {
    // Unreadable or blocked: treat it as a first visit.
  }
  const first = { since: Date.now(), seen: [] }
  write(first)
  return first
}

function write(value: Seen) {
  try {
    localStorage.setItem(KEY, JSON.stringify(value))
  } catch {
    // Storage blocked or full: the level-up may be celebrated again next time.
  }
}

export function newLevels(events: GuildEvent[]): Set<string> {
  const { since, seen } = read()
  const old = new Set(seen)
  return new Set(events.filter((e) => e.kind === 'level' && e.t > since && !old.has(levelKey(e))).map(levelKey))
}

export function markLevelsSeen(keys: string[]) {
  const saved = read()
  write({ ...saved, seen: [...new Set([...saved.seen, ...keys])].slice(-MAX_SEEN) })
}
