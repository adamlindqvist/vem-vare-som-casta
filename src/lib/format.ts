export function timeAgo(ts: number, now = Date.now()) {
  const s = Math.max(0, Math.round((now - ts) / 1000))
  if (s < 45) return 'just now'
  const m = Math.round(s / 60)
  if (m < 60) return `${m} min ago`
  const h = Math.round(m / 60)
  if (h < 24) return `${h} h ago`
  const d = Math.round(h / 24)
  if (d < 30) return `${d} ${d === 1 ? 'day' : 'days'} ago`
  return formatDate(ts)
}

export function formatDate(ts: number, locale: 'en-GB' | 'sv-SE' = 'en-GB') {
  return new Date(ts).toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric' })
}

export function formatNumber(n: number) {
  return n.toLocaleString('en-GB')
}

export function fullName(name: string, surname: string | null) {
  return surname ? `${name} ${surname}` : name
}

export function errorMessage(e: unknown) {
  return e instanceof Error ? e.message : String(e)
}
