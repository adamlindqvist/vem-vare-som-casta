import { bnet } from './blizzard'
import { Writes, getMany, getPrefix, isFresh, type Entry } from './db'
import { serverConfig } from './config'
import { LOOKUPS_KEY, className, raceName, resolveLookups } from './lookups'
import { demoRoster } from './mock'
import { guildConfig } from '../guild.config'
import type { Character, GuildInfo, HonoraryMember, RosterData, RosterMember } from '../lib/types'

export type StoredRoster = { guild: GuildInfo; members: RosterMember[] }
export const rosterKey = () => `roster:${serverConfig.guildSlug}`

/** The honorary members' slugs, without those who are in the guild. */
export function honorarySlugs(members: RosterMember[]): string[] {
  const inGuild = new Set(members.map((m) => m.slug))
  return [...new Set(guildConfig.honorary.map((s) => s.trim().toLowerCase()))].filter((s) => s && !inGuild.has(s))
}

export const toHonorary = (c: Character): HonoraryMember => ({
  slug: c.slug,
  name: c.name,
  surname: c.surname,
  level: c.level,
  classId: c.classId,
  className: c.className,
  raceName: c.raceName,
})

const text = (v: any) => (typeof v === 'string' ? v : v?.name ?? null)

async function fetchRoster(lookupsEntry: Entry<any> | undefined, writes: Writes): Promise<StoredRoster> {
  const slug = encodeURIComponent(serverConfig.guildSlug)
  const [guild, roster, lookups] = await Promise.all([
    bnet(`/data/wow/guild/${slug}`, 'profile'),
    bnet(`/data/wow/guild/${slug}/roster`, 'profile'),
    resolveLookups(lookupsEntry, writes),
  ])
  if (!roster) throw new Error(`Guild "${serverConfig.guildSlug}" wasn't found on the Blizzard API. Check GUILD_SLUG.`)

  const members: RosterMember[] = (roster.members ?? []).map((m: any) => {
    const c = m.character ?? {}
    const surname: string | null = c.surname ?? null
    const classId = c.playable_class?.id ?? 0
    const raceId = c.playable_race?.id ?? 0
    return {
      slug: (c.slug ?? [c.name, surname].filter(Boolean).join('-')).toLowerCase(),
      name: c.name ?? '?',
      surname,
      level: c.level ?? 0,
      classId,
      className: className(lookups, classId),
      raceId,
      raceName: raceName(lookups, raceId),
      rank: m.rank ?? 0,
    }
  })

  return {
    guild: {
      name: guild?.name ?? roster.guild?.name ?? guildConfig.name,
      faction: text(guild?.faction ?? roster.guild?.faction),
      ruleset: text(guild?.ruleset ?? roster.guild?.ruleset),
      memberCount: guild?.member_count ?? members.length,
      achievementPoints: guild?.achievement_points ?? null,
      createdAt: guild?.created_timestamp ?? null,
    },
    members,
  }
}

/**
 * Returns the stored roster, fetching it from Blizzard when it's older than the cache time.
 * Falls back to the saved roster (marked stale) if Blizzard doesn't answer.
 */
export async function loadRoster(opts: { force?: boolean } = {}): Promise<Entry<StoredRoster> & { stale: boolean }> {
  const cache = await getMany([rosterKey(), LOOKUPS_KEY])
  const cached = cache.get(rosterKey()) as Entry<StoredRoster> | undefined
  if (!opts.force && isFresh(cached, serverConfig.rosterTtl)) return { ...cached!, stale: false }

  const writes = new Writes()
  try {
    const data = await fetchRoster(cache.get(LOOKUPS_KEY), writes)
    writes.set(rosterKey(), data)
    await writes.flush()
    return { data, fetchedAt: Date.now(), stale: false }
  } catch (err) {
    if (cached) {
      console.warn('[roster] serving saved roster:', (err as Error).message)
      return { ...cached, stale: true }
    }
    throw err
  }
}

export async function getRoster(opts: { force?: boolean } = {}): Promise<Omit<RosterData, 'honorary'>> {
  if (serverConfig.demo) return { ...demoRoster(), fetchedAt: Date.now() - 12 * 60_000, stale: false, demo: true }

  const [roster, levels] = await Promise.all([loadRoster(opts), getPrefix('level:')])
  // The roster's levels lag behind the game; the scheduled job keeps each member's real level in the database.
  const members = roster.data.members.map((m) => {
    const level = Math.max(m.level, levels.get(`level:${m.slug}`)?.data?.level ?? 0)
    return level === m.level ? m : { ...m, level }
  })
  return { guild: roster.data.guild, members, fetchedAt: roster.fetchedAt, stale: roster.stale, demo: false }
}
