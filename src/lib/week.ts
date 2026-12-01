/** ISO weeks (Monday to Sunday), shared by the fishing pages and the leaderboards. */
export type Week = { key: string; year: number; week: number; start: string; end: string }

const iso = (d: Date) => d.toISOString().slice(0, 10)

/** The ISO week a YYYY-MM-DD date falls in. Dates are handled as UTC so time zones can't shift them. */
export function weekOf(date: string): Week {
  const d = new Date(`${date}T00:00:00Z`)
  const day = (d.getUTCDay() + 6) % 7 // Monday = 0
  const start = new Date(d.getTime() - day * 86_400_000)
  const thursday = new Date(start.getTime() + 3 * 86_400_000)
  const year = thursday.getUTCFullYear()
  const week = Math.floor((thursday.getTime() - Date.UTC(year, 0, 1)) / (7 * 86_400_000)) + 1
  return {
    key: `${year}-W${String(week).padStart(2, '0')}`,
    year,
    week,
    start: iso(start),
    end: iso(new Date(start.getTime() + 6 * 86_400_000)),
  }
}

/** Today as YYYY-MM-DD in the guild's time zone (EU realms run on Central European time). */
export function today(now = new Date()) {
  return now.toLocaleDateString('sv-SE', { timeZone: 'Europe/Stockholm' })
}
