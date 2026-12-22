import { createIsomorphicFn } from '@tanstack/react-start'
import { professionFile } from './wow'
import type { AchievementDetails, CharacterData, ClassTalents, CraftingData, RecipeDetails, EventsData, FirstsData, LeaderboardsData, RosterData } from './types'

/**
 * The pages read the JSON files that `npm run fetch-data` writes to public/data/.
 * While prerendering they're read from disk; in the browser they're fetched next to the site.
 * Returns null when the file doesn't exist.
 */
const loadJson = createIsomorphicFn()
  .server(async (path: string) => {
    const { readFile } = await import('node:fs/promises')
    const { resolve } = await import('node:path')
    try {
      return JSON.parse(await readFile(resolve('public/data', path), 'utf8'))
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code === 'ENOENT') return null
      throw e
    }
  })
  .client(async (path: string) => {
    // Pages serves JSON with max-age=600, so without no-cache the browser could reuse a copy older than
    // the page you just loaded. no-cache asks the server every time (a 304 when nothing has changed).
    const res = await fetch(`${import.meta.env.BASE_URL}data/${path.split('/').map(encodeURIComponent).join('/')}`, {
      cache: 'no-cache',
    })
    if (res.status === 404 || !res.headers.get('content-type')?.includes('json')) return null
    if (!res.ok) throw new Error(`Servern svarade ${res.status}. Försök ladda om sidan.`)
    return res.json()
  })

export async function loadRoster(): Promise<RosterData> {
  const data = await loadJson('roster.json')
  if (!data) throw new Error('Ingen guilddata än. Kör npm run fetch-data.')
  return data
}

export async function loadCharacter(slug: string): Promise<CharacterData | null> {
  const clean = slug.trim().toLowerCase()
  if (!clean || clean.length > 80 || /[/?#\\.]/.test(clean)) return null
  return loadJson(`character/${clean}.json`)
}

/** Talent tree layout for a class, or null when it hasn't been fetched yet. */
export async function loadTalents(classId: number): Promise<ClassTalents | null> {
  if (!Number.isInteger(classId) || classId <= 0) return null
  return loadJson(`talents/${classId}.json`)
}

/** The front page's feed; empty when the data run hasn't written it yet. */
export async function loadEvents(): Promise<EventsData> {
  return (await loadJson('events.json')) ?? { events: [] }
}

/** The leaderboards (src/server/leaderboards.ts), or null before the first data run. */
export async function loadLeaderboards(): Promise<LeaderboardsData | null> {
  return loadJson('leaderboards.json')
}

/** The guild's firsts (src/server/firsts.ts), or null before the first data run that wrote them. */
export async function loadFirsts(): Promise<FirstsData | null> {
  return loadJson('firsts.json')
}

/** Who knows which recipes (src/server/crafting.ts), or null before the first data run that wrote it. */
export async function loadCrafting(): Promise<CraftingData | null> {
  return loadJson('crafting.json')
}

let achievements: Promise<AchievementDetails | null> | null = null

/**
 * Every achievement the guild has, for the tooltips, loaded once per visit on the first hover.
 * Null when the file isn't there yet; a failed load is tried again next time.
 */
export function loadAchievementDetails(): Promise<AchievementDetails | null> {
  achievements ??= loadJson('achievements.json').catch((e: unknown) => {
    achievements = null
    throw e
  }) as Promise<AchievementDetails | null>
  return achievements
}

const recipeCache = new Map<string, Promise<RecipeDetails | null>>()

/**
 * One profession's recipe details (reagents, crafted item) for the tooltips on /crafting, loaded once per visit.
 * Null when the file isn't there yet; a failed load is tried again next time.
 */
export function loadRecipeDetails(profession: string): Promise<RecipeDetails | null> {
  const file = professionFile(profession)
  let p = recipeCache.get(file)
  if (!p) {
    p = loadJson(`recipes/${file}.json`).catch((e: unknown) => {
      recipeCache.delete(file)
      throw e
    }) as Promise<RecipeDetails | null>
    recipeCache.set(file, p)
  }
  return p
}
