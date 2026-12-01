import { Writes, getMany, isFresh } from './db'
import type { CharacterModel } from '../lib/types'

/**
 * Turns Blizzard's /appearance response into what Wowhead's 3D model viewer takes (CharacterModel).
 *
 * Blizzard gives race, gender, customization choices and item ids. The viewer wants display ids
 * and inventory types, which only Wowhead has (www.wowhead.com/forever/item=ID&xml), so those are
 * looked up there and saved for 30 days under `wowhead:{itemId}`.
 */

export type Appearance = {
  raceId: number
  female: boolean
  customizations: { optionId: number; choiceId: number }[]
  items: { slot: string; id: number }[]
}

export function normalizeAppearance(raw: any): Appearance | null {
  const raceId = raw?.playable_race?.id
  const gender = raw?.gender?.type
  if (typeof raceId !== 'number' || (gender !== 'MALE' && gender !== 'FEMALE')) return null
  return {
    raceId,
    female: gender === 'FEMALE',
    customizations: (Array.isArray(raw.customizations) ? raw.customizations : [])
      .map((c: any) => ({ optionId: c?.option?.id, choiceId: c?.choice?.id }))
      .filter((c: any) => typeof c.optionId === 'number' && typeof c.choiceId === 'number'),
    items: (Array.isArray(raw.items) ? raw.items : [])
      .map((it: any) => ({ slot: it?.slot?.type, id: it?.id }))
      .filter((it: any) => typeof it.slot === 'string' && typeof it.id === 'number'),
  }
}

/** Slots the viewer draws. Jewelry has no model; ranged weapons are left out, as the game shows the melee weapon. */
const VISIBLE_SLOTS = new Set(['HEAD', 'SHOULDER', 'BACK', 'CHEST', 'SHIRT', 'TABARD', 'WRIST', 'HANDS', 'WAIST', 'LEGS', 'FEET', 'MAIN_HAND', 'OFF_HAND'])

/** ChrModelId for the eight original races: male 2n-1, female 2n (Wowhead's meta/character/{id}.json). */
const modelId = (raceId: number, female: boolean) => (raceId >= 1 && raceId <= 8 ? raceId * 2 - (female ? 0 : 1) : null)

type Display = { displayId: number; inventoryType: number } | null
const DISPLAY_TTL = 30 * 24 * 3600_000
/** An item Wowhead doesn't know yet is asked about again after a day. */
const MISSING_TTL = 24 * 3600_000
const displayKey = (id: number) => `wowhead:${id}`

async function fetchDisplay(itemId: number): Promise<Display> {
  const res = await fetch(`https://www.wowhead.com/forever/item=${itemId}&xml`, { signal: AbortSignal.timeout(15_000) })
  if (!res.ok) throw new Error(`Wowhead ${res.status} for item ${itemId}`)
  const xml = await res.text()
  const displayId = Number(xml.match(/displayId="(\d+)"/)?.[1])
  const inventoryType = Number(xml.match(/<inventorySlot id="(\d+)"/)?.[1])
  return displayId > 0 && inventoryType > 0 ? { displayId, inventoryType } : null
}

/**
 * Builds the viewer's input. With `offline`, uses saved Wowhead lookups only.
 * Items Wowhead couldn't be asked about are left off the model (the next run tries again).
 */
export async function resolveModel(appearance: Appearance | null | undefined, writes: Writes, offline = false): Promise<CharacterModel | null> {
  if (!appearance) return null
  const id = modelId(appearance.raceId, appearance.female)
  if (id == null) return null
  const items = appearance.items.filter((it) => VISIBLE_SLOTS.has(it.slot))
  const saved = await getMany(items.map((it) => displayKey(it.id)))
  const displays = new Map<number, Display>()
  await Promise.all(
    items.map(async ({ id: itemId }) => {
      const e = saved.get(displayKey(itemId))
      if (e && isFresh(e, e.data ? DISPLAY_TTL : MISSING_TTL)) return displays.set(itemId, e.data)
      if (offline) return e && displays.set(itemId, e.data)
      try {
        const d = await fetchDisplay(itemId)
        displays.set(itemId, d)
        writes.set(displayKey(itemId), d)
      } catch (err) {
        if (e) displays.set(itemId, e.data)
        console.warn(`[model] ${(err as Error).message}`)
      }
    }),
  )
  return {
    modelId: id,
    customizations: appearance.customizations,
    items: items.flatMap((it) => {
      const d = displays.get(it.id)
      return d ? [[d.inventoryType, d.displayId] as [number, number]] : []
    }),
  }
}
