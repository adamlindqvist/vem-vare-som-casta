import { bnet } from './blizzard'
import { isFresh, type Entry, type Writes } from './db'
import { CLASSES, RACES } from '../lib/wow'

const MONTH = 30 * 24 * 3600_000
export const LOOKUPS_KEY = 'static:lookups'

export type Lookups = { classes: Record<number, string>; races: Record<number, string> }

/** Class and race names from Blizzard's game data, so new races (e.g. Skyborne) show their real names. */
export async function resolveLookups(cached: Entry<Lookups> | undefined, writes: Writes): Promise<Lookups> {
  if (isFresh(cached, MONTH)) return cached!.data
  try {
    const [classes, races] = await Promise.all([
      bnet('/data/wow/playable-class/index', 'static'),
      bnet('/data/wow/playable-race/index', 'static'),
    ])
    const toMap = (list: any[] | undefined) =>
      Object.fromEntries((list ?? []).map((x: any) => [x.id, typeof x.name === 'string' ? x.name : '']))
    const data = { classes: toMap(classes?.classes), races: toMap(races?.races) }
    writes.set(LOOKUPS_KEY, data)
    return data
  } catch {
    return cached?.data ?? { classes: {}, races: {} }
  }
}

export const className = (l: Lookups, id: number) => l.classes[id] || CLASSES[id]?.name || 'Unknown'
export const raceName = (l: Lookups, id: number) => l.races[id] || RACES[id] || 'Unknown'
