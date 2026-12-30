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
  /** Full-body character render (transparent PNG); only set for members with saved character data. */
  render?: string | null
}

export type GuildInfo = {
  name: string
  faction: string | null
  ruleset: string | null
  memberCount: number
  achievementPoints: number | null
  createdAt: number | null
}

/** A friend outside the guild (guildConfig.honorary); from the character's own data, since the guild roster doesn't have them. */
export type HonoraryMember = Omit<RosterMember, 'raceId' | 'rank' | 'render'>

export type RosterData = Meta & { guild: GuildInfo; members: RosterMember[]; honorary: HonoraryMember[] }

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
  /** "Requires First Aid (1)"; only on recipes' crafted items. */
  requiredSkill?: string | null
  durability: string | null
  description: string | null
  /** "This Item Begins a Quest" */
  startsQuest: string | null
}

export type Battleground = { name: string; played: number; won: number; lost: number }

export type StatGroup = { name: string; stats: { label: string; value: string }[] }

/** Talents a character has spent points in. `id` (spec) and talent `id` are missing on data saved before trees were drawn. */
export type TalentTree = {
  id?: number
  name: string
  points: number
  talents: { id?: number; name: string; rank: number | null; description: string | null }[]
}

/** One talent in a tree layout. `row` and `col` start at 1; `requires` holds node ids drawn as arrows into this one. */
export type TalentNode = {
  id: number
  talentId: number | null
  name: string
  icon: string | null
  row: number
  col: number
  maxRank: number
  /** Description per rank, index 0 = rank 1. */
  ranks: string[]
  requires: number[]
}
export type TalentLayout = { specId: number; name: string; icon: string | null; nodes: TalentNode[] }
/** public/data/talents/<classId>.json */
export type ClassTalents = { classId: number; trees: TalentLayout[] }

export type Recipe = { id: number; name: string }
/** `recipes`: known recipes (/professions known_recipes). Kept in the store for /crafting; left out of character pages. */
export type Profession = { name: string; skill: number | null; max: number | null; secondary: boolean; recipes?: Recipe[] }

/** `id` and `icon` are added when the pages' files are written (src/server/achievements.ts). */
export type Achievement = { name: string; completedAt: number; id?: number; icon?: string | null }

/** An achievement's tooltip: what it takes, its reward, and the members who have it, earliest first. */
export type AchievementDetail = {
  icon: string | null
  description: string | null
  reward: string | null
  /** What has to be done, when it's several things: dungeons or areas. */
  criteria: string[]
  who: { slug: string; name: string; surname: string | null; classId: number; t: number }[]
}

/** public/data/achievements.json, by achievement id. */
export type AchievementDetails = Record<string, AchievementDetail>

export type LevelPoint = { t: number; level: number }

/** A boss from the game's statistics (Dungeons & Raids > Boss Kills). `last`: when the count last changed (Blizzard's last_updated_timestamp). */
export type BossKill = { id: number; boss: string; place: string | null; count: number; last: number | null }

/** One faction from /reputations. `tier` is 0 (Hated) to 7 (Exalted); `value` of `max` is progress within the tier. */
export type Reputation = { id: number | null; name: string; standing: string; tier: number; value: number; max: number }

/** A hunter's tamed pet (/hunter-pets). `family` and `image` come from the creature and its render, saved 30 days. */
export type HunterPet = {
  name: string
  level: number | null
  creature: string | null
  family: string | null
  image: string | null
  active: boolean
}

/**
 * What Wowhead's 3D model viewer needs to draw a character. `modelId` is the race/gender model
 * (ChrModelId), `items` are [inventory type, display id] pairs, as the viewer takes them.
 */
export type CharacterModel = {
  modelId: number
  customizations: { optionId: number; choiceId: number }[]
  items: [number, number][]
}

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
  /** Not in the guild, but listed in guildConfig.honorary. */
  honorary?: boolean
  ruleset: string | null
  achievementPoints: number | null
  itemLevel: number | null
  lastLogin: number | null
  media: { avatar: string | null; inset: string | null; main: string | null }
  equipment: Item[]
  stats: StatGroup[] | null
  talents: TalentTree[] | null
  professions: Profession[] | null
  achievements: {
    total: number | null
    points: number | null
    recent: Achievement[]
    /** Every completed achievement, for guild firsts. Missing on data saved before it was kept. */
    completed?: (Achievement & { id: number })[]
  } | null
  pvp: { honorableKills: number | null; rank: string | null; battlegrounds: Battleground[] } | null
  history: LevelPoint[]
  /** Missing on data saved before reputations were fetched; null when Blizzard returned nothing. */
  reputations?: Reputation[] | null
  /** Bosses killed, from the statistics. Missing on data saved before they were kept. */
  bossKills?: BossKill[] | null
  /** Hunters only. Undefined for other classes and on data saved before pets were fetched; null when Blizzard returned nothing. */
  pets?: HunterPet[] | null
  /** Set only when the viewer's files have been saved to public/modelviewer (src/server/modelviewer.ts). */
  model?: CharacterModel | null
  /** The game's statistics by id (/achievements/statistics), e.g. "588" = Total Honorable Kills. Missing on data saved before they were fetched. */
  counters?: Record<string, number> | null
}

export type CharacterData = Meta & { character: Character | null }


/**
 * One line in the front page's "Senaste i guilden" feed (public/data/events.json).
 * `link` is false when the member has no character page (left the guild, or not fetched yet).
 */
