import { Link } from '@tanstack/react-router'
import { Fragment, useEffect, useRef, useState } from 'react'
import { catchTime, catches, findMember, recordCatches, today, weekOf, weeklyWinners, type Catch } from '../lib/fishing'
import { dayAgo, formatDate, formatDateTime, formatNumber, fullName, stockholmDay, stockholmTime } from '../lib/format'
import { useInView } from '../lib/useInView'
import { classColor, classIcon, iconUrl, qualityColor } from '../lib/wow'
import { AchievementName } from './AchievementTooltip'
import { FloatingTooltip, useTooltip } from './Tooltip'
import { ItemTooltip } from './ItemSlot'
import { RecipeName } from './RecipeTooltip'
import type { GuildEvent, Item, RosterMember } from '../lib/types'

/**
 * "Senaste i guilden": the events in public/data/events.json (src/server/events.ts, src/server/changes.ts),
 * plus fishing from content/catches: new all-time records and each finished week's biggest catch.
 * With `slug` it's one member's own feed on their character page, with every catch of theirs.
 * Events that belong together share a line (groupEvents).
 */
/** `dayOnly`: the time is known to the day, not the hour (level-ups), or the line covers several events that day. */
type Line = { key: string; t: number; dayOnly?: boolean; levelUp?: boolean; who: React.ReactNode; text: React.ReactNode }

const SHOWN = 8
/** The front page lists at most this many when opened. */
const MAX_LINES = 60
const WINDOW = 30 * 24 * 3600_000

/** On a character's own page (`short`) just the first name: it's clear who is meant, and a link would go nowhere. */
function Who({ e, short }: { e: Pick<GuildEvent, 'slug' | 'name' | 'surname' | 'classId' | 'link' | 'honorary'>; short?: boolean }) {
  const style = { color: classColor(e.classId) }
  if (short)
    return (
      <span className="feed__who" style={style}>
        {e.name}
      </span>
    )
  const icon = classIcon(e.classId) && <img src={classIcon(e.classId)!} alt="" loading="lazy" />
  const name = e.link ? (
    <Link to="/character/$slug" params={{ slug: e.slug }} className="feed__who" style={style}>
      {icon}
      {fullName(e.name, e.surname)}
    </Link>
  ) : (
    <span className="feed__who" style={style}>
      {icon}
      {fullName(e.name, e.surname)}
    </span>
  )
  if (!e.honorary) return name
  return (
    <>
      {name} <span className="feed__honorary">hedersmedlem</span>
    </>
  )
}

/** "först i guilden", linking to /firsts. On a grouped line `children` says who or what was first. */
function FirstMark({ e, children }: { e: GuildEvent; children?: React.ReactNode }) {
  if (!e.first) return null
  return (
    <>
      {' '}
      <Link to="/firsts" className="feed__first">
        {children ?? 'först i guilden'}
      </Link>
    </>
  )
}

/** The item's icon and name in its quality colour, with the game's tooltip. */
function FeedItem({ item }: { item: Item }) {
  const tip = useTooltip<HTMLButtonElement>()
  return (
    <>
      <button ref={tip.ref} type="button" className="feed__item" style={{ color: qualityColor(item.quality) }} {...tip.props}>
        <img src={item.icon ?? iconUrl('inv_misc_questionmark')} alt="" loading="lazy" />[{item.name}]
      </button>
      {tip.open && (
        <FloatingTooltip anchor={tip.ref} id={tip.id}>
          <ItemTooltip item={item} />
        </FloatingTooltip>
      )}
    </>
  )
}

/** "A, B och C"; past `max` names, "A, B och 3 till". */
function list(names: string[], max = 3) {
  const shown = names.length > max ? names.slice(0, max - 1) : names
  const rest = names.length - shown.length
  const parts = rest ? [...shown, `${rest} till`] : shown
  return parts.length > 1 ? `${parts.slice(0, -1).join(', ')} och ${parts[parts.length - 1]}` : parts[0]
}

