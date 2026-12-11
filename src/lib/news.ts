import { marked } from 'marked'

export type NewsPost = { slug: string; title: string; date: string; author: string | null; excerpt: string; html: string }

/**
 * News posts are Markdown files in /content/news. Add a file, commit, deploy.
 * File name becomes the URL: content/news/2026-12-01-raid-night.md → /news/2026-12-01-raid-night
 */
const files = import.meta.glob('/content/news/*.md', { query: '?raw', import: 'default', eager: true }) as Record<string, string>

/** Splits a Markdown file into its front matter (simple `key: value` lines between ---) and body. */
export function splitFrontMatter(raw: string): { front: Record<string, string>; body: string } {
  const match = raw.match(/^---\s*\n([\s\S]*?)\n---\s*\n?([\s\S]*)$/)
  const front: Record<string, string> = {}
  for (const line of (match?.[1] ?? '').split('\n')) {
    const i = line.indexOf(':')
    if (i > 0) front[line.slice(0, i).trim()] = line.slice(i + 1).trim().replace(/^["']|["']$/g, '')
  }
  return { front, body: match?.[2] ?? raw }
}

function parse(path: string, raw: string): NewsPost {
  const slug = path.split('/').pop()!.replace(/\.md$/, '')
  const { front, body } = splitFrontMatter(raw)
  const firstPara = body.split(/\n\s*\n/).find((p) => p.trim() && !p.trim().startsWith('#')) ?? ''
  return {
    slug,
    title: front.title ?? slug,
    date: front.date ?? slug.slice(0, 10),
    author: front.author ?? null,
    excerpt: front.excerpt ?? firstPara.replace(/[*_`#>\[\]]/g, '').replace(/\(.*?\)/g, '').trim().slice(0, 220),
    html: marked.parse(body, { async: false }) as string,
  }
}

export const newsPosts: NewsPost[] = Object.entries(files)
  .map(([path, raw]) => parse(path, raw))
  .sort((a, b) => b.date.localeCompare(a.date))

export function getPost(slug: string) {
  return newsPosts.find((p) => p.slug === slug) ?? null
}
