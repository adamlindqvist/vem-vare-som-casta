import { createServerFn } from '@tanstack/react-start'
import { getCharacter, refreshCharacter } from '../server/character'

const slugInput = (d: unknown) => {
  const slug = typeof d === 'string' ? d.trim().toLowerCase() : ''
  if (!slug || slug.length > 80 || /[/?#\\]/.test(slug)) throw new Error('Invalid character name')
  return slug
}

export const fetchCharacter = createServerFn({ method: 'GET' })
  .validator(slugInput)
  .handler(({ data }) => getCharacter(data))

export const forceCharacterRefresh = createServerFn({ method: 'POST' })
  .validator(slugInput)
  .handler(({ data }) => refreshCharacter(data))
