import type { Entry, Writes } from './db'
import type { LevelPoint } from '../lib/types'

const MAX_POINTS = 400
export const historyKey = (slug: string) => `history:${slug}`
export const levelKey = (slug: string) => `level:${slug}`

/**
 * When a new level was reached. Blizzard has no such time, and a data run may see the new level
 * hours later, so the last login (Blizzard's last_login_timestamp) is used when it falls after the
 * previous point: the level-up happened before it, or close to it. Otherwise the time it was seen.
 */
export function levelUpTime(prev: LevelPoint | undefined, seenAt: number, lastLogin: number | null | undefined) {
  return prev && lastLogin && lastLogin > prev.t && lastLogin < seenAt ? lastLogin : seenAt
}

/**
 * Blizzard doesn't keep level history, so the site records a point whenever it sees a new level.
 * Also stores the latest level on its own small key, which the roster reads for every member.
 */
export function recordLevel(slug: string, level: number, history: Entry<LevelPoint[]> | undefined, writes: Writes, lastLogin?: number | null) {
  writes.set(levelKey(slug), { level })
  const points = history?.data ?? []
  const prev = points[points.length - 1]
  if (prev?.level === level) return points
  const next = [...points, { t: levelUpTime(prev, Date.now(), lastLogin), level }].slice(-MAX_POINTS)
  writes.set(historyKey(slug), next)
  return next
}
