import { Link, createFileRoute } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import { DataNotices } from '../components/Notices'
import { Embers } from '../components/Embers'
import { GroupPhoto } from '../components/GroupPhoto'
import { UpdatedAt } from '../components/UpdatedAt'
import { GuildFeed } from '../components/GuildFeed'
import { loadEvents, loadRoster } from '../lib/data'
import { guildConfig } from '../guild.config'
import { newsPosts } from '../lib/news'
import { changelog } from '../lib/changelog'
import { errorMessage, formatDate } from '../lib/format'
import { CLASSES, classColor, classIcon } from '../lib/wow'

export const Route = createFileRoute('/')({
  loader: async () => {
    const [roster, feed] = await Promise.all([loadRoster(), loadEvents().catch(() => ({ events: [] }))])
    return { ...roster, events: feed.events, builtAt: Date.now() }
  },
  component: Home,
  errorComponent: HomeWithoutRoster,
})

function Hero({ name, faction, ruleset }: { name: string; faction: string; ruleset: string }) {
  return (
    <section className="hero">
      <div className="forge">
        <h1 className="hero__name">{name}</h1>
        {/* The same text white-hot, only seen where the burning edge passes during the intro. */}
        <span className="hero__name forge__heat" aria-hidden="true">
          {name}
        </span>
      </div>
      <p className="hero__tagline">{guildConfig.tagline}</p>
      <div className="hero__badges">
        <span className={`badge ${faction === 'Alliance' ? 'badge--alliance' : 'badge--horde'}`}>{faction}</span>
        <span className="badge">{ruleset} ruleset</span>
        <span className="badge">{guildConfig.region}</span>
      </div>
      <div className="hero__actions">
        <Link to="/roster" className="button button--primary">
          Se rostern
        </Link>
        {guildConfig.discordInvite && (
          <a href={guildConfig.discordInvite} className="button">
            Gå med i vår Discord
          </a>
        )}
      </div>
    </section>
  )
}

function News() {
  return (
    <section>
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
              <time dateTime={p.date}>{formatDate(Date.parse(p.date))}</time>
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

/** Teaser of the three newest "Nytt på sajten" entries. */
function WhatsNew() {
  if (changelog.length === 0) return null
  return (
    <section>
      <div className="section-head">
        <h2>Nytt på sajten</h2>
        <Link to="/nytt">Visa allt nytt</Link>
      </div>
      <ul className="news-list">
        {changelog.slice(0, 3).map((e) => (
          <li className="news-item" key={e.slug}>
            <time dateTime={e.date}>{formatDate(Date.parse(e.date))}</time>
            <h3>{e.link ? <Link to={e.link as never}>{e.title}</Link> : e.title}</h3>
            <p>{e.excerpt}</p>
          </li>
        ))}
      </ul>
    </section>
  )
}

/** The intro plays once per page load, not every time someone comes back to the front page from another page. */
let introPlayed = false

function Home() {
  const data = Route.useLoaderData()
  const [intro] = useState(() => !introPlayed)
  useEffect(() => {
    introPlayed = true
  }, [])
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
      <div className={`stage${intro ? ' stage--intro' : ''}`}>
        <Embers />
        <Hero name={guild.name} faction={guild.faction ?? guildConfig.faction} ruleset={guild.ruleset ?? guildConfig.ruleset} />
        <GroupPhoto members={members} />
      </div>
      <div className="home-grid">
        <div className="home-main">
          <GuildFeed events={data.events} members={members} builtAt={data.builtAt} />
          <News />
        </div>
        <div className="home-side">
          <section>
            <div className="section-head">
              <h2>Våra klasser</h2>
              <Link to="/roster">Roster</Link>
            </div>
            <p className="summary-line">
              {members.length} medlemmar{atCap > 0 && `, ${atCap} på level 60`}.
            </p>
            <div className="composition" role="img" aria-label="Medlemmar per klass">
              {counts.map((c) => (
                <span key={c.id} style={{ width: `${(c.n / members.length) * 100}%`, background: classColor(c.id) }} />
              ))}
            </div>
            <ul className="composition-legend">
              {counts.map((c) => (
                <li key={c.id}>
                  {classIcon(c.id) && <img src={classIcon(c.id)!} alt="" />}
                  <span style={{ color: classColor(c.id) }}>{CLASSES[c.id]?.name ?? 'Övrigt'}</span>
                  <b>{c.n}</b>
                </li>
              ))}
            </ul>
            {!data.demo && <UpdatedAt fetchedAt={data.fetchedAt} />}
          </section>
          <WhatsNew />
        </div>
      </div>
    </main>
  )
}

function HomeWithoutRoster({ error }: { error: unknown }) {
  return (
    <main className="page">
      <p className="notice notice--error">Kunde inte ladda rostern: {errorMessage(error)}</p>
      <Hero name={guildConfig.name} faction={guildConfig.faction} ruleset={guildConfig.ruleset} />
      <News />
    </main>
  )
}
