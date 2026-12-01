import { timeAgo } from '../lib/format'
import type { Meta } from '../lib/types'

export function DataNotices({ meta }: { meta: Meta }) {
  if (meta.demo)
    return (
      <p className="notice">
        Du tittar på demodata. Lägg in en Blizzard API-nyckel i <code>.env</code> för att visa den riktiga guilden (se README).
      </p>
    )
  if (meta.stale)
    return (
      <p className="notice notice--error">
        Blizzards API svarade inte vid senaste uppdateringen, så det här är data som sparades {timeAgo(meta.fetchedAt)}. Den
        uppdateras automatiskt igen inom en timme.
      </p>
    )
  return null
}
