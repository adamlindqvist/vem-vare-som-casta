import { bnet, namespace } from './blizzard'
import { Writes, getMany, isFresh, type Entry } from './db'
import { serverConfig } from './config'
import { historyKey, recordLevel } from './history'
import { demoCharacter } from './mock'
import { normalizeAppearance, resolveModel } from './appearance'
import { SLOT_NAMES } from '../lib/wow'
import type {
  Achievement, Battleground, Character, CharacterData, BossKill, ColoredText, HunterPet, Item, Profession, Recipe, Reputation, StatGroup, TalentTree,
} from '../lib/types'

const text = (v: any): string | null => (typeof v === 'string' ? v : typeof v?.name === 'string' ? v.name : null)
const display = (v: any): string | null => v?.display_string ?? v?.display?.display_string ?? null
const num = (v: any): number | null => {
  const n = typeof v === 'number' ? v : (v?.effective ?? v?.value ?? v?.base)
  return typeof n === 'number' && Number.isFinite(n) ? n : null
}
const rgba = (c: any) => (c && typeof c.r === 'number' ? `rgb(${c.r} ${c.g} ${c.b})` : undefined)

const charPath = (slug: string, sub = '') => `/profile/wow/character/${encodeURIComponent(slug)}${sub}`

// ---------- Item icons ----------

const ICON_TTL = 30 * 24 * 3600_000
/** Caps Blizzard calls per character per data run; icons left over are fetched next run. */
const SUBREQUEST_BUDGET = 44

/**
 * Item media isn't always in the Forever namespace yet, so fall back to Classic Era, then retail.
 * Icons are saved for 30 days. On a cold cache, icons beyond the request budget are fetched next run.
 */
export async function resolveIcons(ids: number[], budget: { left: number }, writes: Writes) {
  const keys = ids.map((id) => `icon:${id}`)
  const saved = await getMany(keys)
  budget.left--
  const icons = new Map<number, string | null>()
  const missing: number[] = []
  for (const id of ids) {
    const e = saved.get(`icon:${id}`)
    if (isFresh(e, ICON_TTL)) icons.set(id, e!.data)
    else missing.push(id)
  }
  const namespaces = [namespace('static'), namespace('static', 'classic1x'), namespace('static', '')]
  for (const ns of namespaces) {
    const batch = missing.filter((id) => !icons.has(id)).slice(0, Math.max(0, budget.left))
    budget.left -= batch.length
    await Promise.all(
      batch.map(async (id) => {
        const media = await bnet(`/data/wow/media/item/${id}`, 'static', ns).catch(() => null)
        const url = media?.assets?.find((a: any) => a.key === 'icon')?.value
        if (url) {
          icons.set(id, url)
          writes.set(`icon:${id}`, url)
        }
      }),
    )
  }
  return icons
}

// ---------- Hunter pets ----------

const HUNTER = 3
type RawPet = { name: string; level: number | null; creatureId: number | null; creature: string | null; displayId: number | null; active: boolean; slot: number }
type PetCreature = { family: string | null; image: string | null }

function normalizePets(raw: any): RawPet[] | null {
  if (!raw || !Array.isArray(raw.hunter_pets)) return raw && typeof raw === 'object' ? [] : null
  return raw.hunter_pets
    .map((p: any): RawPet => ({
      name: text(p) ?? text(p.creature) ?? 'Pet',
      level: typeof p.level === 'number' ? p.level : null,
      creatureId: typeof p.creature?.id === 'number' ? p.creature.id : null,
      creature: text(p.creature),
      displayId: typeof p.creature_display?.id === 'number' ? p.creature_display.id : null,
      active: p.is_active === true || p.is_summoned === true,
      slot: typeof p.slot === 'number' ? p.slot : 99,
    }))
    .sort((a: RawPet, b: RawPet) => Number(b.active) - Number(a.active) || a.slot - b.slot)
}

/**
 * Adds each pet's family (Bear, Raptor) from /data/wow/creature and its render from the creature display's media.
 * Saved 30 days per creature and display; what the budget doesn't cover this run is fetched next run.
 */
