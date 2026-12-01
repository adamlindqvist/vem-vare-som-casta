import { Link, createFileRoute } from '@tanstack/react-router'
import { DataNotices } from '../components/Notices'
import { GroupPhoto } from '../components/GroupPhoto'
import { UpdatedAt } from '../components/UpdatedAt'
import { loadRoster } from '../lib/data'
import { guildConfig } from '../guild.config'
import { newsPosts } from '../lib/news'
import { errorMessage, formatDate } from '../lib/format'
import { CLASSES, classColor, classIcon } from '../lib/wow'

export const Route = createFileRoute('/')({
  loader: () => loadRoster(),
  component: Home,
  errorComponent: HomeWithoutRoster,
})

function Hero({ name, faction, ruleset }: { name: string; faction: string; ruleset: string }) {
  return (
    <section className="hero">
      <h1 className="hero__name">{name}</h1>
      <p className="hero__tagline">{guildConfig.tagline}</p>
      <div className="hero__badges">
        <span className={`badge ${faction === 'Alliance' ? 'badge--alliance' : 'badge--horde'}`}>{faction}</span>
        <span className="badge">{ruleset} ruleset</span>
        <span className="badge">{guildConfig.region}</span>
      </div>
      <div className="hero__actions">
        <Link to="/roster" className="button button--primary">
          See the roster
        </Link>
        {guildConfig.discordInvite && (
          <a href={guildConfig.discordInvite} className="button">
            Join our Discord
          </a>
        )}
      </div>
    </section>
  )
}

function News() {
  return (
    <section lang="sv">
      <div className="section-head">
        <h2>Nyheter</h2>
        <Link to="/news">Alla nyheter</Link>
      </div>
      {newsPosts.length === 0 ? (
        <p className="muted">Inga nyheter än.</p>
      ) : (
        <ul className="news-list">
          {newsPosts.slice(0, 3).map((p) => (
            <li className="news-item" key={p.slug}>
              <time dateTime={p.date}>{formatDate(Date.parse(p.date), 'sv-SE')}</time>
              <h3>
                <Link to="/news/$slug" params={{ slug: p.slug }}>
                  {p.title}
                </Link>
              </h3>
              <p>{p.excerpt}</p>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

function Home() {
  const data = Route.useLoaderData()
  const { members, guild } = data
  const counts = Object.entries(
    members.reduce<Record<number, number>>((acc, m) => ((acc[m.classId] = (acc[m.classId] ?? 0) + 1), acc), {}),
  )
    .map(([id, n]) => ({ id: Number(id), n }))
    .sort((a, b) => b.n - a.n)
  const atCap = members.filter((m) => m.level >= 60).length

  return (
    <main className="page">
      <DataNotices meta={data} />
      <Hero name={guild.name} faction={guild.faction ?? guildConfig.faction} ruleset={guild.ruleset ?? guildConfig.ruleset} />
      <GroupPhoto members={members} />
      <div className="home-grid">
        <News />
        <section>
          <div className="section-head">
            <h2>Our classes</h2>
            <Link to="/roster">Roster</Link>
          </div>
          <p className="summary-line">
            {members.length} members{atCap > 0 && `, ${atCap} at level 60`}.
          </p>
          <div className="composition" role="img" aria-label="Members per class">
            {counts.map((c) => (
              <span key={c.id} style={{ width: `${(c.n / members.length) * 100}%`, background: classColor(c.id) }} />
            ))}
          </div>
          <ul className="composition-legend">
            {counts.map((c) => (
              <li key={c.id}>
                {classIcon(c.id) && <img src={classIcon(c.id)!} alt="" />}
                <span style={{ color: classColor(c.id) }}>{CLASSES[c.id]?.name ?? 'Other'}</span>
                <b>{c.n}</b>
              </li>
            ))}
          </ul>
          {!data.demo && <UpdatedAt fetchedAt={data.fetchedAt} />}
        </section>
      </div>
    </main>
  )
}

function HomeWithoutRoster({ error }: { error: unknown }) {
  return (
    <main className="page">
      <p className="notice notice--error">Couldn't load the roster: {errorMessage(error)}</p>
      <Hero name={guildConfig.name} faction={guildConfig.faction} ruleset={guildConfig.ruleset} />
      <News />
    </main>
  )
}