/** "A, B och C" from elements; past `max`, "A, B och 3 till", where "3 till" shows the rest. */
function NodeList({ nodes, max = 3 }: { nodes: React.ReactNode[]; max?: number }) {
  const [open, setOpen] = useState(false)
  const shown = !open && nodes.length > max ? nodes.slice(0, max - 1) : nodes
  const rest = nodes.length - shown.length
  const more = (
    <button type="button" className="link-button" onClick={() => setOpen(true)}>
      {rest} till
    </button>
  )
  const parts = rest ? [...shown, more] : shown
  return parts.map((p, i) => (
    <Fragment key={i}>
      {i > 0 && (i === parts.length - 1 ? ' och ' : ', ')}
      {p}
    </Fragment>
  ))
}

/** Each recipe with its icon and tooltip; plain text when it couldn't be matched to a recipe. */
function Recipes({ e }: { e: GuildEvent }) {
  const names = e.recipes ?? []
  const profession = e.profession ?? ''
  const nodes = names.map((name, i) => {
    const ref = e.recipeRefs?.[i]
    return ref ? <RecipeName key={i} recipe={{ id: ref.id, name, profession, icon: ref.icon }} className="feed__item feed__recipe" /> : name
  })
  const prof = (
    <Link to="/crafting" search={{ p: e.profession }}>
      {e.profession}
    </Link>
  )
  if (names.length === 1)
    return (
      <>
        lärde sig {nodes[0]} ({prof})
      </>
    )
  return (
    <>
      lärde sig {names.length} nya recept i {prof}: <NodeList nodes={nodes} />
    </>
  )
}

/** [once, several times] for each kind of death; {n} is the count, {foe} the other faction. */
const DEATHS: Record<string, [string, string]> = {
  drowned: ['drunknade', 'drunknade {n} gånger'],
  fell: ['föll ihjäl', 'föll ihjäl {n} gånger'],
  fatigue: ['simmade för långt ut och dog av utmattning', 'simmade för långt ut och dog av utmattning {n} gånger'],
  fire: ['brann upp', 'brann upp {n} gånger'],
  lava: ['dog i lava', 'dog i lava {n} gånger'],
  dungeon: ['dog i en dungeon', 'dog {n} gånger i dungeons'],
  duel: ['förlorade en duell', 'förlorade {n} dueller'],
  gank: ['blev dödad av {foe} ute i världen', 'blev dödad av {foe} {n} gånger ute i världen'],
}

/** Milestones in the game's statistics (MILESTONES in src/server/changes.ts): the words before and after the number. */
const MILESTONE_TEXT: Record<string, [string, string]> = {
  deaths: ['dog för', ':e gången'],
  monsters: ['har dödat', ' monster'],
  critters: ['har dödat', ' oskyldiga critters'],
  quests: ['har klarat', ' quests'],
  abandoned: ['har gett upp', ' quests'],
  bgwins: ['har vunnit', ' battlegrounds'],
  fish: ['har dragit upp', ' fiskar'],
  meals: ['har ätit', ' måltider'],
  flights: ['har tagit', ' flygturer'],
  hearths: ['har använt sin hearthstone', ' gånger'],
  camps: ['har slagit läger', ' gånger'],
  hugs: ['har delat ut', ' kramar'],
  laughs: ['har skrattat med /lol', ' gånger'],
  waves: ['har vinkat', ' gånger'],
}

/** ", första level-upen på 3 veckor" after a long time without one. */
const idleText = (weeks: number | undefined) => (weeks ? `, första level-upen på ${weeks} veckor` : '')

function deathText(e: GuildEvent) {
  const [once, many] = DEATHS[e.death ?? ''] ?? ['dog', 'dog {n} gånger']
  const n = e.count ?? 1
  return (n === 1 ? once : many.replace('{n}', formatNumber(n))).replace('{foe}', e.foe ?? 'Alliance')
}

