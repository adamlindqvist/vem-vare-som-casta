/**
 * Guild settings you can change without touching the rest of the code.
 * Everything here is safe to ship to the browser (no secrets).
 */
export const guildConfig = {
  name: 'VEM VARE SOM CASTA',
  tagline: 'En Horde-guild på PvP-servrarna i WoW: Forever, EU.',
  region: 'EU',
  ruleset: 'PvP',
  faction: 'Horde' as 'Horde' | 'Alliance',

  /**
   * Rank names by rank number from the game (0 = Guild Master). The API only returns numbers,
   * so ranks without a name here show as "Rank 2", "Rank 3" and so on.
   */
  ranks: ['Guild Master'] as string[],

  /** Discord invite shown on the front page and in the footer. Leave empty to hide. */
  discordInvite: '',

  /** Where "Register a catch" (/fishing/register) commits catch files. The branch must be the one that deploys. */
  github: { repo: 'adamlindqvist/vem-vare-som-casta', branch: 'main' },
}

export function rankName(rank: number) {
  return guildConfig.ranks[rank] ?? `Rank ${rank + 1}`
}
