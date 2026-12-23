/**
 * The member whose figure is on its way from the front page's group photo to their paper doll.
 * GroupPhoto sets it when a figure is clicked; PaperDoll takes over the figure and plays its intro around the landing.
 * Both ends share the view transition name "figure" (styles.css), and the browser animates between them.
 */
let flying: string | null = null

export function takeOff(slug: string, img: HTMLImageElement | null) {
  // Without view transitions, or with reduced motion, the page just changes.
  if (!img || !('startViewTransition' in document) || matchMedia('(prefers-reduced-motion: reduce)').matches) return
  img.style.viewTransitionName = 'figure'
  flying = slug
}

export const isArriving = (slug: string) => flying === slug

export function land() {
  flying = null
}
