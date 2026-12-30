import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { defineConfig, loadEnv } from 'vite'
import { tanstackStart } from '@tanstack/react-start/plugin/vite'
import viteReact from '@vitejs/plugin-react'

export default defineConfig(({ mode }) => {
  // Make everything in .env available to server code via process.env (Vite only exposes VITE_* by default).
  Object.assign(process.env, { ...loadEnv(mode, process.cwd(), ''), ...process.env })

  // Where the site is served from. GitHub Pages without a custom domain: /<repo>/ (set by the deploy workflow).
  const base = `/${(process.env.BASE_PATH ?? '').replace(/^\/+|\/+$/g, '')}/`.replace('//', '/')

  // Every page is listed here with its plain (unencoded) path, which is the folder name GitHub Pages looks up.
  // Members without saved data yet get no page; their roster link falls through to 404.html.
  const newsPages = readdirSync('content/news').filter((f) => f.endsWith('.md')).map((f) => f.slice(0, -3))
  const roster: { members: { slug: string }[]; honorary: { slug: string }[] } = existsSync('public/data/roster.json')
    ? JSON.parse(readFileSync('public/data/roster.json', 'utf8'))
    : { members: [], honorary: [] }
  const members = [...roster.members, ...roster.honorary].map((m) => m.slug)
  const characterPages = members.filter((slug) => existsSync(`public/data/character/${slug}.json`))

  return {
    base,
    plugins: [
      tanstackStart({
        router: { basepath: base },
        // The whole site is built as static HTML for GitHub Pages; there is no server.
        // No link crawling: it finds links percent-encoded (b%C3%B6rje) and would write those as folder names.
        prerender: { enabled: true, crawlLinks: false, failOnError: true },
        pages: [
          { path: '/' },
          { path: '/roster' },
          { path: '/news' },
          { path: '/nytt' },
          { path: '/leaderboards' },
          { path: '/firsts' },
          { path: '/crafting' },
          { path: '/fishing' },
          { path: '/fishing/register' },
          ...newsPages.map((slug) => ({ path: `/news/${slug}` })),
          ...characterPages.map((slug) => ({ path: `/character/${slug}` })),
        ],
        // GitHub Pages serves 404.html for unknown paths. It's the app shell, so the router
        // shows the right "not found" page in the browser.
        spa: { enabled: true, maskPath: '/?shell', prerender: { outputPath: '/404' } },
      }),
      viteReact(),
    ],
  }
})
