import { Link, createFileRoute } from '@tanstack/react-router'
import { changelog } from '../lib/changelog'
import { formatDate } from '../lib/format'

export const Route = createFileRoute('/nytt')({
  head: () => ({ meta: [{ title: 'Nytt på sajten' }] }),
  component: Changelog,
})

function Changelog() {
  return (
    <main className="page">
      <div className="page-head">
        <div>
          <h1>Nytt på sajten</h1>
          <p className="muted">Det som har byggts på sajten, nyast först.</p>
        </div>
      </div>
      {changelog.length === 0 ? (
        <p className="muted">Inget nytt än.</p>
      ) : (
        <ul className="changelog">
          {changelog.map((e) => (
            <li className="changelog__item" key={e.slug}>
              <time dateTime={e.date}>{formatDate(Date.parse(e.date))}</time>
              <div>
                <h3>{e.title}</h3>
                <div className="changelog__text" dangerouslySetInnerHTML={{ __html: e.html }} />
                {e.link && (
                  // Links are plain paths from the Markdown files, so the router can't check them at compile time.
                  <Link to={e.link as never} className="changelog__link">
                    Gå dit
                  </Link>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </main>
  )
}
