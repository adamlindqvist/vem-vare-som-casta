import type { Entry, Writes } from './db'
import type { LevelPoint } from '../lib/types'

const MAX_POINTS = 400
export const historyKey = (slug: string) => `history:${slug}`
export const levelKey = (slug: string) => `level:${slug}`

/**
 * Blizzard doesn't keep level history, so the site records a point whenever it sees a new level.
 * Also stores the latest level on its own small key, which the roster reads for every member.
 */
export function recordLevel(slug: string, level: number, history: Entry<LevelPoint[]> | undefined, writes: Writes) {
  writes.set(levelKey(slug), { level })
  const points = history?.data ?? []
  if (points[points.length - 1]?.level === level) return points
  const next = [...points, { t: Date.now(), level }].slice(-MAX_POINTS)
  writes.set(historyKey(slug), next)
  return next
}
