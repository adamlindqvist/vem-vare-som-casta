import { useId, useState } from 'react'
import { EMPTY_SLOT_ICON, SLOT_NAMES, iconUrl, qualityColor } from '../lib/wow'
import type { Item } from '../lib/types'

export function ItemSlot({ slot, item }: { slot: string; item?: Item }) {
  const [open, setOpen] = useState(false)
  const tipId = useId()

  if (!item) {
    return (
      <div className="slot slot--empty">
        <div className="slot__icon">
          <img src={iconUrl(EMPTY_SLOT_ICON[slot] ?? 'inv_misc_questionmark')} alt="" loading="lazy" />
        </div>
        <span className="slot__text">
          <span className="slot__name muted">{SLOT_NAMES[slot]}</span>
          <span className="slot__meta">Empty</span>
        </span>
      </div>
    )
  }

  const color = qualityColor(item.quality)
  return (
    <div
      className="slot"
      style={{ ['--q' as string]: color }}
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      <button
        className="slot__icon"
        aria-describedby={open ? tipId : undefined}
        aria-label={`${item.name}, ${item.slotName}`}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onClick={() => setOpen((o) => !o)}
      >
        <img
          src={item.icon ?? iconUrl('inv_misc_questionmark')}
          alt=""
          loading="lazy"
          onError={(e) => ((e.currentTarget as HTMLImageElement).src = iconUrl('inv_misc_questionmark'))}
        />
      </button>
      <span className="slot__text">
        <span className="slot__name" style={{ color }}>
          {item.name}
        </span>
        <span className="slot__meta">
          {item.itemLevel ? `Item level ${item.itemLevel}` : item.slotName}
          {item.enchantments.length > 0 && ', enchanted'}
        </span>
      </span>
      {open && <ItemTooltip id={tipId} item={item} />}
    </div>
  )
}

function ItemTooltip({ id, item }: { id: string; item: Item }) {
  return (
    <div className="tooltip" role="tooltip" id={id}>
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
    </div>
  )
}
