import { mkdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { DatabaseSync } from 'node:sqlite'

/**
 * A small key-value store in a local SQLite file (Node's built-in node:sqlite).
 * The file lives at DATA_FILE, default .data/guild.db. Delete it to clear the cache.
 *
 * The API (getMany, getPrefix, Writes) reads many keys at once and writes once per request,
 * so swapping in a remote database later stays cheap.
 */
export type Entry<T> = { data: T; fetchedAt: number }

let instance: DatabaseSync | null = null
function db() {
  if (!instance) {
    const file = resolve(process.env.DATA_FILE || '.data/guild.db')
    mkdirSync(dirname(file), { recursive: true })
    instance = new DatabaseSync(file)
    instance.exec('PRAGMA journal_mode = WAL')
    instance.exec('CREATE TABLE IF NOT EXISTS store (key TEXT PRIMARY KEY, value TEXT NOT NULL, updated_at INTEGER NOT NULL)')
  }
  return instance
}

type Row = { key: string; value: string; updated_at: number }
const toEntry = (r: Row) => ({ data: JSON.parse(r.value), fetchedAt: r.updated_at })

export async function getMany(keys: string[]): Promise<Map<string, Entry<any>>> {
  const out = new Map<string, Entry<any>>()
  const unique = [...new Set(keys)]
  for (let i = 0; i < unique.length; i += 90) {
    const chunk = unique.slice(i, i + 90)
    const rows = db()
      .prepare(`SELECT key, value, updated_at FROM store WHERE key IN (${chunk.map(() => '?').join(',')})`)
      .all(...chunk) as Row[]
    for (const r of rows) out.set(r.key, toEntry(r))
  }
  return out
}

/** All keys starting with `prefix`, e.g. every member's level. */
export async function getPrefix(prefix: string): Promise<Map<string, Entry<any>>> {
  const rows = db()
    .prepare('SELECT key, value, updated_at FROM store WHERE key >= ? AND key < ?')
    .all(prefix, prefix + '￿') as Row[]
  return new Map(rows.map((r) => [r.key, toEntry(r)]))
}

/** Collects writes during a request and saves them in one transaction. */
export class Writes {
  private pending = new Map<string, Entry<unknown>>()
  set(key: string, data: unknown, fetchedAt = Date.now()) {
    this.pending.set(key, { data, fetchedAt })
  }
  async flush() {
    if (!this.pending.size) return
    const d = db()
    const stmt = d.prepare(
      'INSERT INTO store (key, value, updated_at) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at',
    )
    d.exec('BEGIN')
    try {
      for (const [k, e] of this.pending) stmt.run(k, JSON.stringify(e.data), e.fetchedAt)
      d.exec('COMMIT')
    } catch (e) {
      d.exec('ROLLBACK')
      throw e
    }
    this.pending.clear()
  }
}

export const isFresh = (e: Entry<unknown> | undefined, ttl: number) => !!e && Date.now() - e.fetchedAt < ttl