async function resolvePets(pets: RawPet[], budget: { left: number }, writes: Writes): Promise<HunterPet[]> {
  const key = (p: RawPet) => `petcreature:${p.creatureId}:${p.displayId}`
  const saved = await getMany(pets.map(key))
  budget.left--
  const found = new Map<string, PetCreature>()
  for (const p of pets) {
    const e = saved.get(key(p))
    if (isFresh(e, ICON_TTL)) found.set(key(p), e!.data)
  }
  const missing = [...new Map(pets.filter((p) => p.creatureId != null && !found.has(key(p))).map((p) => [key(p), p])).values()]
  await Promise.all(
    missing.slice(0, Math.max(0, Math.floor(budget.left / 2))).map(async (p) => {
      budget.left -= p.displayId != null ? 2 : 1
      const [creature, media] = await Promise.all([
        bnet(`/data/wow/creature/${p.creatureId}`, 'static').catch(() => null),
        p.displayId != null ? bnet(`/data/wow/media/creature-display/${p.displayId}`, 'static').catch(() => null) : null,
      ])
      if (!creature && !media) return
      const data: PetCreature = {
        family: text(creature?.family),
        image: media?.assets?.find((a: any) => a.key === 'zoom')?.value ?? null,
      }
      found.set(key(p), data)
      writes.set(key(p), data)
    }),
  )
  return pets.map((p) => {
    const c = found.get(key(p))
    return { name: p.name, level: p.level, creature: p.creature, family: c?.family ?? null, image: c?.image ?? null, active: p.active }
  })
}

// ---------- Normalizers (defensive: the Forever API is undocumented and may change) ----------

function normalizeEquipment(raw: any, icons: Map<number, string | null>): Item[] {
  const items: any[] = raw?.equipped_items ?? []
  return items.map((it) => normalizeItem(it, icons.get(it.item?.id ?? it.id ?? 0) ?? null))
}

/**
 * One item for the game-style tooltip: an equipped item, or an item's preview_item from /data/wow/item/{id}
 * (no slot; "Non-equippable" is left out, like the game).
 */
export function normalizeItem(it: any, icon: string | null): Item {
  const slot = it.slot?.type ?? 'UNKNOWN'
  const id = it.item?.id ?? it.id ?? 0
  const set = it.set
  const inventory = it.inventory_type?.type === 'NON_EQUIP' ? null : text(it.inventory_type)
  return {
    slot,
    slotName: text(it.slot) ?? SLOT_NAMES[slot] ?? slot,
    id,
    name: text(it) ?? 'Okänt item',
    quality: it.quality?.type ?? 'COMMON',
    itemLevel: it.level?.value ?? null,
    icon,
    binding: text(it.binding),
    unique: typeof it.limit_category === 'string' ? it.limit_category : typeof it.unique_equipped === 'string' ? it.unique_equipped : null,
    inventoryType: inventory,
    // Rings, necks, trinkets, cloaks etc. come back as "Miscellaneous"/"Cloth" with is_subclass_hidden; the game hides it.
    subclass: it.is_subclass_hidden ? null : text(it.item_subclass),
    armor: display(it.armor),
    weapon: it.weapon
      ? { damage: display(it.weapon.damage), speed: display(it.weapon.attack_speed), dps: display(it.weapon.dps) }
      : null,
    stats: (it.stats ?? [])
      .map((s: any): ColoredText | null => {
        const t = display(s)
        return t ? { text: t, color: rgba(s.display?.color) } : null
      })
      .filter(Boolean) as ColoredText[],
    enchantments: (it.enchantments ?? []).map(display).filter(Boolean) as string[],
    spells: (it.spells ?? []).map((s: any) => s.description).filter(Boolean),
    set: set
      ? {
          name: text(set.item_set) ?? display(set) ?? 'Item set',
          items: (set.items ?? []).map((x: any) => ({ name: text(x.item) ?? '', equipped: !!x.is_equipped })),
          effects: (set.effects ?? []).map((e: any) => ({ text: display(e) ?? '', active: !!e.is_active })),
        }
      : null,
    requiredLevel: display(it.requirements?.level),
    ...(display(it.requirements?.skill) && { requiredSkill: display(it.requirements?.skill) }),
    durability: display(it.durability),
    description: typeof it.description === 'string' ? it.description : null,
    startsQuest: display(it.item_starts_quest),
  }
}

