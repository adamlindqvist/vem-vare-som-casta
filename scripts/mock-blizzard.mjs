/**
 * A fake Blizzard API for testing the real (non-demo) code path without an API key.
 *
 *   1. npm run mock-api            (listens on http://localhost:8790)
 *   2. In .env set:
 *        BLIZZARD_CLIENT_ID=mock
 *        BLIZZARD_CLIENT_SECRET=mock
 *        BLIZZARD_API_BASE=http://localhost:8790
 *        BLIZZARD_OAUTH_URL=http://localhost:8790/token
 *   3. npm run dev and open /roster or /character/börje-blyhagel
 */
import { createServer } from 'node:http'

const day = 86400e3
const routes = {
  '/data/wow/guild/vem-vare-som-casta': () => ({ name: 'VEM VARE SOM CASTA', faction: { type: 'HORDE', name: 'Horde' }, ruleset: { id: 1, name: 'PvP' }, member_count: 2, achievement_points: 50 }),
  '/data/wow/guild/vem-vare-som-casta/roster': () => ({
    members: [
      { character: { name: 'Börje', surname: 'Blyhagel', slug: 'börje-blyhagel', level: 38, playable_class: { id: 7 }, playable_race: { id: 6 } }, rank: 0 },
      { character: { name: 'Ny', surname: 'Spelare', level: 12, playable_class: { id: 12 }, playable_race: { id: 99 } }, rank: 3 },
    ],
  }),
  '/data/wow/playable-class/index': () => ({ classes: [{ id: 7, name: 'Shaman' }, { id: 12, name: 'Stormcaller' }] }),
  '/data/wow/playable-race/index': () => ({ races: [{ id: 6, name: 'Tauren' }, { id: 99, name: 'Skyborne' }] }),
  '/profile/wow/character/börje-blyhagel': () => ({
    name: 'Börje', surname: 'Blyhagel', level: 39, gender: { name: 'Male' }, faction: { name: 'Horde' }, race: { id: 6, name: 'Tauren' },
    character_class: { id: 7, name: 'Shaman' }, guild: { name: 'VEM VARE SOM CASTA' }, ruleset: { name: 'PvP' }, achievement_points: 85, last_login_timestamp: Date.now() - 3600e3,
  }),
  '/profile/wow/character/ny-spelare': () => ({ name: 'Ny', surname: 'Spelare', level: 14, character_class: { id: 12, name: 'Stormcaller' }, race: { id: 99, name: 'Skyborne' } }),
  '/profile/wow/character/börje-blyhagel/equipment': () => ({
    equipped_items: [
      {
        item: { id: 19019 }, slot: { type: 'MAIN_HAND', name: 'Main Hand' }, quality: { type: 'RARE', name: 'Rare' }, name: 'Test Mace',
        binding: { name: 'Binds when picked up' }, inventory_type: { name: 'One-Hand' }, item_subclass: { name: 'Mace' }, level: { value: 38 },
        weapon: { damage: { display_string: '40 - 75 Damage' }, attack_speed: { display_string: 'Speed 2.60' }, dps: { display_string: '(22.1 damage per second)' } },
        stats: [{ type: { type: 'STAMINA' }, value: 5, display: { display_string: '+5 Stamina', color: { r: 255, g: 255, b: 255, a: 1 } } }],
        spells: [{ spell: { name: 'x' }, description: 'Equip: +7 Spell Power.' }],
        set: { item_set: { name: 'Test Set' }, items: [{ item: { name: 'Test Mace' }, is_equipped: true }, { item: { name: 'Other' } }], effects: [{ display_string: '(2) Set: Something.', is_active: false }] },
        requirements: { level: { display_string: 'Requires Level 33' } }, durability: { display_string: 'Durability 75 / 75' },
      },
    ],
  }),
  '/profile/wow/character/börje-blyhagel/statistics': () => ({ health: 1500, power: 1200, power_type: { name: 'Mana' }, strength: { base: 50, effective: 55 }, spell_crit: { value: 3.25 }, armor: { base: 900, effective: 950 } }),
  '/profile/wow/character/börje-blyhagel/specializations': () => ({
    specialization_groups: [{ is_active: true, specializations: [
      { specialization_name: 'Elemental', spent_points: 25, talents: [{ talent: { name: 'Convection' }, talent_rank: 5, spell_tooltip: { description: 'Reduces mana cost.' } }] },
      { specialization_name: 'Enhancement', spent_points: 5, talents: [] },
      { specialization_name: 'Restoration', spent_points: 0, talents: [] },
    ] }],
  }),
  '/profile/wow/character/börje-blyhagel/professions': () => ({ primaries: [{ profession: { name: 'Skinning' }, skill_points: 190, max_skill_points: 225 }], secondaries: [] }),
  '/profile/wow/character/börje-blyhagel/achievements': () => ({ total_quantity: 4, total_points: 85, achievements: [{ achievement: { name: 'Level 30' }, completed_timestamp: Date.now() - day }] }),
  '/profile/wow/character/börje-blyhagel/pvp-summary': () => ({
    honorable_kills: 321,
    pvp_rank: 0,
    pvp_map_statistics: [
      { world_map: { name: 'Warsong Gulch', id: 489 }, match_statistics: { played: 12, won: 7, lost: 5 } },
      { world_map: { name: 'Arathi Basin', id: 529 }, match_statistics: { played: 3, won: 1, lost: 2 } },
    ],
  }),
}

createServer((req, res) => {
  const url = new URL(req.url, 'http://x')
  const path = decodeURIComponent(url.pathname)
  const ns = url.searchParams.get('namespace') ?? ''
  console.log(req.method, path, ns)
  const send = (body, status = 200) => {
    res.writeHead(status, { 'content-type': 'application/json' })
    res.end(JSON.stringify(body))
  }
  if (path === '/token') return send({ access_token: 'mock', expires_in: 86399 })
  // Item media: missing in the Forever namespace, present in Classic Era (tests the fallback).
  if (path.startsWith('/data/wow/media/item/'))
    return ns.includes('forever') ? send({}, 404) : send({ assets: [{ key: 'icon', value: 'https://render.worldofwarcraft.com/eu/icons/56/inv_mace_01.jpg' }] })
  const handler = routes[path]
  return handler ? send(handler()) : send({ code: 404 }, 404)
}).listen(8790, () => console.log('Fake Blizzard API on http://localhost:8790'))
