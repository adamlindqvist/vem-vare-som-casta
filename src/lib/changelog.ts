import { marked } from 'marked'
import { splitFrontMatter } from './news'

export type ChangelogEntry = { slug: string; title: string; date: string; link: string | null; excerpt: string; html: string }

/**
 * "Nytt på sajten": one Markdown file per change in /content/changelog, written for members (Swedish, one or two
 * sentences). Front matter: title, date (YYYY-MM-DD, defaults to the file name's), optional link to the page it's about.
 */
const files = import.meta.glob('/content/changelog/*.md', { query: '?raw', import: 'default', eager: true }) as Record<string, string>

export const changelog: ChangelogEntry[] = Object.entries(files)
  .map(([path, raw]) => {
    const slug = path.split('/').pop()!.replace(/\.md$/, '')
    const { front, body } = splitFrontMatter(raw)
    return {
      slug,
      title: front.title ?? slug,
      date: front.date ?? slug.slice(0, 10),
      link: front.link?.startsWith('/') ? front.link : null,
      excerpt: body.trim().split(/\n\s*\n/)[0].replace(/[*_`#>\[\]]/g, '').replace(/\(.*?\)/g, '').trim(),
      html: marked.parse(body.trim(), { async: false }) as string,
    }
  })
  .sort((a, b) => b.date.localeCompare(a.date) || b.slug.localeCompare(a.slug))
