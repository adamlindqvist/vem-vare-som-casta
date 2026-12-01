import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'

/**
 * A small key-value store in one JSON file, default .data/store.json (DATA_FILE).
 * The deploy workflow keeps this file on the `data` branch between runs, because it holds the
 * level history that Blizzard doesn't. Delete the file locally to clear the cache.
 *
 * The API (getMany, getPrefix, Writes) reads many keys at once and writes once per batch,
 * so swapping in a remote database later stays cheap.
 */
export type Entry<T> = { data: T; fetchedAt: number }

const file = () => resolve(process.env.DATA_FILE || '.data/store.json')

let instance: Map<string, Entry<any>> | null = null
function store() {
  if (!instance) {
    const path = file()
    instance = new Map(existsSync(path) ? Object.entries(JSON.parse(readFileSync(path, 'utf8'))) : [])
  }
  return instance
}

function save() {
  const path = file()
  mkdirSync(dirname(path), { recursive: true })
  // Sorted keys keep the file stable; write then rename so a crash never leaves half a file.
  const sorted = Object.fromEntries([...store()].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)))
  writeFileSync(`${path}.tmp`, JSON.stringify(sorted))
  renameSync(`${path}.tmp`, path)
}

export async function getMany(keys: string[]): Promise<Map<string, Entry<any>>> {
  const s = store()
  const out = new Map<string, Entry<any>>()
  for (const k of keys) {
    const e = s.get(k)
    if (e) out.set(k, e)
  }
  return out
}

/** All keys starting with `prefix`, e.g. every member's level. */
export async function getPrefix(prefix: string): Promise<Map<string, Entry<any>>> {
  return new Map([...store()].filter(([k]) => k.startsWith(prefix)))
}

/** Collects writes and saves them in one go. */
export class Writes {
  private pending = new Map<string, Entry<unknown>>()
  set(key: string, data: unknown, fetchedAt = Date.now()) {
    this.pending.set(key, { data, fetchedAt })
  }
  async flush() {
    if (!this.pending.size) return
    const s = store()
    for (const [k, e] of this.pending) s.set(k, e)
    save()
    this.pending.clear()
  }
}

export const isFresh = (e: Entry<unknown> | undefined, ttl: number) => !!e && Date.now() - e.fetchedAt < ttl
