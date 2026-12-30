import { Link, createFileRoute, notFound } from '@tanstack/react-router'
import { Lost } from '../components/Lost'
import { CharacterSections } from '../components/CharacterSections'
import { DataNotices } from '../components/Notices'
import { RaceScene } from '../components/RaceScene'
import { UpdatedAt } from '../components/UpdatedAt'
import { GuildFeed } from '../components/GuildFeed'
import { loadCharacter, loadEvents, loadRoster, loadTalents } from '../lib/data'
import { errorMessage, formatNumber, fullName, timeAgo } from '../lib/format'
import { classColor, classIcon } from '../lib/wow'

export const Route = createFileRoute('/character/$slug')({
  loader: async ({ params }) => {
    const data = await loadCharacter(params.slug)
    if (!data?.character) throw notFound()
    // The feed and roster (for matching fishing catches) only add the character's own feed; the page works without them.
    const [talentLayout, feed, members] = await Promise.all([
      data.character.talents ? loadTalents(data.character.classId).catch(() => null) : null,
      loadEvents().catch(() => ({ events: [] })),
      loadRoster().then((r) => r.members, () => []),
    ])
    const events = feed.events.filter((e) => e.slug === data.character!.slug)
    return { ...data, character: data.character, talentLayout, events, members, builtAt: Date.now() }
  },
  head: ({ loaderData }) => ({
    meta: [{ title: loaderData ? fullName(loaderData.character.name, loaderData.character.surname) : 'Karaktär' }],
  }),
  component: CharacterPage,
  notFoundComponent: NotFound,
  errorComponent: ({ error }) => (
    <main className="page">
      <p className="notice notice--error">Kunde inte ladda karaktären: {errorMessage(error)}</p>
      <Link to="/roster">Tillbaka till rostern</Link>
    </main>
  ),
})

function CharacterPage() {
  const data = Route.useLoaderData()
  const c = data.character
  const portrait = c.media.avatar ?? classIcon(c.classId)

  return (
    <main className="page">
      <RaceScene key={c.raceName} raceName={c.raceName} />
      <DataNotices meta={data} />
      <header className="char-head">
        {portrait && <img className="char-head__portrait" src={portrait} alt="" />}
        <div className="char-head__text">
          {c.title && <div className="char-head__title">{c.title}</div>}
          <h1 style={{ color: classColor(c.classId) }}>{fullName(c.name, c.surname)}</h1>
          <p className="char-head__line">
            Level {c.level} {c.raceName} {c.className}
            {c.guild && (
              <>
                {', '}
                {c.honorary ? (
                  <span>&lt;{c.guild}&gt;</span>
                ) : (
                  <Link to="/roster" className="char-head__guild">
                    &lt;{c.guild}&gt;
                  </Link>
                )}
              </>
            )}
          </p>
          <div className="char-head__facts">
            {c.honorary && <span className="badge badge--honorary">Hedersmedlem</span>}
            {c.faction && <span className={`badge ${c.faction === 'Alliance' ? 'badge--alliance' : 'badge--horde'}`}>{c.faction}</span>}
            {c.ruleset && <span className="badge">{c.ruleset}</span>}
            {c.itemLevel != null && <span className="badge">Item level {c.itemLevel}</span>}
            {!!c.achievementPoints && <span className="badge">{formatNumber(c.achievementPoints)} achievement points</span>}
            {c.lastLogin && <span className="badge">Senast online {timeAgo(c.lastLogin)}</span>}
          </div>
        </div>
        {!data.demo && <UpdatedAt fetchedAt={data.fetchedAt} />}
      </header>

      <CharacterSections
        character={c}
        talentLayout={data.talentLayout}
        feed={<GuildFeed events={data.events} members={data.members} builtAt={data.builtAt} slug={c.slug} />}
      />
    </main>
  )
}

function NotFound() {
  const { slug } = Route.useParams()
  return (
    <Lost>
      <p>
        Karaktären finns inte. Det finns ingen sida för <strong>{slug.replace(/-/g, ' ')}</strong>. Bara guildmedlemmar och hedersmedlemmar får en sida.
        Nya medlemmar dyker upp inom en timme, när de har nått level 10 och loggat ut minst en gång.
      </p>
      <p>
        <Link to="/roster">Tillbaka till rostern</Link>
      </p>
    </Lost>
  )
}
