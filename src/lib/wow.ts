export const CLASSES: Record<number, { name: string; color: string; icon: string }> = {
  1: { name: 'Warrior', color: '#C69B6D', icon: 'classicon_warrior' },
  2: { name: 'Paladin', color: '#F48CBA', icon: 'classicon_paladin' },
  3: { name: 'Hunter', color: '#AAD372', icon: 'classicon_hunter' },
  4: { name: 'Rogue', color: '#FFF468', icon: 'classicon_rogue' },
  5: { name: 'Priest', color: '#FFFFFF', icon: 'classicon_priest' },
  7: { name: 'Shaman', color: '#0070DD', icon: 'classicon_shaman' },
  8: { name: 'Mage', color: '#3FC7EB', icon: 'classicon_mage' },
  9: { name: 'Warlock', color: '#8788EE', icon: 'classicon_warlock' },
  11: { name: 'Druid', color: '#FF7C0A', icon: 'classicon_druid' },
}

export const RACES: Record<number, string> = {
  1: 'Human', 2: 'Orc', 3: 'Dwarf', 4: 'Night Elf', 5: 'Undead', 6: 'Tauren', 7: 'Gnome', 8: 'Troll',
}

/** Races with a backdrop on Blizzard's own armory. Gnomes share the dwarves' picture there, and trolls the orcs'. */
const RACE_SCENES = ['human', 'orc', 'dwarf', 'night_elf', 'undead', 'tauren', 'gnome', 'troll', 'skyborne']

/** The backdrop behind a character on Blizzard's armory, or null for a race without one. Skyborne have several names ("Windshaper Skyborne"). */
export function raceScene(raceName: string) {
  const key = raceName.toLowerCase().replace(/^.* (?=skyborne$)/, '').replace(/ /g, '_')
  return RACE_SCENES.includes(key) ? `https://render.worldofwarcraft.com/profile-backgrounds/v2/armory_bg_race_${key}.jpg` : null
}

export function classColor(classId: number) {
  return CLASSES[classId]?.color ?? '#d8cdb4'
}

export function classIcon(classId: number) {
  const key = CLASSES[classId]?.icon
  return key ? iconUrl(key) : null
}

export function iconUrl(key: string) {
  return `https://render.worldofwarcraft.com/eu/icons/56/${key}.jpg`
}

export const QUALITY_COLORS: Record<string, string> = {
  POOR: '#9d9d9d',
  COMMON: '#ffffff',
  UNCOMMON: '#1eff00',
  RARE: '#0070dd',
  EPIC: '#a335ee',
  LEGENDARY: '#ff8000',
  ARTIFACT: '#e6cc80',
  HEIRLOOM: '#00ccff',
}

export function qualityColor(q: string) {
  return QUALITY_COLORS[q] ?? QUALITY_COLORS.COMMON
}

/** Paper-doll layout, the same order as the in-game character sheet. */
export const LEFT_SLOTS = ['HEAD', 'NECK', 'SHOULDER', 'BACK', 'CHEST', 'SHIRT', 'TABARD', 'WRIST']
export const RIGHT_SLOTS = ['HANDS', 'WAIST', 'LEGS', 'FEET', 'FINGER_1', 'FINGER_2', 'TRINKET_1', 'TRINKET_2']
export const BOTTOM_SLOTS = ['MAIN_HAND', 'OFF_HAND', 'RANGED']

export const SLOT_NAMES: Record<string, string> = {
  HEAD: 'Head', NECK: 'Neck', SHOULDER: 'Shoulders', BACK: 'Back', CHEST: 'Chest', SHIRT: 'Shirt',
  TABARD: 'Tabard', WRIST: 'Wrists', HANDS: 'Hands', WAIST: 'Waist', LEGS: 'Legs', FEET: 'Feet',
  FINGER_1: 'Ring', FINGER_2: 'Ring', TRINKET_1: 'Trinket', TRINKET_2: 'Trinket',
  MAIN_HAND: 'Main hand', OFF_HAND: 'Off hand', RANGED: 'Ranged',
}

/** Empty-slot artwork from the game's own UI icons. */
export const EMPTY_SLOT_ICON: Record<string, string> = {
  HEAD: 'inv_helmet_01', NECK: 'inv_jewelry_necklace_01', SHOULDER: 'inv_shoulder_01', BACK: 'inv_misc_cape_01',
  CHEST: 'inv_chest_cloth_01', SHIRT: 'inv_shirt_01', TABARD: 'inv_shirt_guildtabard_01', WRIST: 'inv_bracer_01',
  HANDS: 'inv_gauntlets_01', WAIST: 'inv_belt_01', LEGS: 'inv_pants_01', FEET: 'inv_boots_01',
  FINGER_1: 'inv_jewelry_ring_01', FINGER_2: 'inv_jewelry_ring_01', TRINKET_1: 'inv_misc_gem_01',
  TRINKET_2: 'inv_misc_gem_01', MAIN_HAND: 'inv_sword_01', OFF_HAND: 'inv_shield_01', RANGED: 'inv_weapon_bow_01',
}

/** File name for a profession's recipe details (public/data/recipes/<file>.json): "First Aid" → "first-aid". */
export const professionFile = (profession: string) =>
  profession
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'other'
