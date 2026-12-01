import { serverConfig } from './config'

export class BlizzardError extends Error {
  constructor(public status: number, message: string) {
    super(message)
  }
}

type NamespaceKind = 'profile' | 'static' | 'dynamic'

let token: { value: string; expiresAt: number } | null = null
let tokenPromise: Promise<string> | null = null

async function fetchToken(): Promise<string> {
  const { clientId, clientSecret } = serverConfig
  const res = await fetch(serverConfig.oauthUrl, {
    method: 'POST',
    headers: {
      Authorization: 'Basic ' + btoa(`${clientId}:${clientSecret}`),
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: 'grant_type=client_credentials',
  })
  if (!res.ok) throw new BlizzardError(res.status, `Battle.net login failed (${res.status}). Check BLIZZARD_CLIENT_ID and BLIZZARD_CLIENT_SECRET.`)
  const json = (await res.json()) as { access_token: string; expires_in: number }
  token = { value: json.access_token, expiresAt: Date.now() + (json.expires_in - 300) * 1000 }
  return token.value
}

async function getToken(forceNew = false) {
  if (!forceNew && token && token.expiresAt > Date.now()) return token.value
  tokenPromise ??= fetchToken().finally(() => (tokenPromise = null))
  return tokenPromise
}

// Cloudflare allows 6 simultaneous outgoing connections per request; Blizzard allows 100 requests/second.
const MAX_CONCURRENT = 6
let active = 0
const queue: (() => void)[] = []
async function gate<T>(fn: () => Promise<T>): Promise<T> {
  if (active >= MAX_CONCURRENT) await new Promise<void>((r) => queue.push(r))
  active++
  try {
    return await fn()
  } finally {
    active--
    queue.shift()?.()
  }
}

export function namespace(kind: NamespaceKind, gameVersion = serverConfig.gameVersion) {
  const v = gameVersion ? `-${gameVersion}` : ''
  return `${kind}${v}-${serverConfig.region}`
}

/**
 * GET a Blizzard API path. Returns null on 404 (unknown character, missing endpoint).
 * `namespaceOverride` lets callers fall back to other game versions (e.g. item icons).
 */
export async function bnet<T = any>(path: string, kind: NamespaceKind, namespaceOverride?: string): Promise<T | null> {
  const url = new URL(serverConfig.apiBase.replace('{region}', serverConfig.region) + path)
  url.searchParams.set('namespace', namespaceOverride ?? namespace(kind))
  url.searchParams.set('locale', serverConfig.locale)

  return gate(async () => {
    for (let attempt = 0; attempt < 2; attempt++) {
      const res = await fetch(url, { headers: { Authorization: `Bearer ${await getToken(attempt > 0)}` } })
      if (res.ok) return (await res.json()) as T
      if (res.status === 404 || res.status === 403) return null
      if (res.status === 401 && attempt === 0) continue
      if ((res.status === 429 || res.status >= 500) && attempt === 0) {
        // One quick retry only: every attempt counts towards Cloudflare's subrequest limit.
        await new Promise((r) => setTimeout(r, 400))
        continue
      }
      throw new BlizzardError(res.status, `Blizzard API ${res.status} for ${path}`)
    }
    throw new BlizzardError(503, `Blizzard API unavailable for ${path}`)
  })
}

/** Character and guild slugs: lowercase, spaces to hyphens. Characters on Forever are name-surname. */
export function slugify(s: string) {
  return s.trim().toLowerCase().replace(/\s+/g, '-')
}
