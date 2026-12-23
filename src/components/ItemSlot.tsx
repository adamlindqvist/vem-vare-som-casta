import { FloatingTooltip, useTooltip } from './Tooltip'
import { EMPTY_SLOT_ICON, SLOT_NAMES, iconUrl, qualityColor } from '../lib/wow'
import type { Item } from '../lib/types'

/** One gear slot on the paper doll: the icon only, the name and stats in a tooltip next to it. `order` is its turn in the intro. */
export function ItemSlot({ slot, item, order }: { slot: string; item?: Item; order: number }) {
  const tip = useTooltip<HTMLButtonElement>()

  if (!item) {
    return (
      <div className="slot slot--empty" style={{ ['--order' as string]: order }} role="img" aria-label={`${SLOT_NAMES[slot]}, tom`}>
        <img src={iconUrl(EMPTY_SLOT_ICON[slot] ?? 'inv_misc_questionmark')} alt="" loading="lazy" />
      </div>
    )
  }

  return (
    <>
      <button
        ref={tip.ref}
        className="slot"
        style={{ ['--q' as string]: qualityColor(item.quality), ['--order' as string]: order }}
        aria-label={`${item.name}, ${item.slotName}`}
        {...tip.props}
      >
        <img
          src={item.icon ?? iconUrl('inv_misc_questionmark')}
          alt=""
          loading="lazy"
          onError={(e) => ((e.currentTarget as HTMLImageElement).src = iconUrl('inv_misc_questionmark'))}
        />
      </button>
      {tip.open && (
        <FloatingTooltip anchor={tip.ref} id={tip.id}>
          <ItemTooltip item={item} />
        </FloatingTooltip>
      )}
    </>
  )
}

export function ItemTooltip({ item }: { item: Item }) {
  return (
    <>
      <div className="tooltip__name" style={{ color: qualityColor(item.quality) }}>
        {item.name}
      </div>
      {item.itemLevel != null && <div className="tooltip__ilvl">Item Level {item.itemLevel}</div>}
      {item.binding && <div>{item.binding}</div>}
      {item.unique && <div>{item.unique}</div>}
      {item.startsQuest && <div>{item.startsQuest}</div>}
      {(item.inventoryType || item.subclass) && (
        <div className="tooltip__row">
          <span>{item.inventoryType}</span>
          <span>{item.subclass}</span>
        </div>
      )}
      {item.weapon && (
        <>
          <div className="tooltip__row">
            <span>{item.weapon.damage}</span>
            <span>{item.weapon.speed}</span>
          </div>
          {item.weapon.dps && <div>{item.weapon.dps}</div>}
        </>
      )}
      {item.armor && <div>{item.armor}</div>}
      {item.stats.map((s, i) => (
        <div key={i} style={s.color ? { color: s.color } : undefined}>
          {s.text}
        </div>
      ))}
      {item.enchantments.map((e, i) => (
        <div key={i} className="tooltip__green">
          {e}
        </div>
      ))}
      {item.durability && <div>{item.durability}</div>}
      {item.requiredLevel && <div>{item.requiredLevel}</div>}
      {item.requiredSkill && <div>{item.requiredSkill}</div>}
      {item.spells.map((s, i) => (
        <div key={i} className="tooltip__green tooltip__gap">
          {s}
        </div>
      ))}
      {item.set && (
        <div className="tooltip__gap">
          <div className="tooltip__gold">{item.set.name}</div>
          {item.set.items.map((x, i) => (
            <div key={i} className={x.equipped ? 'tooltip__gold' : 'tooltip__grey'} style={{ paddingLeft: '0.6rem' }}>
              {x.name}
            </div>
          ))}
          {item.set.effects.map((e, i) => (
            <div key={i} className={`tooltip__gap ${e.active ? 'tooltip__green' : 'tooltip__grey'}`}>
              {e.text}
            </div>
          ))}
        </div>
      )}
      {item.description && <div className="tooltip__desc tooltip__gap">"{item.description}"</div>}
    </>
  )
}