const pct = (v: number | null) => (v == null ? null : `${v.toFixed(2)}%`)
const plain = (v: number | null) => (v == null ? null : Math.round(v).toLocaleString('en-GB'))

function normalizeStats(raw: any): StatGroup[] | null {
  if (!raw) return null
  const group = (name: string, rows: [string, string | null][]): StatGroup => ({
    name,
    stats: rows.filter((r): r is [string, string] => r[1] != null).map(([label, value]) => ({ label, value })),
  })
  const mhMin = num(raw.main_hand_damage_min)
  const mhMax = num(raw.main_hand_damage_max)
  const groups = [
    group('Base', [
      ['Health', plain(num(raw.health))],
      [text(raw.power_type) ?? 'Power', plain(num(raw.power))],
      ['Strength', plain(num(raw.strength))],
      ['Agility', plain(num(raw.agility))],
      ['Stamina', plain(num(raw.stamina))],
      ['Intellect', plain(num(raw.intellect))],
      ['Spirit', plain(num(raw.spirit))],
      ['Armor', plain(num(raw.armor))],
    ]),
    group('Melee', [
      ['Attack power', plain(num(raw.attack_power))],
      ['Damage', mhMin != null && mhMax != null ? `${Math.round(mhMin)}–${Math.round(mhMax)}` : null],
      ['Speed', num(raw.main_hand_speed)?.toFixed(2) ?? null],
      ['DPS', num(raw.main_hand_dps)?.toFixed(1) ?? null],
      ['Crit chance', pct(num(raw.melee_crit))],
    ]),
    group('Ranged', [
      ['Attack power', plain(num(raw.ranged_attack_power))],
      ['Crit chance', pct(num(raw.ranged_crit))],
    ]),
    group('Spell', [
      ['Spell power', plain(num(raw.spell_power))],
      ['Crit chance', pct(num(raw.spell_crit))],
      ['Mana regen', plain(num(raw.mana_regen))],
    ]),
    group('Defense', [
      ['Defense', plain(num(raw.defense))],
      ['Dodge', pct(num(raw.dodge))],
      ['Parry', pct(num(raw.parry))],
      ['Block', pct(num(raw.block))],
    ]),
    group('Resistances', [
      ['Fire', plain(num(raw.fire_resistance))],
      ['Frost', plain(num(raw.frost_resistance))],
      ['Nature', plain(num(raw.nature_resistance))],
      ['Shadow', plain(num(raw.shadow_resistance))],
      ['Arcane', plain(num(raw.arcane_resistance))],
    ]),
  ].filter((g) => g.stats.length > 0)
  return groups.length ? groups : null
}

function normalizeTalents(raw: any): TalentTree[] | null {
  if (!raw) return null
  const groups: any[] = raw.specialization_groups ?? []
  const active = groups.find((g) => g.is_active) ?? groups[0]
  const specs: any[] = active?.specializations ?? raw.specializations ?? []
  const trees = specs
    .map((s): TalentTree => ({
      id: typeof s.specialization?.id === 'number' ? s.specialization.id : undefined,
      name: s.specialization_name ?? text(s.specialization) ?? 'Talents',
      points: s.spent_points ?? (s.talents ?? []).reduce((n: number, t: any) => n + (t.talent_rank ?? 0), 0),
      talents: (s.talents ?? []).map((t: any) => ({
        id: typeof t.talent?.id === 'number' ? t.talent.id : undefined,
        name: text(t.talent) ?? text(t.spell_tooltip?.spell) ?? 'Talent',
        rank: t.talent_rank ?? null,
        description: t.spell_tooltip?.description ?? null,
      })),
    }))
    .filter((t) => t.name)
  return trees.length ? trees : null
}

