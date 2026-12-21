import { bnet } from './blizzard'
import { Writes, getMany, isFresh } from './db'
import { normalizeItem, resolveIcons } from './character'
import { professionFile } from '../lib/wow'
import type { CraftingData, Item, RecipeDetail, RecipeDetails } from '../lib/types'

/**
 * Recipe details for the tooltips on /crafting: reagents, what the recipe makes (with the item's tooltip)
 * and its icon, from /data/wow/recipe/{id}, /data/wow/media/recipe/{id} and /data/wow/item/{id}.
 * Checked against the real API on 2026-12-21: Forever answers in static-forever-eu, Classic Era doesn't.
 *
 * Only recipes someone in the guild knows are fetched. They're saved for 30 days as `recipe:{id}`
 * (icons as `icon:{itemId}`, shared with the character pages), so after the first run only newly
 * learned recipes cost calls: about three each. RECIPE_CALL_BUDGET caps one run; recipes left over
 * are fetched next run and show "no details yet" until then.
 */
const TTL = 30 * 24 * 3600_000
const RECIPE_CALL_BUDGET = 600
const key = (id: number) => `recipe:${id}`

/** What's saved per recipe; icons are looked up when the files are written. `missing`: Blizzard has no such recipe. */
type SavedRecipe =
  | { missing: true }
  | {
      missing?: false
      icon: string | null
      description: string | null
      crafted: Omit<Item, 'icon'> | null
      quantity: string | null
      reagents: { id: number; name: string; quantity: number }[]
    }

const iconOf = (media: any): string | null => media?.assets?.find((a: any) => a.key === 'icon')?.value ?? null
const int = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : null)

function quantityOf(raw: any): string | null {
  const one = int(raw?.value)
  if (one != null) return String(one)
  const min = int(raw?.minimum), max = int(raw?.maximum)
  if (min != null && max != null) return min === max ? String(min) : `${min}–${max}`
  return min != null ? String(min) : null
}

async function fetchRecipe(id: number): Promise<{ saved: SavedRecipe; calls: number }> {
  const [recipe, media] = await Promise.all([
    bnet(`/data/wow/recipe/${id}`, 'static'),
    bnet(`/data/wow/media/recipe/${id}`, 'static').catch(() => null),
  ])
  if (!recipe) return { saved: { missing: true }, calls: 2 }
  const craftedId = int(recipe.crafted_item?.id) ?? int(recipe.alliance_crafted_item?.id) ?? int(recipe.horde_crafted_item?.id)
  const item = craftedId != null ? await bnet(`/data/wow/item/${craftedId}`, 'static').catch(() => null) : null
  let crafted: Omit<Item, 'icon'> | null = null
  if (item?.preview_item) {
    const { icon: _, ...rest } = normalizeItem({ ...item.preview_item, item: { id: craftedId } }, null)
    crafted = rest
  }
  const reagents = (Array.isArray(recipe.reagents) ? recipe.reagents : [])
    .map((r: any) => ({ id: int(r?.reagent?.id), name: typeof r?.reagent?.name === 'string' ? r.reagent.name : null, quantity: int(r?.quantity) ?? 1 }))
    .filter((r: any): r is { id: number; name: string; quantity: number } => r.id != null && !!r.name)
  return {
    saved: {
      icon: iconOf(media),
      description: typeof recipe.description === 'string' && recipe.description.trim() ? recipe.description.trim() : null,
      crafted,
      quantity: quantityOf(recipe.crafted_quantity),
      reagents,
    },
    calls: craftedId != null ? 3 : 2,
  }
}

/**
 * Fetches what's missing or older than 30 days, within the budget, and returns the details per profession
 * for every recipe in `crafting` that has saved details. Also sets `icon` on crafting's recipes.
 */
export async function resolveRecipes(crafting: CraftingData): Promise<Map<string, RecipeDetails>> {
  const ids = [...new Set(crafting.recipes.map((r) => r.id))]
  const saved = await getMany(ids.map(key))
  const writes = new Writes()
  const details = new Map<number, SavedRecipe>()
  const due: number[] = []
  for (const id of ids) {
    const e = saved.get(key(id))
    if (e) details.set(id, e.data)
    if (!isFresh(e, TTL)) due.push(id)
  }

  let left = RECIPE_CALL_BUDGET
  let fetched = 0
  // Ten at a time; bnet() limits the total number of parallel API calls.
  for (let i = 0; i < due.length && left > 3; i += 10) {
    const batch = due.slice(i, i + Math.min(10, Math.floor(left / 3)))
    await Promise.all(
      batch.map(async (id) => {
        try {
          const { saved, calls } = await fetchRecipe(id)
          left -= calls
          details.set(id, saved)
          writes.set(key(id), saved)
          fetched++
        } catch (e) {
          left -= 3
          console.warn(`[recipes] ${id}: ${(e as Error).message}`)
        }
      }),
    )
  }

  // Icons for crafted items and reagents; reagents repeat a lot (Linen Cloth), so this is mostly cached.
  const itemIds = new Set<number>()
  for (const d of details.values()) {
    if (d.missing) continue
    if (d.crafted) itemIds.add(d.crafted.id)
    for (const r of d.reagents) itemIds.add(r.id)
  }
  const budget = { left: Math.max(left, 0) }
  const icons = await resolveIcons([...itemIds], budget, writes)
  await writes.flush().catch((e) => console.error('[recipes] saving to the database failed', e))

  const out = new Map<string, RecipeDetails>()
  for (const r of crafting.recipes) {
    const d = details.get(r.id)
    if (!d || d.missing) continue
    const icon = d.icon ?? (d.crafted ? (icons.get(d.crafted.id) ?? null) : null)
    r.icon = icon
    const detail: RecipeDetail = {
      icon,
      description: d.description,
      crafted: d.crafted ? { ...d.crafted, icon: icons.get(d.crafted.id) ?? null } : null,
      quantity: d.quantity,
      reagents: d.reagents.map((x) => ({ ...x, icon: icons.get(x.id) ?? null })),
    }
    const file = professionFile(r.profession)
    const map = out.get(file) ?? {}
    map[r.id] = detail
    out.set(file, map)
  }
  const missing = due.length - fetched
  console.log(`[recipes] ${ids.length} recipes, ${fetched} fetched this run${missing > 0 ? `, ${missing} left for next run` : ''}`)
  return out
}

/** Demo mode: made-up details so the tooltips can be tried without an API key. */
export function demoRecipes(crafting: CraftingData): Map<string, RecipeDetails> {
  const out = new Map<string, RecipeDetails>()
  for (const r of crafting.recipes) {
    const file = professionFile(r.profession)
    const map = out.get(file) ?? {}
    map[r.id] = {
      icon: null,
      description: null,
      crafted: {
        slot: 'UNKNOWN', slotName: '', id: r.id, name: r.name, quality: 'COMMON', itemLevel: null, icon: null,
        binding: null, unique: null, inventoryType: null, subclass: null, armor: null, weapon: null, stats: [],
        enchantments: [], spells: ['Demo: receptdata visas här när API-nyckeln är inställd.'], set: null,
        requiredLevel: null, requiredSkill: `Requires ${r.profession} (1)`, durability: null, description: null, startsQuest: null,
      },
      quantity: '1',
      reagents: [
        { id: 2589, name: 'Linen Cloth', quantity: 2, icon: null },
        { id: 2320, name: 'Coarse Thread', quantity: 1, icon: null },
      ],
    }
    out.set(file, map)
  }
  return out
}