export type GuildEvent = {
  kind: 'level' | 'achievement' | 'reputation' | 'boss' | 'joined' | 'left' | 'item' | 'recipes' | 'pvprank' | 'hk' | 'pet' | 'weekly' | 'death' | 'worldkill' | 'milestone' | 'mount' | 'lead'
  t: number
  slug: string
  name: string
  surname: string | null
  classId: number
  link: boolean
  /** From an honorary member (guildConfig.honorary): marked in the feed and never on a line with guild members. */
  honorary?: boolean
  level?: number
  achievement?: string
  /** For the achievement's tooltip; missing when its id isn't known. */
  achievementId?: number
  achievementIcon?: string | null
  /** Faction name and the standing reached ("Revered", "Exalted"), for reputation. */
  faction?: string
  standing?: string
  /** Boss name and dungeon, for boss. */
  boss?: string
  place?: string | null
  /** New gear (rare or better), with what its tooltip needs. */
  item?: Item
  /** New recipes in a profession. */
  profession?: string
  recipes?: string[]
  /** The same recipes with id and icon, added when events.json is written (from crafting.json); null where no match. */
  recipeRefs?: ({ id: number; icon: string | null } | null)[]
  /** PvP rank reached, e.g. "Rank 3". */
  rank?: string
  /** Honorable kill milestone passed. */
  kills?: number
  /** Hunter pet tamed, and its family (or creature). */
  pet?: string
  family?: string | null
  /** How someone died since the last run (a key of DEATH_STATS in src/server/changes.ts, or "gank"), and how many times; for worldkill, Alliance killed. */
  death?: string
  count?: number
  /** For worldkill and gank: who they fought, when it isn't Alliance (honorary members can be Alliance themselves). */
  foe?: 'Horde'
  /** For worldkill: times killed by the other faction out in the world in the same run. */
  died?: number
  /** Which statistic passed `count`, for milestone (a key of MILESTONES in src/server/changes.ts). For mount, `count` is how many they own. */
  stat?: string
  /** The all-time leaderboard taken over, and from whom, for lead. */
  board?: string
  over?: Pick<GuildEvent, 'slug' | 'name' | 'surname' | 'classId'> & { link?: boolean }
  /** Whole weeks since the member's previous level-up, for level, when it's been a long time. */
  idleWeeks?: number
  /** Weekly leaderboards won: the ISO week number and the boards' names. */
  week?: number
  boards?: string[]
  /** Set when this made the member first in the guild (src/server/firsts.ts): the first's label, e.g. "Level 40". */
  first?: string
}
export type EventsData = { events: GuildEvent[] }

/** public/data/crafting.json (src/server/crafting.ts): who has each profession and who knows each recipe. */
export type CraftingMember = { slug: string; name: string; surname: string | null; classId: number }
export type CraftingData = {
  professions: { name: string; secondary: boolean; members: (CraftingMember & { skill: number | null; max: number | null; recipes: number })[] }[]
  /** `icon` once the recipe's details have been fetched (src/server/recipes.ts). */
  recipes: { id: number; name: string; profession: string; who: string[]; icon?: string | null }[]
  members: Record<string, CraftingMember>
  fetchedAt: number
}

/**
 * A recipe's details for its tooltip on /crafting (src/server/recipes.ts), from /data/wow/recipe/{id}.
 * Enchants and other recipes that make no item have `description` and no `crafted`.
 */
export type RecipeDetail = {
  icon: string | null
  description: string | null
  crafted: Item | null
  /** How many one craft makes, e.g. "1" or "2–4". */
  quantity: string | null
  reagents: { id: number; name: string; quantity: number; icon: string | null }[]
}

/** One file per profession, public/data/recipes/<profession>.json, by recipe id. */
export type RecipeDetails = Record<string, RecipeDetail>

/** What a guild first is for: a level, an achievement or exalted with a faction. */
export type FirstGroup = 'level' | 'profession' | 'explore' | 'exalted' | 'boss' | 'achievement'

/**
 * The first member to do something (src/server/firsts.ts). `dayOnly`: the time is known to the day only
 * (levels and exalted are seen by the hourly data run; achievements have Blizzard's exact time).
 */
export type GuildFirst = {
  key: string
  /** For achievements, once the data run has fetched their details. */
  icon?: string | null
  group: FirstGroup
  label: string
  t: number
  dayOnly: boolean
  slug: string
  name: string
  surname: string | null
  classId: number
  link: boolean
  /** Known only as "by `t` at the latest": past the milestone when first seen, or a boss already killed more than once. */
  before?: boolean
  /** Bosses: the dungeon or raid. */
  place?: string | null
}
/** public/data/firsts.json. `waiting`: level milestones nobody has reached yet. `since`: when the site began following the guild. */
export type FirstsData = { firsts: GuildFirst[]; waiting: { key: string; label: string }[]; since: number | null; fetchedAt: number }

/** One leaderboard row. */
export type LeaderRow = { slug: string; name: string; surname: string | null; classId: number; value: number }
/** One statistic's leaderboard, all-time and for the current ISO week. */
export type Leaderboard = { id: number; label: string; group: string; about?: string; allTime: LeaderRow[]; week: LeaderRow[] }
/** public/data/leaderboards.json. `week` is the ISO week the weekly numbers count from (Monday 00:00, Swedish time). */
export type LeaderboardsData = { week: { key: string; start: string; end: string }; boards: Leaderboard[]; members: number; fetchedAt: number }