function eventText(e: GuildEvent) {
  switch (e.kind) {
    case 'level':
      return (
        <>
          nådde <b>level {e.level}</b>
          {idleText(e.idleWeeks)}
          <FirstMark e={e} />
        </>
      )
    case 'achievement':
      return (
        <>
          fick achievement{' '}
          {e.achievementId != null ? (
            <AchievementName achievement={{ id: e.achievementId, name: e.achievement ?? '', icon: e.achievementIcon }} className="feed__item feed__recipe" />
          ) : (
            <b className="feed__achievement">{e.achievement}</b>
          )}
          <FirstMark e={e} />
        </>
      )
    case 'boss':
      return (
        <>
          dödade <b className="feed__achievement">{e.boss}</b>
          {e.place && <> i {e.place}</>}
          <FirstMark e={e} />
        </>
      )
    case 'reputation':
      return (
        <>
          blev <b>{e.standing}</b> med {e.faction}
          <FirstMark e={e} />
        </>
      )
    case 'item':
      return <>fick {e.item ? <FeedItem item={e.item} /> : 'nytt gear'}</>
    case 'recipes':
      return <Recipes e={e} />
    case 'pvprank':
      return (
        <>
          nådde PvP <b>{e.rank}</b>
        </>
      )
    case 'hk':
      return (
        <>
          passerade <b>{formatNumber(e.kills ?? 0)} honorable kills</b>
        </>
      )
    case 'pet':
      return (
        <>
          tämjde {e.family ? `en ny ${e.family}` : 'en ny pet'}, <b>{e.pet}</b>
        </>
      )
    case 'death':
      return deathText(e)
    case 'worldkill': {
      const kills = `var med och dödade ${e.count === 1 ? 'en' : formatNumber(e.count ?? 1)} ${e.foe ?? 'Alliance'}`
      const died = e.died ? ` och blev dödad ${e.died === 1 ? 'en gång' : `${formatNumber(e.died)} gånger`}` : ''
      return `${kills}${died} ute i världen`
    }
    case 'weekly':
      return (
        <>
          vann vecka {e.week} i <Link to="/leaderboards">{list(e.boards ?? [], 4)}</Link>
        </>
      )
    case 'milestone': {
      const [before, after] = MILESTONE_TEXT[e.stat ?? ''] ?? ['passerade', '']
      return (
        <>
          {before}{' '}
          <b>
            {formatNumber(e.count ?? 0)}
            {after}
          </b>
        </>
      )
    }
    case 'mount':
      return e.count === 1 ? (
        <>
          skaffade sin <b>första mount</b>
        </>
      ) : (
        <>
          skaffade en ny mount och har nu <b>{formatNumber(e.count ?? 0)}</b>
        </>
      )
    case 'lead':
      return (
        <>
          tog över förstaplatsen i <Link to="/leaderboards">{e.board}</Link>
          {e.over && (
            <>
              {' '}
              från <Who e={{ ...e.over, link: !!e.over.link }} />
            </>
          )}
        </>
      )
    case 'joined':
      return 'gick med i guilden'
    case 'left':
      return 'lämnade guilden'
  }
}

/**
 * What a line is grouped by, within one day: a member's level-ups, a member's new gear, and members who killed the
 * same boss, got the same achievement, joined or left. Null for events that always get their own line. Honorary members
 * don't share lines with others: they play elsewhere, so it would read as if they did it together.
 */
function groupKey(e: GuildEvent) {
  switch (e.kind) {
    case 'level':
    case 'item':
      return `${e.kind}-${e.slug}`
    case 'boss':
      return `boss-${e.boss}${e.honorary ? `-${e.slug}` : ''}`
    case 'achievement':
      return `achievement-${e.achievement}${e.honorary ? `-${e.slug}` : ''}`
    case 'joined':
    case 'left':
      return e.kind
    default:
      return null
  }
}

