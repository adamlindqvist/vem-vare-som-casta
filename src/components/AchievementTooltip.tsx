import { useEffect, useState } from 'react'
import { FloatingTooltip, useTooltip } from './Tooltip'
import { loadAchievementDetails } from '../lib/data'
import { formatDate, fullName } from '../lib/format'
import { classColor, iconUrl } from '../lib/wow'
import type { AchievementDetail } from '../lib/types'

const QUESTION = iconUrl('inv_misc_questionmark')
/** Names listed before "och N till". */
const MAX_WHO = 8

/** `icon` once the data run has fetched the achievement's details. */
type AchievementRef = { id: number; name: string; icon?: string | null }

/**
 * The achievement's icon and name; hover, focus or tap shows what it takes, its reward and who in the guild has it
 * (public/data/achievements.json, src/server/achievements.ts). Used in the feed, on character pages and on /firsts.
 */
export function AchievementName({ achievement, className = 'recipe-name' }: { achievement: AchievementRef; className?: string }) {
  const tip = useTooltip<HTMLButtonElement>()
  return (
    <>
      <button ref={tip.ref} type="button" className={className} {...tip.props}>
        <img src={achievement.icon ?? QUESTION} alt="" loading="lazy" onError={(e) => (e.currentTarget.src = QUESTION)} />
        {achievement.name}
      </button>
      {tip.open && (
        <FloatingTooltip anchor={tip.ref} id={tip.id}>
          <AchievementTooltip achievement={achievement} />
        </FloatingTooltip>
      )}
    </>
  )
}

type Loaded = { state: 'loading' } | { state: 'done'; detail: AchievementDetail | null } | { state: 'failed' }

function AchievementTooltip({ achievement }: { achievement: AchievementRef }) {
  const [loaded, setLoaded] = useState<Loaded>({ state: 'loading' })
  useEffect(() => {
    let live = true
    loadAchievementDetails().then(
      (all) => live && setLoaded({ state: 'done', detail: all?.[achievement.id] ?? null }),
      () => live && setLoaded({ state: 'failed' }),
    )
    return () => {
      live = false
    }
  }, [achievement.id])

  const d = loaded.state === 'done' ? loaded.detail : null
  const note =
    loaded.state === 'loading'
      ? 'Laddar…'
      : loaded.state === 'failed'
        ? 'Kunde inte ladda achievementet. Försök igen om en stund.'
        : !d?.description
          ? 'Ingen beskrivning än. Den hämtas vid en kommande datakörning.'
          : null
  const rest = d ? d.who.length - MAX_WHO : 0
  return (
    <>
      <div className="tooltip__head">
        <img src={achievement.icon ?? QUESTION} alt="" />
        <div className="tooltip__name tooltip__gold">{achievement.name}</div>
      </div>
      {note && <div className="tooltip__grey tooltip__gap">{note}</div>}
      {d?.description && <div className="tooltip__gap">{d.description}</div>}
      {d && d.criteria.length > 0 && <div className="tooltip__grey">{d.criteria.join(', ')}</div>}
      {d?.reward && <div className="tooltip__green">{d.reward}</div>}
      {d && d.who.length > 0 && (
        <div className="tooltip__gap">
          <div className="tooltip__gold">I guilden ({d.who.length}):</div>
          {d.who.slice(0, MAX_WHO).map((w) => (
            <div key={w.slug} className="tooltip__row">
              <span style={{ color: classColor(w.classId) }}>{fullName(w.name, w.surname)}</span>
              <span className="tooltip__grey">{formatDate(w.t)}</span>
            </div>
          ))}
          {rest > 0 && <div className="tooltip__grey">och {rest} till</div>}
        </div>
      )}
    </>
  )
}
