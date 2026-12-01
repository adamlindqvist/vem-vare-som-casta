type Vars = Record<string, string | undefined>
const vars = () => process.env as Vars

const minutes = (v: string | undefined, fallback: number) => (Number(v) > 0 ? Number(v) : fallback) * 60_000

/** Settings come from environment variables, or .env locally (see .env.example). Defaults below. */
export const serverConfig = {
  get clientId() { return vars().BLIZZARD_CLIENT_ID ?? '' },
  get clientSecret() { return vars().BLIZZARD_CLIENT_SECRET ?? '' },
  get region() { return (vars().BLIZZARD_REGION ?? 'eu').toLowerCase() },
  get locale() { return vars().BLIZZARD_LOCALE ?? 'en_GB' },
  /** Blizzard's namespace suffix for WoW: Forever, e.g. profile-forever-eu. Undocumented, so it's configurable. */
  get gameVersion() { return vars().BLIZZARD_GAME_VERSION ?? 'forever' },
  get guildSlug() { return vars().GUILD_SLUG ?? 'vem-vare-som-casta' },

  get rosterTtl() { return minutes(vars().ROSTER_CACHE_MINUTES, 60) },
  get characterTtl() { return minutes(vars().CHARACTER_CACHE_MINUTES, 180) },
  /** How old data must be before the Refresh button may fetch it again. Protects the API quota. */
  get refreshCooldown() { return minutes(vars().REFRESH_COOLDOWN_MINUTES, 5) },

  /** Only for testing against a local fake API (scripts/mock-blizzard.mjs). */
  get apiBase() { return vars().BLIZZARD_API_BASE ?? 'https://{region}.api.blizzard.com' },
  get oauthUrl() { return vars().BLIZZARD_OAUTH_URL ?? 'https://oauth.battle.net/token' },

  get demo() {
    return !this.clientId || !this.clientSecret || vars().DEMO_MODE === 'true'
  },
}