function normalizeProfessions(raw: any): Profession[] | null {
  if (!raw) return null
  const one = (p: any, secondary: boolean): Profession => {
    const tier = p.tiers?.[p.tiers.length - 1]
    const name = text(p.profession) ?? 'Profession'
    // Known recipes from every tier. Entries named like the profession itself ("Mining") are the skill, not a recipe.
    const seen = new Set<number>()
    const recipes: Recipe[] = []
    for (const t of Array.isArray(p.tiers) ? p.tiers : []) {
      for (const r of Array.isArray(t?.known_recipes) ? t.known_recipes : []) {
        const rn = text(r)
        if (typeof r?.id !== 'number' || !rn || rn === name || seen.has(r.id)) continue
        seen.add(r.id)
        recipes.push({ id: r.id, name: rn })
      }
    }
    return {
      name,
      skill: p.skill_points ?? tier?.skill_points ?? null,
      max: p.max_skill_points ?? tier?.max_skill_points ?? null,
      secondary,
      recipes,
    }
  }
  const list = [...(raw.primaries ?? []).map((p: any) => one(p, false)), ...(raw.secondaries ?? []).map((p: any) => one(p, true))]
  return list
}

function normalizeAchievements(raw: any) {
  if (!raw) return null
  const recent: Achievement[] = (raw.achievements ?? [])
    .filter((a: any) => a.completed_timestamp)
    .sort((a: any, b: any) => b.completed_timestamp - a.completed_timestamp)
    .slice(0, 10)
    .map((a: any) => ({ name: text(a.achievement) ?? 'Achievement', completedAt: a.completed_timestamp }))
  const completed = (raw.achievements ?? [])
    .filter((a: any) => typeof a.completed_timestamp === 'number' && typeof (a.id ?? a.achievement?.id) === 'number')
    .map((a: any) => ({ id: a.id ?? a.achievement.id, name: text(a.achievement) ?? 'Achievement', completedAt: a.completed_timestamp }))
  return { total: raw.total_quantity ?? null, points: raw.total_points ?? null, recent, completed }
}

/**
 * The game's statistics (Character > Statistics in game): every number by statistic id, e.g. 588 = Total Honorable Kills.
 * Categories nest; only numeric quantities are kept.
 */
function normalizeCounters(raw: any): Record<string, number> | null {
  if (!raw || !Array.isArray(raw.categories)) return null
  const out: Record<string, number> = {}
  const walk = (cat: any) => {
    for (const s of Array.isArray(cat?.statistics) ? cat.statistics : []) {
      if (typeof s?.id === 'number' && typeof s.quantity === 'number' && Number.isFinite(s.quantity)) out[s.id] = s.quantity
    }
    for (const c of Array.isArray(cat?.sub_categories) ? cat.sub_categories : []) walk(c)
  }
  for (const c of raw.categories) walk(c)
  return out
}

/**
 * Boss kills from the statistics' Dungeons & Raids > Boss Kills, named like "Archmage Arugal kills (Shadowfang Keep)".
 * last_updated_timestamp is the latest kill, so with a count of 1 it's the first kill's exact time.
 */
function normalizeBossKills(raw: any): BossKill[] | null {
  if (!raw || !Array.isArray(raw.categories)) return null
  const out: BossKill[] = []
  const walk = (cat: any, inBosses: boolean) => {
    const here = inBosses || /boss kills/i.test(text(cat) ?? '')
    if (here) {
      for (const s of Array.isArray(cat?.statistics) ? cat.statistics : []) {
        if (typeof s?.id !== 'number' || typeof s.quantity !== 'number' || s.quantity < 1 || typeof s.name !== 'string') continue
        const m = /^(.+?) kills?(?: \((.+)\))?$/i.exec(s.name.trim())
        out.push({
          id: s.id,
          boss: m ? m[1] : s.name,
          place: m?.[2] ?? null,
          count: s.quantity,
          last: typeof s.last_updated_timestamp === 'number' ? s.last_updated_timestamp : null,
        })
      }
    }
    for (const c of Array.isArray(cat?.sub_categories) ? cat.sub_categories : []) walk(c, here)
  }
  for (const c of raw.categories) walk(c, false)
  return out
}

