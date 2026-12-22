import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { Writes, getPrefix } from './db'
import { serverConfig } from './config'
import { getCharacter } from './character'
import { getRoster, loadRoster } from './guild'
import { resolveTalentLayouts } from './talents'
import { captureModels } from './modelviewer'
import { buildLeaderboards, weekBases } from './leaderboards'
import { achievementEvents, buildFeed, feedSince, levelEvents, markFirsts, rosterEvents } from './events'
import { firstsData, mergeFirsts, updateFirsts } from './firsts'
import { demoAchievements, resolveAchievements, withAchievementRefs, withFirstIcons } from './achievements'
import { buildCrafting } from './crafting'
import { demoRecipes, resolveRecipes } from './recipes'
import { changeEvents, demoChangeEvents, leadEvents, weeklyWinnerEvents } from './changes'
import type { AchievementDetails, Character, CraftingData, GuildEvent, GuildFirst } from '../lib/types'

/**
 * Run by `npm run fetch-data` (scripts/fetch-data.mjs) before each build, hourly in the deploy workflow.
 *
 * 1. Fetches the roster.
 * 2. Refreshes the members with the oldest data, at most CHARACTERS_PER_RUN, to go easy on the API quota.
 * 3. Writes the JSON files the pages load: roster.json and character/<slug>.json for every member
 *    with saved data. Members not refreshed this run use their saved data (no API calls).
 * 4. Saves the 3D model viewer's files for characters whose look changed (src/server/modelviewer.ts).
 * 5. Writes events.json, the feed of level-ups, achievements, joins and leaves (src/server/events.ts), and of
 *    new gear, recipes, reputation, bosses, PvP, pets, milestones, mounts, new leaders and weekly leaderboard winners (src/server/changes.ts).
 * 6. Writes leaderboards.json from the game's statistics, all-time and this week (src/server/leaderboards.ts).
 * 7. Writes firsts.json, the guild's firsts (src/server/firsts.ts); new ones are marked in the feed.
 * 8. Writes crafting.json, who knows which recipes (src/server/crafting.ts). Recipes are left out of the character pages.
 * 9. Writes recipes/<profession>.json, each recipe's reagents and crafted item for the tooltips on /crafting
 *    (src/server/recipes.ts). Loaded only when a visitor hovers a recipe.
 * 10. Writes achievements.json, each achievement's description and who has it, for the tooltips
 *    (src/server/achievements.ts). Loaded only when a visitor hovers an achievement.
 */
const withoutRecipes = (c: Character): Character => ({ ...c, professions: c.professions?.map(({ recipes: _, ...p }) => p) ?? null })
const checkedKey = (slug: string) => `checked:${slug}`

