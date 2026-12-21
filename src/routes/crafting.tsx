import { Link, createFileRoute, useNavigate } from '@tanstack/react-router'
import { useEffect, useMemo, useState } from 'react'
import { ItemTooltip } from '../components/ItemSlot'
import { FloatingTooltip, useTooltip } from '../components/Tooltip'
import { UpdatedAt } from '../components/UpdatedAt'
import { loadCrafting, loadRecipeDetails } from '../lib/data'
import { fullName } from '../lib/format'
import { classColor, classIcon, iconUrl } from '../lib/wow'
import type { CraftingData, CraftingMember, RecipeDetail } from '../lib/types'

type Search = { q?: string; p?: string }

export const Route = createFileRoute('/crafting')({
  validateSearch: (s: Record<string, unknown>): Search => ({
    q: typeof s.q === 'string' && s.q ? s.q : undefined,
    p: typeof s.p === 'string' && s.p ? s.p : undefined,
  }),
  loader: () => loadCrafting(),
  head: () => ({ meta: [{ title: 'Vem kan crafta?' }] }),
  component: Crafting,
})

function Who({ m }: { m: CraftingMember }) {
  return (
    <Link to="/character/$slug" params={{ slug: m.slug }} className="board__who" style={{ color: classColor(m.classId) }}>
      {classIcon(m.classId) && <img src={classIcon(m.classId)!} alt="" loading="lazy" />}
      {fullName(m.name, m.surname)}
    </Link>
  )
}

type CraftingRecipe = CraftingData['recipes'][number]
const QUESTION = iconUrl('inv_misc_questionmark')

/** The recipe's icon and name; hover, focus or tap shows what it makes and its reagents. */
function RecipeName({ recipe }: { recipe: CraftingRecipe }) {
  const tip = useTooltip<HTMLButtonElement>()
  return (
    <>
      <button ref={tip.ref} type="button" className="recipe-name" {...tip.props}>
        <img src={recipe.icon ?? QUESTION} alt="" loading="lazy" onError={(e) => (e.currentTarget.src = QUESTION)} />
        {recipe.name}
      </button>
      {tip.open && (
        <FloatingTooltip anchor={tip.ref} id={tip.id}>
          <RecipeTooltip recipe={recipe} />
        </FloatingTooltip>
      )}
    </>
  )
}

type Loaded = { state: 'loading' } | { state: 'done'; detail: RecipeDetail | null } | { state: 'failed' }

function RecipeTooltip({ recipe }: { recipe: CraftingRecipe }) {
  const [loaded, setLoaded] = useState<Loaded>({ state: 'loading' })
  useEffect(() => {
    let live = true
    loadRecipeDetails(recipe.profession).then(
      (all) => live && setLoaded({ state: 'done', detail: all?.[recipe.id] ?? null }),
      () => live && setLoaded({ state: 'failed' }),
    )
    return () => {
      live = false
    }
  }, [recipe.profession, recipe.id])

  if (loaded.state !== 'done' || !loaded.detail) {
    return (
      <>
        <div className="tooltip__name">{recipe.name}</div>
        <div className="tooltip__grey tooltip__gap">
          {loaded.state === 'loading'
            ? 'Laddar…'
            : loaded.state === 'failed'
              ? 'Kunde inte ladda receptet. Försök igen om en stund.'
              : 'Inga detaljer om receptet än. De hämtas vid en kommande datakörning.'}
        </div>
      </>
    )
  }

  const d = loaded.detail
  return (
    <>
      {d.crafted ? (
        <ItemTooltip item={d.crafted} />
      ) : (
        <>
          <div className="tooltip__name">{recipe.name}</div>
          {d.description && <div className="tooltip__gold">{d.description}</div>}
        </>
      )}
      {d.crafted && d.quantity && d.quantity !== '1' && <div className="tooltip__grey tooltip__gap">Makes {d.quantity}</div>}
      {d.reagents.length > 0 && (
        <div className="tooltip__gap">
          <div className="tooltip__gold">Reagents:</div>
          <ul className="tooltip__reagents">
            {d.reagents.map((r) => (
              <li key={r.id}>
                <img src={r.icon ?? QUESTION} alt="" />
                {r.quantity > 1 && <span className="tooltip__count">{r.quantity}×</span>}
                {r.name}
              </li>
            ))}
          </ul>
        </div>
      )}
    </>
  )
}

const SHOWN = 200

