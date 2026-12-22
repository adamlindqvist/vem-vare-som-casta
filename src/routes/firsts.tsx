import { Link, createFileRoute } from '@tanstack/react-router'
import { AchievementName } from '../components/AchievementTooltip'
import { UpdatedAt } from '../components/UpdatedAt'
import { loadFirsts } from '../lib/data'
import { formatDate, formatDateTime, fullName } from '../lib/format'
import { classColor, classIcon } from '../lib/wow'
import type { FirstGroup, GuildFirst } from '../lib/types'

export const Route = createFileRoute('/firsts')({
  loader: () => loadFirsts(),
  head: () => ({ meta: [{ title: 'Först i guilden' }] }),
  component: Firsts,
})

/** Lists below the level milestones, in this order. */
const LISTS: { group: FirstGroup; title: string }[] = [
  { group: 'exalted', title: 'Exalted' },
  { group: 'profession', title: 'Professions' },
  { group: 'achievement', title: 'Achievements' },
  { group: 'explore', title: 'Utforskning' },
]

function Who({ f }: { f: GuildFirst }) {
  const style = { color: classColor(f.classId) }
  const inner = (
    <>
      {classIcon(f.classId) && <img src={classIcon(f.classId)!} alt="" loading="lazy" />}
      {fullName(f.name, f.surname)}
    </>
  )
  return f.link ? (
    <Link to="/character/$slug" params={{ slug: f.slug }} className="board__who" style={style}>
      {inner}
    </Link>
  ) : (
    <span className="board__who" style={style}>
      {inner}
    </span>
  )
}

function When({ f }: { f: GuildFirst }) {
  return (
    <time dateTime={new Date(f.t).toISOString()} title={f.dayOnly ? undefined : formatDateTime(f.t)}>
      {f.before ? `senast ${formatDate(f.t)}` : formatDate(f.t)}
    </time>
  )
}

/**
 * Boss firsts, one card per dungeon or raid (alphabetically). Blizzard's statistics count only a dungeon's
 * last boss (two in a few), so in practice this is the first member through each dungeon. Forever's own
 * dungeons (Krol'dok Stronghold, The Drowned City, Excavation Site: Wetlands, Hall of Thanes) have no Boss Kills
 * statistic, so only classic dungeons show.
 */
function Bosses({ firsts }: { firsts: GuildFirst[] }) {
  if (!firsts.length) return null
  const places = [...new Set(firsts.map((f) => f.place ?? 'Övriga'))].sort((a, b) => a.localeCompare(b, 'en'))
  return (
    <section className="firsts-group">
      <h2>Dungeons</h2>
      <p className="muted firsts-group__about">
        Först genom varje classic dungeon, räknat på sista bossen. Blizzard har ingen statistik på nya dungeons i
        Forever.
      </p>
      <div className="boss-grid">
        {places.map((p) => (
          <section key={p} className="panel boss-card">
            <h3>{p}</h3>
            <ul>
              {firsts
                .filter((f) => (f.place ?? 'Övriga') === p)
                .sort((a, b) => a.t - b.t)
                .map((f) => (
                  <li key={f.key}>
                    <span className="boss-card__boss">{f.label}</span>
                    <span className="boss-card__who">
                      <Who f={f} />
                      <span className="muted">
                        <When f={f} />
                      </span>
                    </span>
                  </li>
                ))}
            </ul>
          </section>
        ))}
      </div>
    </section>
  )
}

function Firsts() {
  const data = Route.useLoaderData()
  if (!data) {
    return (
      <main className="page">
        <h1>Först i guilden</h1>
        <p className="muted">Inga firsts än. De räknas fram vid nästa datakörning.</p>
      </main>
    )
  }
  const levels = [
    ...data.firsts.filter((f) => f.group === 'level'),
    ...data.waiting.map((w) => ({ ...w, waiting: true as const })),
  ].sort((a, b) => Number(a.key.split(':')[1]) - Number(b.key.split(':')[1]))

  return (
    <main className="page">
      <div className="page-head">
        <div>
          <h1>Först i guilden</h1>
          <p className="muted">
            Medlemmen som hann först.
            {data.since && ` Sajten följer guilden sedan ${formatDate(data.since)}, så levels och exalted räknas därifrån.`}
          </p>
        </div>
      </div>

      <section className="firsts-group">
        <h2>Levels</h2>
        <div className="milestones">
          {levels.map((l) => (
            <div key={l.key} className={'waiting' in l ? 'milestone milestone--open' : 'milestone'}>
              <div className="milestone__level">{l.label}</div>
              {'waiting' in l ? (
                <p className="muted">Ingen än. Bli först!</p>
              ) : (
                <>
                  <Who f={l} />
                  <div className="muted milestone__when">
                    <When f={l} />
                  </div>
                </>
              )}
            </div>
          ))}
        </div>
      </section>

      <Bosses firsts={data.firsts.filter((f) => f.group === 'boss')} />

      {LISTS.map(({ group, title }) => {
        const rows = data.firsts.filter((f) => f.group === group)
        if (!rows.length) return null
        return (
          <section key={group} className="firsts-group">
            <h2>{title}</h2>
            <ul className="firsts">
              {rows.map((f) => (
                <li key={f.key}>
                  <span className="firsts__label">
                    {f.key.startsWith('achievement:') ? (
                      <AchievementName achievement={{ id: Number(f.key.split(':')[1]), name: f.label, icon: f.icon }} />
                    ) : (
                      f.label
                    )}
                  </span>
                  <Who f={f} />
                  <span className="muted firsts__when">
                    <When f={f} />
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )
      })}
      <UpdatedAt fetchedAt={data.fetchedAt} />
    </main>
  )
}