export async function writeSnapshot(outDir: string) {
  rmSync(outDir, { recursive: true, force: true })
  mkdirSync(join(outDir, 'character'), { recursive: true })
  mkdirSync(join(outDir, 'talents'), { recursive: true })
  mkdirSync(join(outDir, 'recipes'), { recursive: true })
  const write = (path: string, data: unknown) => writeFileSync(join(outDir, path), JSON.stringify(data))

  if (serverConfig.demo) {
    const roster = await getRoster()
    write('roster.json', roster)
    const loaded = []
    for (const m of roster.members) loaded.push({ slug: m.slug, c: await getCharacter(m.slug) })
    const achievements = demoAchievements(loaded.flatMap(({ c }) => c.character ?? []))
    write('achievements.json', achievements)
    const chars: Character[] = []
    for (const { slug, c: raw } of loaded) {
      const c = raw.character ? { ...raw, character: withAchievementRefs(raw.character, achievements) } : raw
      write(`character/${slug}.json`, c.character ? { ...c, character: withoutRecipes(c.character) } : c)
      if (c.character) chars.push(c.character)
    }
    const demoPages = new Set(chars.map((c) => c.slug))
    const demoFirsts = firstsData(mergeFirsts(chars, {}, null).records, demoPages, Date.now() - 30 * 24 * 3600_000)
    write('firsts.json', withFirstIcons(demoFirsts, achievements))
    // Demo: pretend the week began with 90% of today's numbers.
    const bases = new Map(chars.map((c) => [c.slug, Object.fromEntries(Object.entries(c.counters ?? {}).map(([k, v]) => [k, Math.floor(v * 0.9)]))]))
    const demoBoards = buildLeaderboards(chars, bases)
    write('leaderboards.json', demoBoards)
    const demoCrafting = buildCrafting(chars)
    for (const [file, details] of demoRecipes(demoCrafting)) write(`recipes/${file}.json`, details)
    write('crafting.json', demoCrafting)
    writeFeed(write, chars, demoChangeEvents(chars, demoBoards), demoPages, demoFirsts.firsts, demoCrafting)
    console.log(`[data] demo data for ${roster.members.length} members (demo mode: no Blizzard API key, or DEMO_MODE=true)`)
    return
  }

  const { data, stale } = await loadRoster({ force: true })
  if (stale) console.warn('[data] Blizzard did not return the roster; using the saved one')

  // Oldest first. "checked" is set on every attempt, so characters not on the armory yet
  // (under level 10, never logged out) wait for their turn instead of being tried first every run.
  const checked = await getPrefix('checked:')
  const due = data.members
    .map((m) => ({ slug: m.slug, at: checked.get(checkedKey(m.slug))?.fetchedAt ?? 0 }))
    .filter((m) => Date.now() - m.at > serverConfig.characterTtl)
    .sort((a, b) => a.at - b.at)
    .slice(0, serverConfig.charactersPerRun)

  // Members Blizzard didn't answer for keep their saved data, marked stale on the page.
  const failed = new Set<string>()
  // A few at a time; bnet() limits the total number of parallel API calls.
  for (let i = 0; i < due.length; i += 4) {
    await Promise.all(
      due.slice(i, i + 4).map(async ({ slug }) => {
        try {
          if ((await getCharacter(slug)).stale) failed.add(slug)
        } catch (e) {
          failed.add(slug)
          console.warn(`[data] ${slug}: ${(e as Error).message}`)
        }
      }),
    )
  }
  const marks = new Writes()
  for (const { slug } of due) marks.set(checkedKey(slug), true)
  await marks.flush()

  // Roster again, now with the levels just fetched merged in.
  const roster = await getRoster()
  let pages = 0
  const classIds: number[] = []
  // Render per member, for the group photo on the front page.
  const renders = new Map<string, string>()
  const characters = []
  for (const m of data.members) {
    const c = await getCharacter(m.slug, { offline: true })
    if (c.character) characters.push({ ...c, character: c.character })
  }
  // Before the pages' files: they show each achievement's icon.
  const achievements: AchievementDetails = await resolveAchievements(characters.map((c) => c.character)).catch((e) => {
    console.warn(`[achievements] ${(e as Error).message}`)
    return {}
  })
  write('achievements.json', achievements)
  for (const c of characters) c.character = withAchievementRefs(c.character, achievements)
  // 3D models: only characters whose viewer files were saved get one; the rest show the render.
  const models = new Map(characters.flatMap(({ character: ch }) => (ch.model ? [[ch.slug, ch.model] as const] : [])))
  const withModel = await captureModels(models).catch((e) => {
    console.warn(`[model] ${(e as Error).message}`)
    return new Set<string>()
  })
  for (const c of characters) {
    const ch = { ...c.character, model: withModel.has(c.character.slug) ? c.character.model : null }
    write(`character/${ch.slug}.json`, { ...c, character: withoutRecipes(ch), stale: c.stale || failed.has(ch.slug) })
    classIds.push(ch.classId)
    if (ch.media.main) renders.set(ch.slug, ch.media.main)
    pages++
  }
  write('roster.json', {
    ...roster,
    members: roster.members.map((m) => ({ ...m, render: renders.get(m.slug) ?? null })),
    stale: roster.stale || stale,
  })

  const pageSlugs = new Set(characters.map((c) => c.character.slug))
  const firsts = await updateFirsts(
    characters.map((c) => c.character),
    pageSlugs,
  )
  write('firsts.json', withFirstIcons(firsts, achievements))

  const chars = characters.map((c) => c.character)
  const boards = buildLeaderboards(chars, await weekBases(chars))
  write('leaderboards.json', boards)
  // In this order: all three save the change events.
  const changes = await changeEvents(chars)
  const weekly = await weeklyWinnerEvents(boards)
  const leads = await leadEvents(boards)
  // Recipe details first: they add each recipe's icon to crafting.json and the feed.
  const crafting = buildCrafting(chars)
  const recipeFiles = await resolveRecipes(crafting).catch((e) => {
    console.warn(`[recipes] ${(e as Error).message}`)
    return new Map()
  })
  for (const [file, details] of recipeFiles) write(`recipes/${file}.json`, details)
  write('crafting.json', crafting)
  writeFeed(write, chars, [...(await rosterEvents(data.members)), ...changes, ...weekly, ...leads], pageSlugs, firsts.firsts, crafting)

  // Talent tree layouts, one file per class. Pages without one list the talents instead.
  const layouts = await resolveTalentLayouts(classIds)
  for (const [classId, layout] of layouts) write(`talents/${classId}.json`, layout)
  console.log(
    `[data] refreshed ${due.length - failed.size} of ${data.members.length} members` +
      `${failed.size ? `, ${failed.size} failed` : ''}; ${pages} character pages; talent trees for ${layouts.size} classes`,
  )
}

function writeFeed(
  write: (path: string, data: unknown) => void,
  chars: Character[],
  stored: Parameters<typeof buildFeed>[0],
  pages: Set<string>,
  firsts: GuildFirst[],
  crafting: CraftingData,
) {
  const since = feedSince()
  const events = [...stored, ...chars.flatMap((c) => [...levelEvents(c, since), ...achievementEvents(c, since)])]
  write('events.json', { events: withRecipeRefs(buildFeed(markFirsts(events, firsts, since), pages), crafting) })
}

/**
 * Recipe events keep names only, so each name is matched to its id and icon in the same profession
 * for the tooltips in the feed. A recipe nobody knows any more (they left) gets null and shows as text.
 */
function withRecipeRefs(events: GuildEvent[], crafting: CraftingData): GuildEvent[] {
  const byName = new Map(crafting.recipes.map((r) => [`${r.profession}:${r.name}`, { id: r.id, icon: r.icon ?? null }]))
  return events.map((e) =>
    e.kind === 'recipes' && e.recipes ? { ...e, recipeRefs: e.recipes.map((n) => byName.get(`${e.profession}:${n}`) ?? null) } : e,
  )
}
