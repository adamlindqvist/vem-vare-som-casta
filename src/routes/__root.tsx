/// <reference types="vite/client" />
import { HeadContent, Link, Outlet, Scripts, createRootRoute } from '@tanstack/react-router'
import type { ReactNode } from 'react'
import { Crest } from '../components/Crest'
import { Lost } from '../components/Lost'
import { guildConfig } from '../guild.config'
import css from '../styles.css?url'

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: 'utf-8' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1' },
      { title: guildConfig.name },
      { name: 'description', content: guildConfig.tagline },
      { name: 'theme-color', content: '#0a0d13' },
    ],
    links: [
      { rel: 'stylesheet', href: css },
      { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
      { rel: 'preconnect', href: 'https://fonts.gstatic.com', crossOrigin: 'anonymous' },
      {
        rel: 'stylesheet',
        href: 'https://fonts.googleapis.com/css2?family=Alegreya+Sans:ital,wght@0,400;0,500;0,700;1,400&family=Cinzel:wght@600;700&display=swap',
      },
      { rel: 'icon', href: `${import.meta.env.BASE_URL}favicon.svg`, type: 'image/svg+xml' },
    ],
  }),
  shellComponent: Shell,
  component: Layout,
  notFoundComponent: () => (
    <Lost>
      <p>
        Den här sidan finns inte. Gå tillbaka till <Link to="/roster">rostern</Link> eller <Link to="/">startsidan</Link>.
      </p>
    </Lost>
  ),
})

function Shell({ children }: { children: ReactNode }) {
  return (
    <html lang="sv">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  )
}

function Layout() {
  return (
    <>
      <header className="site-header">
        <div className="site-header__inner">
          <Link to="/" className="brand">
            <Crest />
            <span>{guildConfig.name}</span>
          </Link>
          <nav className="nav" aria-label="Huvudmeny">
            <Link to="/roster">Roster</Link>
            <Link to="/leaderboards">Topplistor</Link>
            <Link to="/crafting">Crafting</Link>
            <Link to="/fishing">Fishing</Link>
            <Link to="/news">Nyheter</Link>
          </nav>
        </div>
      </header>
      <Outlet />
      <footer className="site-footer">
        <div className="site-footer__inner">
          <span>
            {guildConfig.name}, {guildConfig.faction} på WoW: Forever {guildConfig.region}
          </span>
          <span>
            <Link to="/nytt">Nytt på sajten</Link> · Karaktärsdata från Blizzards API.{' '}
            {guildConfig.discordInvite && <a href={guildConfig.discordInvite}>Gå med i vår Discord</a>}
          </span>
        </div>
      </footer>
    </>
  )
}
