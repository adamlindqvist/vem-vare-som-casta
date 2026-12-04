import type { Character, CraftingData, CraftingMember } from '../lib/types'

/**
 * "Vem kan crafta?" (/crafting): every profession with the members who have it, and every known recipe
 * with who knows it, from the professions on each character (/professions known_recipes).
 * Professions with no recipes (gathering skills like Herbalism) still list their members.
 */
export function buildCrafting(chars: Character[], now = Date.now()): CraftingData {
  const members: Record<string, CraftingMember> = {}
  const profs = new Map<string, CraftingData['professions'][number]>()
  const recipes = new Map<string, CraftingData['recipes'][number]>()

  for (const c of chars) {
    for (const p of c.professions ?? []) {
      const m: CraftingMember = { slug: c.slug, name: c.name, surname: c.surname, classId: c.classId }
      members[c.slug] = m
      const prof = profs.get(p.name) ?? { name: p.name, secondary: p.secondary, members: [] }
      prof.members.push({ ...m, skill: p.skill, max: p.max, recipes: p.recipes?.length ?? 0 })
      profs.set(p.name, prof)
      for (const r of p.recipes ?? []) {
        const key = `${p.name}:${r.id}`
        const entry = recipes.get(key) ?? { id: r.id, name: r.name, profession: p.name, who: [] }
        entry.who.push(c.slug)
        recipes.set(key, entry)
      }
    }
  }

  const bySkill = (a: { skill: number | null; name: string }, b: { skill: number | null; name: string }) =>
    (b.skill ?? 0) - (a.skill ?? 0) || a.name.localeCompare(b.name, 'sv')
  return {
    professions: [...profs.values()]
      .map((p) => ({ ...p, members: p.members.sort(bySkill) }))
      .sort((a, b) => Number(a.secondary) - Number(b.secondary) || a.name.localeCompare(b.name, 'en')),
    recipes: [...recipes.values()].sort((a, b) => a.name.localeCompare(b.name, 'en')),
    members,
    fetchedAt: now,
  }
}
