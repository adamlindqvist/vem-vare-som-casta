import { useEffect, useState } from 'react'
import { ItemTooltip } from './ItemSlot'
import { FloatingTooltip, useTooltip } from './Tooltip'
import { loadRecipeDetails } from '../lib/data'
import { iconUrl } from '../lib/wow'
import type { RecipeDetail } from '../lib/types'

const QUESTION = iconUrl('inv_misc_questionmark')

/** What a recipe tooltip needs; `icon` once the data run has fetched the recipe's details. */
export type RecipeRef = { id: number; name: string; profession: string; icon?: string | null }

/**
 * The recipe's icon and name; hover, focus or tap shows what it makes and its reagents
 * (public/data/recipes/<profession>.json, src/server/recipes.ts). Used on /crafting and in the feed.
 */
export function RecipeName({ recipe, className = 'recipe-name' }: { recipe: RecipeRef; className?: string }) {
  const tip = useTooltip<HTMLButtonElement>()
  return (
    <>
      <button ref={tip.ref} type="button" className={className} {...tip.props}>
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

function RecipeTooltip({ recipe }: { recipe: RecipeRef }) {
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
