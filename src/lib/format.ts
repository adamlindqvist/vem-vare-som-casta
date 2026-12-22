export function timeAgo(ts: number, now = Date.now()) {
  const s = Math.max(0, Math.round((now - ts) / 1000))
  if (s < 45) return 'nyss'
  const m = Math.round(s / 60)
  if (m < 60) return `för ${m} min sedan`
  const h = Math.round(m / 60)
  if (h < 24) return `för ${h} tim sedan`
  const d = Math.round(h / 24)
  if (d < 30) return `för ${d} ${d === 1 ? 'dag' : 'dagar'} sedan`
  return formatDate(ts)
}

/**
 * Every date and time on the site is shown in Swedish time, the guild's time zone. The pages are built on a
 * server in UTC and the browser doesn't redo attributes such as `title`, so the zone must be fixed, not local.
 */
export const TIME_ZONE = 'Europe/Stockholm'

/** The calendar day in Swedish time, YYYY-MM-DD. */
export const stockholmDay = (ts: number) => new Date(ts).toLocaleDateString('sv-SE', { timeZone: TIME_ZONE })

/** A wall-clock date and time in Swedish time ("2026-12-01", "21:14") as a timestamp. */
export function stockholmTime(date: string, time: string) {
  const asUtc = Date.parse(`${date}T${time}:00Z`)
  const offset = (t: number) => Date.parse(new Date(t).toLocaleString('sv-SE', { timeZone: TIME_ZONE }).replace(' ', 'T') + 'Z') - t
  const guess = asUtc - offset(asUtc)
  return asUtc - offset(guess)
}

/** Like timeAgo, but to the day only, for times that are known to the day and not the hour. */
export function dayAgo(ts: number, now = Date.now()) {
  const d = Math.round((Date.parse(stockholmDay(now)) - Date.parse(stockholmDay(ts))) / 86_400_000)
  if (d <= 0) return 'i dag'
  if (d === 1) return 'i går'
  if (d < 30) return `för ${d} dagar sedan`
  return formatDate(ts)
}

export function formatDate(ts: number) {
  return new Date(ts).toLocaleDateString('sv-SE', { day: 'numeric', month: 'short', year: 'numeric', timeZone: TIME_ZONE })
}

export function formatDateTime(ts: number) {
  return new Date(ts).toLocaleString('sv-SE', { dateStyle: 'medium', timeStyle: 'short', timeZone: TIME_ZONE })
}

export function formatNumber(n: number) {
  return n.toLocaleString('sv-SE')
}

export function fullName(name: string, surname: string | null) {
  return surname ? `${name} ${surname}` : name
}

export function errorMessage(e: unknown) {
  return e instanceof Error ? e.message : String(e)
}
