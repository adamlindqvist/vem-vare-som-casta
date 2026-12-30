/**
 * Demo data shown when no Blizzard API credentials are configured, so the site can be
 * developed and previewed without a key. Every name here is made up.
 */
import { CLASSES, RACES, SLOT_NAMES } from '../lib/wow'
import { guildConfig } from '../guild.config'
import type { Character, GuildInfo, Item, RosterMember } from '../lib/types'

const MEMBERS: [string, string, number, number, number, number][] = [
  // name, surname, classId, raceId, level, rank
  ['Gunnel', 'Grävling', 1, 2, 60, 0],
  ['Tore', 'Tjurskalle', 1, 6, 58, 1],
  ['Majken', 'Mossgrön', 11, 6, 57, 1],
  ['Lasse', 'Lieman', 9, 5, 60, 2],
  ['Sixten', 'Svavelsten', 8, 5, 55, 2],
  ['Berit', 'Bensåg', 5, 5, 52, 3],
  ['Krille', 'Kråkfot', 4, 8, 49, 3],
  ['Doris', 'Dunderhorn', 7, 6, 47, 3],
  ['Hasse', 'Hackspett', 3, 2, 46, 3],
  ['Sylvia', 'Spöksnår', 9, 8, 44, 3],
  ['Pelle', 'Pilbåge', 3, 8, 41, 3],
  ['Agda', 'Askmoln', 8, 8, 39, 3],
  ['Conny', 'Klubbslag', 1, 8, 38, 3],
  ['Viola', 'Vildsvin', 11, 6, 36, 4],
  ['Rune', 'Runsten', 7, 2, 33, 3],
  ['Inga', 'Isrök', 8, 5, 31, 5],
  ['Bosse', 'Benknäck', 4, 5, 28, 5],
  ['Gullan', 'Gyttja', 5, 8, 24, 5],
  ['Stig', 'Stormvind', 7, 8, 21, 5],
  ['Kerstin', 'Kättare', 2, 5, 19, 5],
  ['Olle', 'Ormbett', 3, 6, 15, 5],
  ['Ebba', 'Eldfluga', 9, 2, 12, 5],
]

function toMember([name, surname, classId, raceId, level, rank]: (typeof MEMBERS)[number]): RosterMember {
  return {
    slug: `${name}-${surname}`.toLowerCase(),
    name,
    surname,
    level,
    classId,
    className: CLASSES[classId].name,
    raceId,
    raceName: RACES[raceId],
    rank,
  }
}

export function demoRoster(): { guild: GuildInfo; members: RosterMember[] } {
  const members = MEMBERS.map(toMember)
  return {
    guild: {
      name: guildConfig.name,
      faction: 'Horde',
      ruleset: 'PvP',
      memberCount: members.length,
      achievementPoints: 1240,
      createdAt: Date.UTC(2026, 10, 4),
    },
    members,
  }
}

type ArmorType = 'Plate' | 'Mail' | 'Leather' | 'Cloth'
const ARMOR: Record<number, ArmorType> = { 1: 'Mail', 2: 'Mail', 3: 'Mail', 4: 'Leather', 5: 'Cloth', 7: 'Mail', 8: 'Cloth', 9: 'Cloth', 11: 'Leather' }
const PRIMARY: Record<number, string> = { 1: 'Strength', 2: 'Strength', 3: 'Agility', 4: 'Agility', 5: 'Intellect', 7: 'Intellect', 8: 'Intellect', 9: 'Intellect', 11: 'Agility' }

