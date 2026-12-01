import { Link, createFileRoute, notFound } from '@tanstack/react-router'
import { fetchCharacter, forceCharacterRefresh } from '../functions/character'
import { CharacterTabs } from '../components/CharacterTabs'
import { DataNotices } from '../components/Notices'
import { PaperDoll } from '../components/PaperDoll'
import { RefreshButton } from '../components/RefreshButton'
import { errorMessage, formatNumber, fullName, timeAgo } from '../lib/format'
import { classColor, classIcon } from '../lib/wow'

export const Route = createFileRoute('/character/$slug')({
  loader: async ({ params }) => {
    const data = await fetchCharacter({ data: params.slug })
    if (!data.character) throw notFound()
    return data as typeof data & { character: NonNullable<typeof data.character> }
  },
  head: ({ loaderData }) => ({
    meta: [{ title: loaderData ? fullName(loaderData.character.name, loaderData.character.surname) : 'Character' }],
  }),
  component: CharacterPage,
  notFoundComponent: NotFound,
  errorComponent: ({ error }) => (
    <main className="page">
      <p className="notice notice--error">Couldn't load this character: {errorMessage(error)}</p>
      <Link to="/roster">Back to the roster</Link>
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
            {c.lastLogin && <span className="badge">Last seen {timeAgo(c.lastLogin)}</span>}
          </div>
        </div>
        {!data.demo && (
          <RefreshButton fetchedAt={data.fetchedAt} onRefresh={() => forceCharacterRefresh({ data: c.slug })} />
        )}
      </header>

      <PaperDoll character={c} />
      <CharacterTabs character={c} />
    </main>
  )
}

function NotFound() {
  const { slug } = Route.useParams()
  return (
    <main className="page prose">
      <h1>Character not found</h1>
      <p>
        Blizzard's armory has no character called <strong>{slug.replace(/-/g, ' ')}</strong>. Characters show up from level 10,
        after they've logged out at least once.
      </p>
      <p>
        <Link to="/roster">Back to the roster</Link>
      </p>
    </main>
  )
}
