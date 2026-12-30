import { bnet } from './blizzard'
import { Writes, getMany, isFresh } from './db'
import type { AchievementDetail, AchievementDetails, Character, FirstsData } from '../lib/types'

/**
 * Achievement details for the tooltips: description, criteria, reward and icon from /data/wow/achievement/{id} and
 * /data/wow/media/achievement/{id}, and who in the guild has each one, from the characters' completed achievements.
 * Checked against the real API on 2026-12-22: Forever answers in static-forever-eu, Classic Era and retail don't.
 *
 * Only achievements a member has are fetched, two calls each, saved 30 days as `achievement:{id}`.
 * ACHIEVEMENT_CALL_BUDGET caps one run; the rest are fetched next run, and until then the tooltip
 * shows only who has it.
 */
const TTL = 30 * 24 * 3600_000
const ACHIEVEMENT_CALL_BUDGET = 400
const key = (id: number) => `achievement:${id}`

/** What's saved per achievement. All empty when Blizzard has no such achievement. */
type Saved = Pick<AchievementDetail, 'icon' | 'description' | 'reward' | 'criteria'>

const str = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim() : null)

async function fetchAchievement(id: number): Promise<Saved> {
  const [a, media] = await Promise.all([
    bnet(`/data/wow/achievement/${id}`, 'static'),
    bnet(`/data/wow/media/achievement/${id}`, 'static').catch(() => null),
  ])
  const criteria = (Array.isArray(a?.criteria?.child_criteria) ? a.criteria.child_criteria : [])
    .map((x: any) => str(x?.description))
    .filter((x: string | null): x is string => x != null)
  const assets = Array.isArray(media?.assets) ? media.assets : []
  return {
    icon: str(assets.find((x: any) => x?.key === 'icon')?.value),
    description: str(a?.description),
    reward: str(a?.reward_description),
    // A single one only repeats the description ("150 Alchemy Skill").
    criteria: criteria.length > 1 ? criteria : [],
  }
}

/** Who in the guild has each achievement, earliest first, by achievement id. Empty when only honorary members have it. */
function holders(chars: Character[]) {
  const out = new Map<number, AchievementDetail['who']>()
  for (const c of chars) {
    for (const a of c.achievements?.completed ?? []) {
      const who = out.get(a.id) ?? []
      if (!c.honorary) who.push({ slug: c.slug, name: c.name, surname: c.surname, classId: c.classId, t: a.completedAt })
      out.set(a.id, who)
    }
  }
  for (const who of out.values()) who.sort((a, b) => a.t - b.t)
  return out
}

/** Fetches what's missing or older than 30 days, within the budget, and returns every achievement the guild has. */
export async function resolveAchievements(chars: Character[]): Promise<AchievementDetails> {
  const who = holders(chars)
  const ids = [...who.keys()]
  const saved = await getMany(ids.map(key))
  const details = new Map<number, Saved>()
  for (const id of ids) {
    const e = saved.get(key(id))
    if (e) details.set(id, e.data)
  }
  const due = ids.filter((id) => !isFresh(saved.get(key(id)), TTL))

  const writes = new Writes()
  let fetched = 0
  // bnet() limits the number of parallel API calls.
  await Promise.all(
    due.slice(0, ACHIEVEMENT_CALL_BUDGET / 2).map(async (id) => {
      try {
        const d = await fetchAchievement(id)
        details.set(id, d)
        writes.set(key(id), d)
        fetched++
      } catch (e) {
        console.warn(`[achievements] ${id}: ${(e as Error).message}`)
      }
    }),
  )
  await writes.flush().catch((e) => console.error('[achievements] saving to the database failed', e))
  const missing = due.length - fetched
  console.log(`[achievements] ${ids.length} achievements, ${fetched} fetched this run${missing > 0 ? `, ${missing} left for next run` : ''}`)
  return Object.fromEntries(ids.map((id) => [id, { icon: null, description: null, reward: null, criteria: [], ...details.get(id), who: who.get(id)! }]))
}

/** Demo mode: made-up descriptions so the tooltips can be tried without an API key. */
export function demoAchievements(chars: Character[]): AchievementDetails {
  const description = 'Demo: beskrivningen visas här när API-nyckeln är inställd.'
  return Object.fromEntries([...holders(chars)].map(([id, who]) => [id, { icon: null, description, reward: null, criteria: [], who }]))
}

/** Sets id and icon on the character's recent achievements, which the feed and the character page show with a tooltip. */
export function withAchievementRefs(c: Character, details: AchievementDetails): Character {
  if (!c.achievements) return c
  const completed = c.achievements.completed ?? []
  const recent = c.achievements.recent.map((a) => {
    const id = (completed.find((x) => x.name === a.name && x.completedAt === a.completedAt) ?? completed.find((x) => x.name === a.name))?.id
    return id == null ? a : { ...a, id, icon: details[id]?.icon ?? null }
  })
  return { ...c, achievements: { ...c.achievements, recent } }
}

/** Sets the icon on achievement firsts; their key is `achievement:{id}`. */
export function withFirstIcons(data: FirstsData, details: AchievementDetails): FirstsData {
  const icon = (k: string) => (k.startsWith('achievement:') ? (details[k.slice('achievement:'.length)]?.icon ?? null) : null)
  return { ...data, firsts: data.firsts.map((f) => ({ ...f, icon: icon(f.key) })) }
}