function normalizePvp(raw: any) {
  if (!raw) return null
  const hk = raw.honorable_kills ?? raw.honorable_kills_count ?? null
  // Forever returns pvp_rank as a number (0 = no rank). Rank names per number aren't confirmed yet, so show "Rank N".
  const rankNum = typeof raw.pvp_rank === 'number' && raw.pvp_rank > 0 ? `Rank ${raw.pvp_rank}` : null
  const rank = text(raw.pvp_rank) ?? text(raw.honor_rank) ?? rankNum
  const count = (v: any) => (typeof v === 'number' && Number.isFinite(v) ? v : 0)
  const battlegrounds: Battleground[] = (Array.isArray(raw.pvp_map_statistics) ? raw.pvp_map_statistics : [])
    .map((m: any) => ({
      name: text(m.world_map) ?? 'Battleground',
      played: count(m.match_statistics?.played),
      won: count(m.match_statistics?.won),
      lost: count(m.match_statistics?.lost),
    }))
    .filter((b: Battleground) => b.played > 0)
    .sort((a: Battleground, b: Battleground) => b.played - a.played || a.name.localeCompare(b.name))
  return hk == null && !rank && !battlegrounds.length ? null : { honorableKills: hk, rank, battlegrounds }
}

const STANDINGS = ['Hated', 'Hostile', 'Unfriendly', 'Neutral', 'Friendly', 'Honored', 'Revered', 'Exalted']

function normalizeReputations(raw: any): Reputation[] | null {
  if (!raw || !Array.isArray(raw.reputations)) return null
  const n = (v: any) => (typeof v === 'number' && Number.isFinite(v) ? v : null)
  return raw.reputations
    .map((r: any): Reputation | null => {
      const name = text(r.faction)
      const tier = n(r.standing?.tier)
      if (!name || tier == null) return null
      return {
        id: n(r.faction?.id),
        name,
        standing: text(r.standing) ?? STANDINGS[tier] ?? `Tier ${tier}`,
        tier,
        value: n(r.standing?.value) ?? 0,
        max: n(r.standing?.max) ?? 0,
      }
    })
    .filter((r: Reputation | null): r is Reputation => r !== null)
}

function normalizeMedia(raw: any) {
  const asset = (...keys: string[]) => {
    for (const k of keys) {
      const v = raw?.assets?.find((a: any) => a.key === k)?.value
      if (v) return v as string
    }
    return null
  }
  return { avatar: asset('avatar'), inset: asset('inset'), main: asset('main-raw', 'main') }
}

// ---------- Public API ----------

type Details = Omit<ReturnType<typeof normalizeDetails>, 'equipment'> & {
  equipmentRaw: any
  counters?: Record<string, number> | null
  bossKills?: BossKill[] | null
  /** Missing on data saved before reputations were fetched. */
  reputations?: Reputation[] | null
  /** Hunters only; missing on data saved before pets were fetched. */
  pets?: RawPet[] | null
}

const SUBPATHS = ['/equipment', '/character-media', '/statistics', '/specializations', '/professions', '/achievements', '/pvp-summary', '/appearance', '/achievements/statistics', '/reputations']

async function fetchDetails(slug: string, hunter: boolean) {
  const paths = hunter ? [...SUBPATHS, '/hunter-pets'] : SUBPATHS
  const [equipment, media, statistics, specializations, professions, achievements, pvp, appearance, counters, reputations, pets] = await Promise.all(
    paths.map((sub) => bnet(charPath(slug, sub), 'profile').catch(() => null)),
  )
  return {
    equipmentRaw: equipment,
    ...normalizeDetails(media, statistics, specializations, professions, achievements, pvp, appearance),
    counters: normalizeCounters(counters),
    bossKills: normalizeBossKills(counters),
    reputations: normalizeReputations(reputations),
    ...(hunter && { pets: normalizePets(pets) }),
  }
}

function normalizeDetails(media: any, statistics: any, specializations: any, professions: any, achievements: any, pvp: any, appearance: any) {
  return {
    appearance: normalizeAppearance(appearance),
    media: normalizeMedia(media),
    stats: normalizeStats(statistics),
    talents: normalizeTalents(specializations),
    professions: normalizeProfessions(professions),
    achievements: normalizeAchievements(achievements),
    pvp: normalizePvp(pvp),
  }
}