function Crafting() {
  const data = Route.useLoaderData()
  const search = Route.useSearch()
  const navigate = useNavigate({ from: '/crafting' })
  const set = (patch: Partial<Search>) => navigate({ search: (prev) => ({ ...prev, ...patch }), replace: true, resetScroll: false })

  const matches = useMemo(() => {
    if (!data) return []
    const q = search.q?.trim().toLowerCase() ?? ''
    return data.recipes.filter((r) => (!search.p || r.profession === search.p) && (!q || r.name.toLowerCase().includes(q)))
  }, [data, search.q, search.p])

  // With a profession picked, its recipe details are loaded right away so the first hover is instant.
  useEffect(() => {
    if (search.p) loadRecipeDetails(search.p).catch(() => {})
  }, [search.p])

  if (!data) {
    return (
      <main className="page">
        <h1>Vem kan crafta?</h1>
        <p className="muted">Ingen professions-data än. Den skapas vid nästa datakörning.</p>
      </main>
    )
  }

  const listing = !!(search.q || search.p)
  const prof = data.professions.find((p) => p.name === search.p)

  return (
    <main className="page">
      <div className="page-head">
        <div>
          <h1>Vem kan crafta?</h1>
          <p className="muted">
            Sök på ett recept och se vem i guilden som kan det. {data.recipes.length.toLocaleString('sv-SE')} recept i{' '}
            {data.professions.length} professions.
          </p>
        </div>
      </div>

      <div className="toolbar">
        <label className="field field--grow">
          <span className="visually-hidden">Sök recept</span>
          <input
            className="input"
            type="search"
            placeholder="Sök recept, t.ex. Heavy Dynamite"
            value={search.q ?? ''}
            onChange={(e) => set({ q: e.target.value || undefined })}
          />
        </label>
        <label className="field">
          <span className="visually-hidden">Profession</span>
          <select className="select" value={search.p ?? ''} onChange={(e) => set({ p: e.target.value || undefined })}>
            <option value="">Alla professions</option>
            {data.professions.map((p) => (
              <option key={p.name}>{p.name}</option>
            ))}
          </select>
        </label>
      </div>

      {prof && (
        <div className="craft-prof-members">
          {prof.members.map((m) => (
            <span key={m.slug}>
              <Who m={m} /> <span className="muted">{m.skill ?? '?'}/{m.max ?? '?'}</span>
            </span>
          ))}
        </div>
      )}

      {listing ? (
        matches.length === 0 ? (
          <p className="empty">
            {search.q ? `Ingen i guilden kan ett recept som matchar "${search.q}".` : `Ingen i guilden har lärt sig något recept i ${search.p} än.`}{' '}
            <button className="button button--small" onClick={() => set({ q: undefined, p: undefined })}>
              Rensa sökningen
            </button>
          </p>
        ) : (
          <>
            <ul className="recipes">
              {matches.slice(0, SHOWN).map((r) => (
                <li key={`${r.profession}:${r.id}`}>
                  <span className="recipes__name">
                    <RecipeName recipe={r} />
                    {!search.p && <span className="recipes__prof">{r.profession}</span>}
                  </span>
                  <span className="recipes__who">
                    {r.who.map((slug) => data.members[slug] && <Who key={slug} m={data.members[slug]} />)}
                  </span>
                </li>
              ))}
            </ul>
            {matches.length > SHOWN && (
              <p className="muted">
                Visar {SHOWN} av {matches.length.toLocaleString('sv-SE')} recept. Sök mer exakt för att se resten.
              </p>
            )}
          </>
        )
      ) : (
        <div className="board-grid">
          {data.professions.map((p) => {
            const count = data.recipes.filter((r) => r.profession === p.name).length
            return (
              <section key={p.name} className="panel board craft-card">
                <h3>
                  <button type="button" className="link-button" onClick={() => set({ p: p.name })}>
                    {p.name}
                  </button>
                </h3>
                <p className="board__about">
                  {p.secondary ? 'Sekundär' : 'Primär'}
                  {count > 0 && ` · ${count.toLocaleString('sv-SE')} recept i guilden`}
                </p>
                <ol className="board__rows">
                  {p.members.map((m) => (
                    <li key={m.slug} className="board__row craft-card__row">
                      <Who m={m} />
                      <span className="board__value">
                        {m.skill ?? '?'}
                        <span className="muted">/{m.max ?? '?'}</span>
                      </span>
                    </li>
                  ))}
                </ol>
              </section>
            )
          })}
        </div>
      )}
      <UpdatedAt fetchedAt={data.fetchedAt} />
    </main>
  )
}
