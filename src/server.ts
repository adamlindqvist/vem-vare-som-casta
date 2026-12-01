/**
 * Server entry point: TanStack Start handles web requests, and a timer keeps roster levels
 * fresh in the background (every 15 minutes, first run shortly after start).
 */
import handler from '@tanstack/react-start/server-entry'
import { warmGuild } from './server/warm'

const WARM_INTERVAL = 15 * 60_000

// Dev reloads re-run this module, so make sure only one timer exists.
const g = globalThis as { __guildWarmTimer?: ReturnType<typeof setInterval> }
if (g.__guildWarmTimer) clearInterval(g.__guildWarmTimer)
const warm = () => warmGuild().catch((e) => console.error('[warm] failed', e))
g.__guildWarmTimer = setInterval(warm, WARM_INTERVAL)
setTimeout(warm, 10_000)

export default {
  fetch: handler.fetch,
}
