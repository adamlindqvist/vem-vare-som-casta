import { useEffect, useState } from 'react'
import { timeAgo } from '../lib/format'

/**
 * "Uppdaterad för 23 min sedan · uppdateras varje timme". The pages are built ahead of time, so the text is
 * recomputed in the browser right away and then every 30 seconds.
 */
export function UpdatedAt({ fetchedAt }: { fetchedAt: number }) {
  const [, tick] = useState(0)

  useEffect(() => {
    tick((n) => n + 1)
    const id = setInterval(() => tick((n) => n + 1), 30_000)
    return () => clearInterval(id)
  }, [])

  const exact = new Date(fetchedAt).toLocaleString('sv-SE', { dateStyle: 'medium', timeStyle: 'short' })
  return (
    <p className="updated">
      Uppdaterad{' '}
      <time dateTime={new Date(fetchedAt).toISOString()} title={exact} suppressHydrationWarning>
        {timeAgo(fetchedAt)}
      </time>{' '}
      · uppdateras varje timme
    </p>
  )
}
