import { bnet } from './blizzard'
import { Writes, getMany, getPrefix } from './db'
import { serverConfig } from './config'
import { historyKey, recordLevel } from './history'
import { loadRoster } from './guild'

/**
 * Runs on a timer (see src/server.ts). Keeps the roster and every member's level fresh
 * without making visitors wait. Each run updates the members with the oldest data, at most
 * BATCH of them, to go easy on the API quota.
 */
const BATCH = 30

export async function warmGuild() {
  if (serverConfig.demo) return
  const roster = await loadRoster()
  const levels = await getPrefix('level:')

  const due = roster.data.members
    .map((m) => ({ slug: m.slug, at: levels.get(`level:${m.slug}`)?.fetchedAt ?? 0 }))
    .filter((m) => Date.now() - m.at > serverConfig.characterTtl)
    .sort((a, b) => a.at - b.at)
    .slice(0, BATCH)
  if (!due.length) return

  const histories = await getMany(due.map((m) => historyKey(m.slug)))
  const writes = new Writes()
  await Promise.all(
    due.map(async ({ slug }) => {
      try {
        const profile = await bnet(`/profile/wow/character/${encodeURIComponent(slug)}`, 'profile')
        // Not on the armory (under level 10, never logged out): note the attempt so it waits for the next cycle.
        if (!profile) return writes.set(`level:${slug}`, { level: 0 })
        writes.set(`summary:${slug}`, profile)
        if (profile.level) recordLevel(slug, profile.level, histories.get(historyKey(slug)), writes)
      } catch {
        /* try again next run */
      }
    }),
  )
  await writes.flush()
  console.log(`[warm] updated ${due.length} of ${roster.data.members.length} members`)
}