/** Events that belong together (groupKey) and happened the same day, in the order of each group's newest event. */
function groupEvents(events: GuildEvent[]): GuildEvent[][] {
  const groups = new Map<string, GuildEvent[]>()
  events.forEach((e, i) => {
    const what = groupKey(e)
    const key = what ? `${stockholmDay(e.t)}-${what}` : `single-${i}`
    const group = groups.get(key)
    if (group) group.push(e)
    else groups.set(key, [e])
  })
  return [...groups.values()]
}

/** One line for a group from groupEvents, newest event first. */
function eventLine(group: GuildEvent[], short: boolean): Line {
  const e = group[0]
  const line = { key: eventKey(e), t: e.t, dayOnly: e.kind === 'level' || group.length > 1, levelUp: e.kind === 'level' }
  const who = <Who e={e} short={short} />
  if (group.length === 1) return { ...line, who, text: eventText(e) }

  if (e.kind === 'level') {
    const levels = group.map((g) => g.level ?? 0)
    return {
      ...line,
      who,
      text: (
        <>
          gick från level {Math.min(...levels) - 1} till <b>level {Math.max(...levels)}</b>
          {idleText(group.find((g) => g.idleWeeks)?.idleWeeks)}
          {group.map((g) => (
            <FirstMark key={g.level} e={g}>
              först i guilden till level {g.level}
            </FirstMark>
          ))}
        </>
      ),
    }
  }
  if (e.kind === 'item')
    return {
      ...line,
      who,
      text: (
        <>
          fick nytt gear: <NodeList nodes={group.map((g) => (g.item ? <FeedItem item={g.item} /> : 'okänt item'))} />
        </>
      ),
    }

  // Several members did the same thing: in the order they did it, so the first in the guild comes first.
  const members = [...group].sort((a, b) => a.t - b.t || Number(!!b.first) - Number(!!a.first))
  const first = members.find((g) => g.first)
  return {
    ...line,
    who: <NodeList nodes={members.map((g) => <Who e={g} />)} max={4} />,
    text: (
      <>
        {eventText({ ...e, first: undefined })}
        {first && <FirstMark e={first}>{fullName(first.name, first.surname)} först i guilden</FirstMark>}
      </>
    ),
  }
}

/**
 * Fixed at build time; the browser updates the relative times after loading. Every row shows calendar days
 * ("i dag", "i går"), so rows with an exact time don't read differently from level-ups; the exact time is in the tooltip.
 */
function useNow(builtAt: number) {
  const [now, setNow] = useState(builtAt)
  useEffect(() => {
    setNow(Date.now())
    const id = setInterval(() => setNow(Date.now()), 60_000)
    return () => clearInterval(id)
  }, [])
  return now
}

const weight = (c: Catch) => `${c.weight!.toLocaleString('en-GB')} lb`

function eventKey(e: GuildEvent) {
  const what = e.level ?? e.achievement ?? e.boss ?? e.faction ?? e.item?.id ?? e.profession ?? e.rank ?? e.kills ?? e.pet ?? e.week ?? e.death ?? e.stat ?? e.board ?? ''
  return `${e.kind}-${e.slug}-${e.t}-${what}`
}

