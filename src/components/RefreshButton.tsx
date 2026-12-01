import { useEffect, useState } from 'react'
import { useRouter } from '@tanstack/react-router'
import { timeAgo } from '../lib/format'
import type { RefreshResult } from '../lib/types'

/** Shows how old the data is and fetches fresh data from Blizzard on demand. */
export function RefreshButton({ fetchedAt, onRefresh }: { fetchedAt: number; onRefresh: () => Promise<RefreshResult> }) {
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)
  const [, tick] = useState(0)

  useEffect(() => {
    const id = setInterval(() => tick((n) => n + 1), 30_000)
    return () => clearInterval(id)
  }, [])

  async function refresh() {
    setBusy(true)
    setMsg(null)
    try {
      const res = await onRefresh()
      if (res.ok) await router.invalidate()
      else {
        const mins = Math.ceil(res.retryInSeconds / 60)
        setMsg(`This was just updated. You can refresh again in ${mins} ${mins === 1 ? 'minute' : 'minutes'}.`)
      }
    } catch {
      setMsg("Couldn't reach Blizzard's API. Try again in a minute.")
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="refresh">
      <span>Updated {timeAgo(fetchedAt)}</span>
      <button className="button button--small" onClick={refresh} disabled={busy}>
        {busy ? 'Refreshing…' : 'Refresh'}
      </button>
      {msg && (
        <span className="refresh__msg" role="status">
          {msg}
        </span>
      )}
    </div>
  )
}