const PIECES: [slot: string, noun: string, icon: string, armored: boolean][] = [
  ['HEAD', 'Helm', 'inv_helmet_04', true],
  ['NECK', 'Pendant', 'inv_jewelry_necklace_04', false],
  ['SHOULDER', 'Pauldrons', 'inv_shoulder_09', true],
  ['BACK', 'Cloak', 'inv_misc_cape_06', false],
  ['CHEST', 'Hauberk', 'inv_chest_chain_05', true],
  ['SHIRT', 'Shirt', 'inv_shirt_red_01', false],
  ['TABARD', 'Tabard', 'inv_shirt_guildtabard_01', false],
  ['WRIST', 'Bracers', 'inv_bracer_07', true],
  ['HANDS', 'Gauntlets', 'inv_gauntlets_10', true],
  ['WAIST', 'Girdle', 'inv_belt_13', true],
  ['LEGS', 'Legguards', 'inv_pants_03', true],
  ['FEET', 'Boots', 'inv_boots_05', true],
  ['FINGER_1', 'Band', 'inv_jewelry_ring_07', false],
  ['FINGER_2', 'Signet', 'inv_jewelry_ring_15', false],
  ['TRINKET_1', 'Idol', 'inv_misc_idol_03', false],
  ['MAIN_HAND', 'Warblade', 'inv_sword_27', false],
  ['RANGED', 'Longbow', 'inv_weapon_bow_08', false],
]
const ADJECTIVES = ['Razorfen', 'Thunderbluff', 'Ashenvale', 'Barrens', 'Stonetalon', 'Mulgore', 'Thousand Needles', 'Desolace', 'Dustwallow', 'Feralas', 'Arathi', 'Badlands']
const QUALITIES = ['UNCOMMON', 'RARE', 'UNCOMMON', 'RARE', 'EPIC', 'UNCOMMON']

function hash(s: string) {
  let h = 0
  for (const c of s) h = (h * 31 + c.charCodeAt(0)) | 0
  return Math.abs(h)
}

function demoItems(m: RosterMember): Item[] {
  const h = hash(m.slug)
  const armor = ARMOR[m.classId] ?? 'Cloth'
  const primary = PRIMARY[m.classId] ?? 'Stamina'
  return PIECES.filter(([slot]) => !(slot === 'TABARD' && h % 2) && !(slot === 'RANGED' && m.classId !== 3 && h % 3)).map(
    ([slot, noun, icon, armored], i): Item => {
      const quality = slot === 'SHIRT' || slot === 'TABARD' ? 'COMMON' : QUALITIES[(h + i) % QUALITIES.length]
      const ilvl = Math.max(5, m.level + ((h + i) % 7) - 2)
      const bonus = Math.max(1, Math.round(ilvl / (quality === 'EPIC' ? 3 : quality === 'RARE' ? 4 : 5)))
      const isWeapon = slot === 'MAIN_HAND' || slot === 'RANGED'
      return {
        slot,
        slotName: SLOT_NAMES[slot],
        id: 1000 + i,
        name: slot === 'TABARD' ? `Tabard of ${guildConfig.name}` : `${ADJECTIVES[(h + i * 7) % ADJECTIVES.length]} ${noun}`,
        quality,
        itemLevel: ilvl,
        icon: `https://render.worldofwarcraft.com/eu/icons/56/${icon}.jpg`,
        binding: quality === 'COMMON' ? null : quality === 'EPIC' ? 'Binds when picked up' : 'Binds when equipped',
        unique: null,
        inventoryType: isWeapon ? (slot === 'RANGED' ? 'Ranged' : 'One-Hand') : SLOT_NAMES[slot],
        subclass: isWeapon ? (slot === 'RANGED' ? 'Bow' : 'Sword') : armored ? armor : null,
        armor: armored ? `${Math.round(ilvl * (armor === 'Plate' ? 9 : armor === 'Mail' ? 6 : armor === 'Leather' ? 3.5 : 2))} Armor` : null,
        weapon: isWeapon
          ? { damage: `${Math.round(ilvl * 0.9)} - ${Math.round(ilvl * 1.7)} Damage`, speed: `Speed ${slot === 'RANGED' ? '2.90' : '2.60'}`, dps: `(${(ilvl * 0.5).toFixed(1)} damage per second)` }
          : null,
        stats: quality === 'COMMON' ? [] : [{ text: `+${bonus} ${primary}` }, { text: `+${Math.max(1, bonus - 2)} Stamina` }],
        enchantments: i % 5 === 0 && quality !== 'COMMON' ? [`Enchanted: +${Math.ceil(bonus / 2)} ${primary}`] : [],
        spells: quality === 'EPIC' && !armored ? [`Equip: Improves your chance to get a critical strike by 1%.`] : [],
        set: null,
        requiredLevel: quality === 'COMMON' ? null : `Requires Level ${Math.max(1, ilvl - 5)}`,
        durability: armored || isWeapon ? `Durability ${70 + (i % 4) * 10} / ${70 + (i % 4) * 10}` : null,
        description: slot === 'TABARD' ? 'Worn with pride on the battlefield.' : null,
        startsQuest: null,
      }
    },
  )
}

