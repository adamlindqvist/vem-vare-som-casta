import { timeAgo } from '../lib/format'
import type { Meta } from '../lib/types'

export function DataNotices({ meta }: { meta: Meta }) {
  if (meta.demo)
    return (
      <p className="notice">
        You're looking at demo data. Add a Blizzard API key in <code>.env</code> to show the real guild (see README).
      </p>
    )
  if (meta.stale)
    return (
      <p className="notice notice--error">
        Blizzard's API didn't respond on the last update, so this is saved data from {timeAgo(meta.fetchedAt)}. It updates again
        automatically within an hour.
      </p>
    )
  return null
}