/**
 * Builds a character page's data. Fetches from Blizzard what's older than the cache time,
 * or, with `offline`, only uses saved data (no API calls; returns no character if nothing is saved).
 */
export async function getCharacter(slugInput: string, opts: { force?: boolean; offline?: boolean } = {}): Promise<CharacterData> {
  const slug = slugInput.toLowerCase()
  if (serverConfig.demo) {
    return { character: demoCharacter(slug), fetchedAt: Date.now() - 8 * 60_000, stale: false, demo: true }
  }

  const keys = { summary: `summary:${slug}`, details: `character:${slug}`, history: historyKey(slug) }
  const budget = { left: opts.offline ? 0 : SUBREQUEST_BUDGET - 3 } // token, database setup, final write
  const saved = await getMany(Object.values(keys))
  budget.left--
  const writes = new Writes()
  let stale = false

  let summary = saved.get(keys.summary) as Entry<any> | undefined
  let details = saved.get(keys.details) as Entry<Details> | undefined
  if (opts.offline && (!summary || !details)) return { character: null, fetchedAt: Date.now(), stale: false, demo: false }

  if (!opts.offline && (opts.force || !isFresh(summary, serverConfig.characterTtl))) {
    try {
      budget.left--
      const fresh = await bnet(charPath(slug), 'profile')
      if (!fresh) return { character: null, fetchedAt: Date.now(), stale: false, demo: false }
      summary = { data: fresh, fetchedAt: Date.now() }
      writes.set(keys.summary, fresh)
    } catch (err) {
      if (!summary) throw err
      stale = true
    }
  }

  if (!opts.offline && (opts.force || !isFresh(details, serverConfig.characterTtl))) {
    try {
      const hunter = summary?.data?.character_class?.id === HUNTER
      budget.left -= SUBPATHS.length + (hunter ? 1 : 0)
      const fresh = await fetchDetails(slug, hunter)
      details = { data: fresh, fetchedAt: Date.now() }
      writes.set(keys.details, fresh)
    } catch (err) {
      if (!details) throw err
      stale = true
    }
  }

  const s = summary!.data
  const d = details!.data
  const itemIds: number[] = (d.equipmentRaw?.equipped_items ?? []).map((it: any) => it.item?.id).filter(Boolean)
  const icons = await resolveIcons(itemIds, budget, writes)
  // Saved before /appearance was fetched: no model until the next refresh.
  const model = await resolveModel(d.appearance, writes, opts.offline)
  const pets = d.pets ? await resolvePets(d.pets, budget, writes) : d.pets
  const history = s.level ? recordLevel(slug, s.level, saved.get(keys.history), writes, s.last_login_timestamp) : (saved.get(keys.history)?.data ?? [])
  await writes.flush().catch((e) => console.error('[character] saving to the database failed', e))

  const character: Character = {
    slug,
    name: s.name ?? slug,
    surname: s.surname ?? null,
    title: text(s.active_title)?.replace('%s', '').trim() || null,
    level: s.level ?? 0,
    className: text(s.character_class) ?? 'Okänd',
    classId: s.character_class?.id ?? 0,
    raceName: text(s.race) ?? 'Okänd',
    gender: text(s.gender),
    faction: text(s.faction),
    guild: text(s.guild),
    ruleset: text(s.ruleset),
    achievementPoints: s.achievement_points ?? null,
    itemLevel: s.equipped_item_level ?? s.average_item_level ?? null,
    lastLogin: s.last_login_timestamp ?? null,
    media: d.media,
    equipment: normalizeEquipment(d.equipmentRaw, icons),
    stats: d.stats,
    talents: d.talents,
    professions: d.professions,
    achievements: d.achievements,
    pvp: d.pvp,
    ...(d.reputations !== undefined && { reputations: d.reputations }),
    ...(d.bossKills !== undefined && { bossKills: d.bossKills }),
    ...(s.character_class?.id === HUNTER && d.pets !== undefined && { pets }),
    history,
    model,
    // Saved before statistics were fetched: none until the next refresh.
    counters: d.counters ?? null,
  }

  return { character, fetchedAt: Math.min(summary!.fetchedAt, details!.fetchedAt), stale, demo: false }
}
