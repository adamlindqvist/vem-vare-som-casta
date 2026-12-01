import { BOTTOM_SLOTS, LEFT_SLOTS, RIGHT_SLOTS, classColor, classIcon } from '../lib/wow'
import { ItemSlot } from './ItemSlot'
import type { Character } from '../lib/types'

/** The in-game character sheet layout: gear down both sides, weapons underneath, the character in the middle. */
export function PaperDoll({ character }: { character: Character }) {
  const bySlot = new Map(character.equipment.map((i) => [i.slot, i]))
  const render = character.media.main
  return (
    <section className="doll" style={{ ['--class' as string]: classColor(character.classId) }} aria-label="Equipped gear">
      <div className="doll__col">
        {LEFT_SLOTS.map((s) => (
          <ItemSlot key={s} slot={s} item={bySlot.get(s)} />
        ))}
      </div>
      <div className="doll__center">
        {render ? (
          <img className="doll__render" src={render} alt={`${character.name} in their current gear`} />
        ) : (
          <div className="doll__placeholder">
            {classIcon(character.classId) && <img src={classIcon(character.classId)!} alt="" />}
            <span>The character picture shows up once Blizzard has rendered it.</span>
          </div>
        )}
      </div>
      <div className="doll__col doll__col--right">
        {RIGHT_SLOTS.map((s) => (
          <ItemSlot key={s} slot={s} item={bySlot.get(s)} />
        ))}
      </div>
      <div className="doll__bottom">
        {BOTTOM_SLOTS.map((s) => (
          <ItemSlot key={s} slot={s} item={bySlot.get(s)} />
        ))}
      </div>
    </section>
  )
}
