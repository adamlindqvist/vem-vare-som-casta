import { Link, createFileRoute, notFound } from '@tanstack/react-router'
import { Lost } from '../components/Lost'
import { CharacterSections } from '../components/CharacterSections'
import { DataNotices } from '../components/Notices'
import { UpdatedAt } from '../components/UpdatedAt'
import { loadCharacter, loadTalents } from '../lib/data'
import { errorMessage, formatNumber, fullName, timeAgo } from '../lib/format'
import { classColor, classIcon } from '../lib/wow'

export const Route = createFileRoute('/character/$slug')({
  loader: async ({ params }) => {
    const data = await loadCharacter(params.slug)
    if (!data?.character) throw notFound()
    const talentLayout = data.character.talents ? await loadTalents(data.character.classId).catch(() => null) : null
    return { ...data, character: data.character, talentLayout }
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
                <Link to="/roster" className="char-head__guild">
                  &lt;{c.guild}&gt;
                </Link>
              </>
            )}
          </p>
          <div className="char-head__facts">
            {c.faction && <span className={`badge ${c.faction === 'Alliance' ? 'badge--alliance' : 'badge--horde'}`}>{c.faction}</span>}
            {c.ruleset && <span className="badge">{c.ruleset}</span>}
            {c.itemLevel != null && <span className="badge">Item level {c.itemLevel}</span>}
            {c.achievementPoints != null && <span className="badge">{formatNumber(c.achievementPoints)} achievement points</span>}
            {c.lastLogin && <span className="badge">Senast online {timeAgo(c.lastLogin)}</span>}
          </div>
        </div>
        {!data.demo && <UpdatedAt fetchedAt={data.fetchedAt} />}
      </header>

      <CharacterSections character={c} talentLayout={data.talentLayout} />
    </main>
  )
}

function NotFound() {
  const { slug } = Route.useParams()
  return (
    <Lost>
      <p>
        Karaktären finns inte. Det finns ingen sida för <strong>{slug.replace(/-/g, ' ')}</strong>. Bara guildmedlemmar får en sida.
        Nya medlemmar dyker upp inom en timme, när de har nått level 10 och loggat ut minst en gång.
      </p>
      <p>
        <Link to="/roster">Tillbaka till rostern</Link>
      </p>
    </Lost>
  )
}
