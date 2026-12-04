import { Link, createFileRoute } from '@tanstack/react-router'
import { useEffect, useMemo, useState } from 'react'
import { loadRoster } from '../lib/data'
import { fullName } from '../lib/format'
import { catchFileContent, catchFileName, githubNewFileUrl, parseChatLine, today, weightFromName, type Catch } from '../lib/fishing'
import { guildConfig } from '../guild.config'
import type { RosterMember } from '../lib/types'

/** The addon's "/cfish register" link fills the form through these. */
type Search = { character?: string; fish?: string; weight?: string; date?: string; time?: string; zone?: string }
const KEYS = ['character', 'fish', 'weight', 'date', 'time', 'zone'] as const

export const Route = createFileRoute('/fishing/register')({
  validateSearch: (s: Record<string, unknown>): Search =>
    Object.fromEntries(KEYS.flatMap((k) => (typeof s[k] === 'string' || typeof s[k] === 'number' ? [[k, String(s[k])]] : []))),
  loader: () => loadRoster().then((r) => r.members, () => [] as RosterMember[]),
  head: () => ({ meta: [{ title: 'Register a catch' }] }),
  component: Register,
})

type Form = Record<(typeof KEYS)[number], string>
const empty: Form = { character: '', fish: '', weight: '', date: '', time: '', zone: '' }

function Register() {
  const members = Route.useLoaderData()
  const search = Route.useSearch()
  const [form, setForm] = useState<Form>(empty)
  const [paste, setPaste] = useState('')
  const [pasteNote, setPasteNote] = useState<string | null>(null)
  const [touched, setTouched] = useState(false)

  // The page is built ahead of time, so today's date and the addon's link values are filled in after load.
  useEffect(() => {
    setForm((f) => ({ ...f, date: today(), ...Object.fromEntries(Object.entries(search).filter(([, v]) => v)) }))
  }, [search])

  const set = (patch: Partial<Form>) => setForm((f) => ({ ...f, ...patch }))

  const onPaste = (text: string) => {
    setPaste(text)
    if (!text.trim()) return setPasteNote(null)
    const found = parseChatLine(text)
    const patch = Object.fromEntries(
      Object.entries(found).flatMap(([k, v]) => (v == null || v === '' ? [] : [[k, String(v)]])),
    ) as Partial<Form>
    set(patch)
    setPasteNote(
      found.fish
        ? `Filled in ${Object.keys(patch).length} fields from the chat line. Check them below.`
        : "Couldn't find a catch in that line. Copy the whole Casta Fishing message, or fill in the fields below.",
    )
  }

  const weight = form.weight.trim() ? Number(form.weight.replace(',', '.')) : null
  const errors = {
    character: !form.character.trim() ? 'Enter who caught the fish.' : null,
    fish: !form.fish.trim() ? 'Enter the fish.' : null,
    weight: weight != null && !(weight > 0) ? 'Weight must be a number of pounds above 0, or empty.' : null,
    date: !/^\d{4}-\d{2}-\d{2}$/.test(form.date) ? 'Pick the date of the catch.' : null,
  }
  const valid = !Object.values(errors).some(Boolean)

  const entry: Omit<Catch, 'id'> = useMemo(
    () => ({
      character: form.character.trim(),
      fish: form.fish.trim(),
      weight: weight ?? weightFromName(form.fish),
      date: form.date,
      time: /^\d{1,2}:\d{2}$/.test(form.time) ? form.time.padStart(5, '0') : null,
      zone: form.zone.trim() || null,
    }),
    [form, weight],
  )

  const err = (k: keyof typeof errors) => touched && errors[k] && <span className="field__error">{errors[k]}</span>

  return (
    <main className="page">
      <div className="page-head">
        <div>
          <h1>Register a catch</h1>
          <p className="muted">
            Add a catch to the <Link to="/fishing">fishing board</Link>.
          </p>
        </div>
      </div>

      <div className="register-grid">
        <form
          className="register-form"
          onSubmit={(e) => {
            e.preventDefault()
            setTouched(true)
            if (valid) window.open(githubNewFileUrl(entry), '_blank', 'noopener')
          }}
          noValidate
        >
          <label className="field">
            <span>Paste from guild chat (optional)</span>
            <textarea
              className="textarea"
              rows={2}
              placeholder="[Börje]: [Casta Fishing] caught [15 Pound Mud Snapper] (15 lb) in Stranglethorn Vale on 2026-12-01 21:14"
              value={paste}
              onChange={(e) => onPaste(e.target.value)}
            />
            {pasteNote && <span className="field__hint">{pasteNote}</span>}
          </label>

          <label className="field">
            <span>Character</span>
            <input className="input" list="register-members" value={form.character} onChange={(e) => set({ character: e.target.value })} />
            <datalist id="register-members">
              {members.map((m) => (
                <option key={m.slug} value={fullName(m.name, m.surname)} />
              ))}
            </datalist>
            {err('character')}
          </label>

          <label className="field">
            <span>Fish</span>
            <input
              className="input"
              placeholder="15 Pound Mud Snapper"
              value={form.fish}
              onChange={(e) => {
                const fish = e.target.value
                const w = weightFromName(fish)
                set({ fish, ...(w != null && !form.weight ? { weight: String(w) } : {}) })
              }}
            />
            {err('fish')}
          </label>

          <div className="register-row">
            <label className="field">
              <span>Weight in pounds</span>
              <input className="input" inputMode="decimal" value={form.weight} onChange={(e) => set({ weight: e.target.value })} />
              {err('weight')}
            </label>
            <label className="field">
              <span>Date</span>
              <input className="input" type="date" value={form.date} onChange={(e) => set({ date: e.target.value })} />
              {err('date')}
            </label>
            <label className="field">
              <span>Time (optional)</span>
              <input className="input" type="time" value={form.time} onChange={(e) => set({ time: e.target.value })} />
            </label>
          </div>

          <label className="field">
            <span>Zone (optional)</span>
            <input className="input" placeholder="Stranglethorn Vale" value={form.zone} onChange={(e) => set({ zone: e.target.value })} />
          </label>

          <div>
            <button className="button button--primary" type="submit">
              Save on GitHub
            </button>
          </div>
        </form>

        <aside className="panel register-help">
          <h3>How saving works</h3>
          <p>
            The site has no server, so catches are saved as small files in the guild's GitHub repository. <b>Save on GitHub</b> opens
            GitHub with the file filled in. Choose <b>Commit changes</b>, and the fishing board updates a few minutes later.
          </p>
          <p>
            Without write access to <code>{guildConfig.github.repo}</code>, GitHub offers to send it as a pull request instead, and an
            officer adds it.
          </p>
          <h3>The file</h3>
          <p className="muted register-help__file">content/catches/{valid ? catchFileName(entry) : '…'}</p>
          <pre className="register-help__json">{valid ? catchFileContent(entry) : 'Fill in the form to see the file.'}</pre>
        </aside>
      </div>
    </main>
  )
}