export function demoCharacter(slug: string): Character | null {
  const row = MEMBERS.find((r) => `${r[0]}-${r[1]}`.toLowerCase() === slug)
  if (!row) return null
  const m = toMember(row)
  const h = hash(slug)
  const lvl = m.level
  const day = 24 * 3600_000
  const history = Array.from({ length: Math.min(lvl, 18) }, (_, i) => ({
    t: Date.UTC(2026, 10, 4) + i * 1.5 * day,
    level: Math.round(10 + ((lvl - 10) * (i + 1)) / Math.min(lvl, 18)),
  }))
  return {
    slug,
    name: m.name,
    surname: m.surname,
    title: lvl >= 55 ? 'Stone Guard' : null,
    level: lvl,
    className: m.className,
    classId: m.classId,
    raceName: m.raceName,
    gender: h % 2 ? 'Female' : 'Male',
    faction: 'Horde',
    guild: guildConfig.name,
    ruleset: 'PvP',
    achievementPoints: 120 + (h % 400),
    itemLevel: lvl,
    lastLogin: Date.now() - (h % 72) * 3600_000,
    media: { avatar: null, inset: null, main: null },
    equipment: demoItems(m),
    stats: [
      {
        name: 'Base',
        stats: [
          { label: 'Health', value: (lvl * 52).toLocaleString('en-GB') },
          { label: m.classId === 1 ? 'Rage' : m.classId === 4 ? 'Energy' : 'Mana', value: m.classId === 1 ? '100' : m.classId === 4 ? '100' : (lvl * 45).toLocaleString('en-GB') },
          { label: 'Strength', value: String(Math.round(lvl * 1.6)) },
          { label: 'Agility', value: String(Math.round(lvl * 1.3)) },
          { label: 'Stamina', value: String(Math.round(lvl * 1.8)) },
          { label: 'Intellect', value: String(Math.round(lvl * 1.1)) },
          { label: 'Spirit', value: String(Math.round(lvl * 1.0)) },
          { label: 'Armor', value: (lvl * 48).toLocaleString('en-GB') },
        ],
      },
      { name: 'Melee', stats: [{ label: 'Attack power', value: String(lvl * 4) }, { label: 'Crit chance', value: '6.42%' }] },
      { name: 'Spell', stats: [{ label: 'Crit chance', value: '4.10%' }] },
      { name: 'Defense', stats: [{ label: 'Dodge', value: '5.88%' }, { label: 'Parry', value: '5.00%' }] },
      { name: 'Resistances', stats: [{ label: 'Fire', value: '0' }, { label: 'Frost', value: '0' }, { label: 'Nature', value: String(m.raceId === 6 ? 10 : 0) }, { label: 'Shadow', value: String(m.raceId === 5 ? 10 : 0) }, { label: 'Arcane', value: '0' }] },
    ],
    talents: [
      { name: 'First tree', points: Math.max(0, Math.floor((lvl - 9) * 0.6)), talents: [{ name: 'Demo talent', rank: 5, description: 'Talent data appears here once the API key is set up.' }] },
      { name: 'Second tree', points: Math.max(0, Math.ceil((lvl - 9) * 0.4)), talents: [] },
      { name: 'Third tree', points: 0, talents: [] },
    ],
    professions: [
      { name: 'Skinning', skill: Math.min(300, lvl * 5), max: 300, secondary: false },
      {
        name: 'Leatherworking', skill: Math.min(300, lvl * 4), max: 300, secondary: false,
        recipes: [
          { id: 2149, name: 'Handstitched Leather Boots' },
          { id: 2152, name: 'Light Armor Kit' },
          ...(lvl >= 30 ? [{ id: 3765, name: 'Dark Leather Gloves' }] : []),
          ...(lvl >= 45 ? [{ id: 9065, name: 'Turtle Scale Bracers' }] : []),
        ],
      },
      {
        name: 'First Aid', skill: Math.min(300, lvl * 5), max: 300, secondary: true,
        recipes: [{ id: 3275, name: 'Linen Bandage' }, ...(lvl >= 30 ? [{ id: 7928, name: 'Silk Bandage' }] : [])],
      },
      { name: 'Fishing', skill: 75, max: 150, secondary: true },
    ],
    achievements: {
      total: 34,
      points: 120 + (h % 400),
      recent: [
        { name: `Level ${Math.floor(lvl / 10) * 10}`, completedAt: Date.now() - 2 * day },
        { name: 'Explore the Barrens', completedAt: Date.now() - 6 * day },
        { name: 'Fifty honorable kills', completedAt: Date.now() - 9 * day },
      ],
      completed: [
        { id: 750, name: 'Explore the Barrens', completedAt: Date.now() - 6 * day - (h % 9) * 3600_000 },
        { id: 62021, name: 'Journeyman Engineer', completedAt: Date.now() - (3 + (h % 20)) * day },
        { id: 513, name: 'Fifty honorable kills', completedAt: Date.now() - 9 * day - (h % 30) * 3600_000 },
      ],
    },
    pvp: {
      honorableKills: 40 + (h % 900),
      rank: lvl >= 50 ? 'Stone Guard' : null,
      battlegrounds: [
        { name: 'Warsong Gulch', played: 4 + (h % 20), won: 2 + (h % 11), lost: 2 + (h % 20) - (h % 11) },
        { name: 'Arathi Basin', played: 3 + (h % 9), won: 1 + (h % 5), lost: 2 + (h % 9) - (h % 5) },
      ],
    },
    reputations: [
      { id: 76, name: 'Orgrimmar', standing: 'Honored', tier: 5, value: 2100 + (h % 5000), max: 12000 },
      { id: 530, name: 'Darkspear Trolls', standing: 'Friendly', tier: 4, value: 1500 + (h % 4000), max: 6000 },
      { id: 81, name: 'Thunder Bluff', standing: 'Friendly', tier: 4, value: h % 6000, max: 6000 },
      { id: 68, name: 'Undercity', standing: 'Neutral', tier: 3, value: 900 + (h % 2000), max: 3000 },
      { id: 889, name: 'Warsong Outriders', standing: 'Neutral', tier: 3, value: h % 3000, max: 3000 },
      { id: 21, name: 'Booty Bay', standing: 'Friendly', tier: 4, value: 400, max: 6000 },
      { id: 87, name: 'Bloodsail Buccaneers', standing: 'Hated', tier: 0, value: 29125, max: 36000 },
      { id: 369, name: 'Gadgetzan', standing: 'Neutral', tier: 3, value: 1200, max: 3000 },
    ],
    bossKills: [
      { id: 15027, boss: 'Bazzalan', place: 'Ragefire Chasm', count: 1 + (h % 3), last: Date.now() - (5 + (h % 12)) * day },
      ...(lvl >= 20 ? [{ id: 1092, boss: 'Archmage Arugal', place: 'Shadowfang Keep', count: 1, last: Date.now() - (2 + (h % 9)) * day }] : []),
    ],
    ...(m.classId === 3 && {
      pets: [
        { name: 'Raptor', level: lvl, creature: 'Highland Fleshstalker', family: 'Raptor', image: null, active: true },
        { name: 'Björn', level: Math.max(10, lvl - 8), creature: 'Gray Bear', family: 'Bear', image: null, active: false },
      ],
    }),
    history,
    counters: {
      588: 40 + (h % 900), 381: h % 40, 1491: h % 60, 840: h % 14, 1501: h % 60,
      107: lvl * 90 + (h % 500), 98: lvl * 6 + (h % 40), 932: h % 25, 349: lvl + (h % 30),
      1518: h % 120, 64222: h % 20, 347: 20 + (h % 150), 346: 15 + (h % 120),
      60: 10 + (h % 90), 114: h % 12, 112: h % 5, 94: h % 50,
    },
  }
}

/** One honorary member: Alliance on a PvE realm, in a guild of their own. */
export function demoHonorary(): Character {
  const m = { slug: 'alva-ankarljus', name: 'Alva', surname: 'Ankarljus', classId: 2, className: CLASSES[2].name, raceName: RACES[1] }
  return { ...demoCharacter('gunnel-grävling')!, ...m, title: null, level: 42, faction: 'Alliance', ruleset: 'PvE', guild: 'Demo Guild', honorary: true }
}
