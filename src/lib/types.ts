export type Meta = {
  fetchedAt: number
  /** True when Blizzard couldn't be reached and older cached data is shown. */
  stale: boolean
  /** True when no API credentials are configured and demo data is shown. */
  demo: boolean
}

export type RosterMember = {
  slug: string
  name: string
  surname: string | null
  level: number
  classId: number
  className: string
  raceId: number
  raceName: string
  rank: number
}

export type GuildInfo = {
  name: string
  faction: string | null
  ruleset: string | null
  memberCount: number
  achievementPoints: number | null
  createdAt: number | null
}

export type RosterData = Meta & { guild: GuildInfo; members: RosterMember[] }

export type ColoredText = { text: string; color?: string }

export type Item = {
  slot: string
  slotName: string
  id: number
  name: string
  quality: string
  itemLevel: number | null
  icon: string | null
  binding: string | null
  /** "Unique-Equipped" or a limit category such as "Unique-Equipped: Arena Master (1)". */
  unique: string | null
  inventoryType: string | null
  subclass: string | null
  armor: string | null
  weapon: { damage: string | null; speed: string | null; dps: string | null } | null
  stats: ColoredText[]
  enchantments: string[]
  spells: string[]
  set: { name: string; items: { name: string; equipped: boolean }[]; effects: { text: string; active: boolean }[] } | null
  requiredLevel: string | null
  durability: string | null
  description: string | null
  /** "This Item Begins a Quest" */
  startsQuest: string | null
}

export type Battleground = { name: string; played: number; won: number; lost: number }

export type StatGroup = { name: string; stats: { label: string; value: string }[] }

export type TalentTree = { name: string; points: number; talents: { name: string; rank: number | null; description: string | null }[] }

export type Profession = { name: string; skill: number | null; max: number | null; secondary: boolean }

export type Achievement = { name: string; completedAt: number }

export type LevelPoint = { t: number; level: number }

export type Character = {
  slug: string
  name: string
  surname: string | null
  title: string | null
  level: number
  className: string
  classId: number
  raceName: string
  gender: string | null
  faction: string | null
  guild: string | null
  ruleset: string | null
  achievementPoints: number | null
  itemLevel: number | null
  lastLogin: number | null
  media: { avatar: string | null; inset: string | null; main: string | null }
  equipment: Item[]
  stats: StatGroup[] | null
  talents: TalentTree[] | null
  professions: Profession[] | null
  achievements: { total: number | null; points: number | null; recent: Achievement[] } | null
  pvp: { honorableKills: number | null; rank: string | null; battlegrounds: Battleground[] } | null
  history: LevelPoint[]
}

export type CharacterData = Meta & { character: Character | null }

export type RefreshResult = { ok: true } | { ok: false; retryInSeconds: number }
