import { useCallback, useState } from 'react'
import { BOTTOM_SLOTS, LEFT_SLOTS, RIGHT_SLOTS, classColor, classIcon } from '../lib/wow'
import { formatNumber } from '../lib/format'
import { ItemSlot } from './ItemSlot'
import { ModelViewer } from './ModelViewer'
import type { Character } from '../lib/types'

/** The in-game character sheet: gear icons down both sides, weapons underneath, the character in the middle. */
export function PaperDoll({ character: c }: { character: Character }) {
  const bySlot = new Map(c.equipment.map((i) => [i.slot, i]))
  const render = c.media.main
  const [view, setView] = useState<'image' | '3d' | 'failed'>('image')
  const failed = useCallback(() => setView('failed'), [])
  const facts: [string, string][] = []
  if (c.itemLevel != null) facts.push(['Item level', String(c.itemLevel)])
  if (c.pvp?.honorableKills != null) facts.push(['Honorable kills', formatNumber(c.pvp.honorableKills)])
  if (c.pvp?.rank) facts.push(['PvP rank', c.pvp.rank])
  if (c.achievements?.total != null) facts.push(['Achievements', formatNumber(c.achievements.total)])

  return (
    <div className="doll" style={{ ['--class' as string]: classColor(c.classId) }} aria-label="Gear" role="group">
      <div className="doll__col">
        {LEFT_SLOTS.map((s) => (
          <ItemSlot key={s} slot={s} item={bySlot.get(s)} />
        ))}
      </div>
      <div className="doll__center">
        {view === '3d' && c.model ? (
          <ModelViewer model={c.model} onError={failed} />
        ) : render ? (
          <img className="doll__render" src={render} alt={`${c.name} i nuvarande gear`} />
        ) : (
          <div className="doll__placeholder">
            {classIcon(c.classId) && <img src={classIcon(c.classId)!} alt="" />}
            <span>Karaktärsbilden dyker upp när Blizzard har renderat den.</span>
          </div>
        )}
        {c.model && (
          <div className="doll__view">
            {view === '3d' ? (
              <button type="button" className="button button--small" onClick={() => setView('image')}>
                Visa bilden
              </button>
            ) : (
              <button type="button" className="button button--small" onClick={() => setView('3d')} title="Laddar ner ungefär 15 MB">
                Visa i 3D
              </button>
            )}
            {view === 'failed' && <span className="doll__view-error">3D-modellen gick inte att ladda. Försök igen om en stund.</span>}
          </div>
        )}
        {facts.length > 0 && (
          <dl className="doll__facts">
            {facts.map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
        )}
      </div>
      <div className="doll__col">
        {RIGHT_SLOTS.map((s) => (
          <ItemSlot key={s} slot={s} item={bySlot.get(s)} />
        ))}
      </div>
      <div className="doll__bottom">
        {BOTTOM_SLOTS.map((s) => (
          <ItemSlot key={s} slot={s} item={bySlot.get(s)} />
        ))}
      </div>
    </div>
  )
}
