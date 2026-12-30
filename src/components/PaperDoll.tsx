import { useCallback, useEffect, useRef, useState } from 'react'
import { BOTTOM_SLOTS, LEFT_SLOTS, RIGHT_SLOTS, classColor, classIcon, raceScene } from '../lib/wow'
import { isArriving, land } from '../lib/flight'
import { formatNumber } from '../lib/format'
import { Embers } from './Embers'
import { ItemSlot } from './ItemSlot'
import { ModelViewer } from './ModelViewer'
import type { Character } from '../lib/types'

/** Characters whose intro has played since the page loaded, so going back to one doesn't replay it. */
const introduced = new Set<string>()

/** The in-game character sheet: gear icons down both sides, weapons underneath, the character in the middle, in front of their race's home. */
export function PaperDoll({ character: c }: { character: Character }) {
  const bySlot = new Map(c.equipment.map((i) => [i.slot, i]))
  const render = c.media.main
  const scene = raceScene(c.raceName)
  const [view, setView] = useState<'image' | '3d' | 'failed'>('image')
  const failed = useCallback(() => setView('failed'), [])
  const [arriving] = useState(() => isArriving(c.slug))
  const [intro] = useState(() => arriving || !introduced.has(c.slug))
  // The intro holds until the render has loaded, so the character doesn't pop in after it.
  const renderRef = useRef<HTMLImageElement>(null)
  const [waiting, setWaiting] = useState(false)
  // The backdrop fades in once it has loaded; it may have loaded before React took over the page.
  const sceneRef = useRef<HTMLImageElement>(null)
  const [sceneReady, setSceneReady] = useState(false)
  useEffect(() => {
    if (sceneRef.current?.complete && sceneRef.current.naturalWidth > 0) setSceneReady(true)
  }, [])
  useEffect(() => {
    introduced.add(c.slug)
    land()
    if (renderRef.current && !renderRef.current.complete) setWaiting(true)
  }, [c.slug])
  const facts: [string, string][] = []
  if (c.itemLevel != null) facts.push(['Item level', String(c.itemLevel)])
  if (c.pvp?.honorableKills != null) facts.push(['Honorable kills', formatNumber(c.pvp.honorableKills)])
  if (c.pvp?.rank) facts.push(['PvP rank', c.pvp.rank])
  if (c.achievements?.total != null) facts.push(['Achievements', formatNumber(c.achievements.total)])

  return (
    <div className={`doll${intro ? ' doll--intro' : ''}${arriving ? ' doll--arriving' : ''}${waiting ? ' doll--waiting' : ''}`} style={{ ['--class' as string]: classColor(c.classId) }} aria-label="Gear" role="group">
      {scene && (
        <span className={`doll__scene${sceneReady ? ' doll__scene--ready' : ''}`} aria-hidden="true">
          <img ref={sceneRef} src={scene} alt="" onLoad={() => setSceneReady(true)} />
        </span>
      )}
      <Embers tint={classColor(c.classId)} />
      <div className="doll__col">
        {LEFT_SLOTS.map((s, i) => (
          <ItemSlot key={s} slot={s} item={bySlot.get(s)} order={i} />
        ))}
      </div>
      <div className="doll__center">
        <span className="doll__ring" aria-hidden="true" />
        {view === '3d' && c.model ? (
          <ModelViewer model={c.model} onError={failed} />
        ) : render ? (
          <img
            ref={renderRef}
            className="doll__render"
            src={render}
            alt={`${c.name} i nuvarande gear`}
            onLoad={() => setWaiting(false)}
            onError={() => setWaiting(false)}
          />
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
        {RIGHT_SLOTS.map((s, i) => (
          <ItemSlot key={s} slot={s} item={bySlot.get(s)} order={i} />
        ))}
      </div>
      <div className="doll__bottom">
        {BOTTOM_SLOTS.map((s, i) => (
          <ItemSlot key={s} slot={s} item={bySlot.get(s)} order={LEFT_SLOTS.length + i} />
        ))}
      </div>
    </div>
  )
}
