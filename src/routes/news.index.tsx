import { Link, createFileRoute } from '@tanstack/react-router'
import { newsPosts } from '../lib/news'
import { formatDate } from '../lib/format'

export const Route = createFileRoute('/news/')({
  head: () => ({ meta: [{ title: 'Nyheter' }] }),
  component: () => (
    <main className="page" lang="sv">
      <div className="page-head">
        <h1>Nyheter</h1>
      </div>
      <ul className="news-list prose">
        {newsPosts.map((p) => (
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
    </main>
  ),
})