/** Fishing lines: records and weekly winners, and with `slug` every catch of that member's. */
function fishLines(members: RosterMember[], builtAt: number, slug?: string): Line[] {
  const since = builtAt - WINDOW
  const member = (c: Catch) => findMember(c.character, members)
  const mine = (c: Catch) => !slug || member(c)?.slug === slug
  const who = (c: Catch) => {
    const m = member(c)
    return m ? <Who e={{ ...m, link: true }} short={!!slug} /> : <span className="feed__who">{c.character}</span>
  }
  const records = new Set(recordCatches(catches).map((c) => c.id))
  const shown = slug ? catches : catches.filter((c) => records.has(c.id))
  const out: Line[] = shown
    .filter((c) => mine(c) && catchTime(c) >= since)
    .map((c) => ({
      key: `fish-${c.id}`,
      t: catchTime(c),
      who: who(c),
      text: records.has(c.id) ? (
        <>
          satte nytt fiskrekord: <Link to="/fishing">{c.fish}</Link> ({weight(c)})
        </>
      ) : (
        <>
          fångade <Link to="/fishing">{c.fish}</Link>
          {c.weight != null && <> ({weight(c)})</>}
        </>
      ),
    }))
  // A week's winner is known when it's over: shown from Monday 00:00 after it.
  const thisWeek = weekOf(today(new Date(builtAt))).key
  for (const w of weeklyWinners(catches)) {
    if (w.week.key >= thisWeek || !mine(w.winner)) continue
    const t = stockholmTime(w.week.end, '23:59') + 60_000
    if (t < since) continue
    out.push({
      key: `fishweek-${w.week.key}`,
      t,
      who: who(w.winner),
      text: (
        <>
          vann fiskeveckan {w.week.week}: <Link to="/fishing">{w.winner.fish}</Link> ({weight(w.winner)})
        </>
      ),
    })
  }
  return out
}

/** Level-ups that have gone "Ding!" since the page was loaded, per feed (`id` on Row). */
const dinged = new Set<string>()
/** Below the sticky header and above the bottom fifth of the window, where people look. */
const DING_AREA = '-64px 0px -20% 0px'

/** One line. A level-up goes "Ding!" in gold when it's scrolled into view, once per page load. */
function Row({ line: l, now, id }: { line: Line; now: number; id: string }) {
  const ref = useRef<HTMLLIElement>(null)
  // Not all of it (1): rounding can keep the share just below that.
  const inView = useInView(ref, 0.95, DING_AREA)
  const [before] = useState(() => dinged.has(id))
  const ding = inView && !!l.levelUp && !before
  useEffect(() => {
    if (ding) dinged.add(id)
  }, [ding, id])
  return (
    <li ref={ref} className={ding ? 'is-ding' : undefined}>
      <span className="feed__text">
        {l.who} {l.text}
      </span>
      {ding && (
        <span className="feed__ding" aria-hidden="true">
          Ding!
        </span>
      )}
      <time dateTime={new Date(l.t).toISOString()} title={l.dayOnly ? formatDate(l.t) : formatDateTime(l.t)} suppressHydrationWarning>
        {dayAgo(l.t, now)}
      </time>
    </li>
  )
}

export function GuildFeed({ events, members, builtAt, slug }: { events: GuildEvent[]; members: RosterMember[]; builtAt: number; slug?: string }) {
  const [all, setAll] = useState(false)
  const now = useNow(builtAt)

  const lines = [
    ...groupEvents(events.filter((e) => !slug || e.slug === slug)).map((g) => eventLine(g, !!slug)),
    ...fishLines(members, builtAt, slug),
  ]
    .sort((a, b) => b.t - a.t) // stable: events keep buildFeed's order (higher level first) on equal times
    .slice(0, slug ? undefined : MAX_LINES)
  const short = lines.slice(0, SHOWN)

  return (
    <section>
      {!slug && (
        <div className="section-head">
          <h2>Senaste i guilden</h2>
        </div>
      )}
      {lines.length === 0 ? (
        <p className="muted">
          {slug ? 'Inget har hänt de senaste 30 dagarna.' : 'Inget har hänt de senaste 30 dagarna. Level-ups och achievements dyker upp här.'}
        </p>
      ) : (
        <>
          <ul className="feed">
            {(all ? lines : short).map((l) => (
              <Row key={l.key} line={l} now={now} id={`${slug ?? ''}:${l.key}`} />
            ))}
          </ul>
          {lines.length > short.length && (
            <button type="button" className="link-button" onClick={() => setAll((v) => !v)}>
              {all ? 'Visa färre' : `Visa alla ${lines.length}`}
            </button>
          )}
        </>
      )}
    </section>
  )
}
