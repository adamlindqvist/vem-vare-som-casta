import { useId, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import { createPortal } from 'react-dom'

/**
 * Hover/focus/tap state for something that shows a game-style tooltip.
 * Spread `props` on the trigger (a button), pass `ref` to it, and render <FloatingTooltip> when `open`.
 */
export function useTooltip<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  const [open, setOpen] = useState(false)
  const id = useId()
  const props = {
    onMouseEnter: () => setOpen(true),
    onMouseLeave: () => setOpen(false),
    onFocus: () => setOpen(true),
    onBlur: () => setOpen(false),
    onClick: () => setOpen((o) => !o),
    'aria-describedby': open ? id : undefined,
  }
  return { ref, open, id, props }
}

const GAP = 10
const EDGE = 8

/**
 * The tooltip box, placed next to its anchor like the game does: to the right, else to the left,
 * else (narrow screens) below or above. Rendered in <body> so no panel can clip it.
 */
export function FloatingTooltip({ anchor, id, children }: { anchor: RefObject<HTMLElement | null>; id: string; children: ReactNode }) {
  const tip = useRef<HTMLDivElement>(null)
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null)

  useLayoutEffect(() => {
    function place() {
      const a = anchor.current?.getBoundingClientRect()
      const t = tip.current
      if (!a || !t) return
      const w = t.offsetWidth, h = t.offsetHeight
      const vw = document.documentElement.clientWidth, vh = window.innerHeight
      const clamp = (v: number, max: number) => Math.max(EDGE, Math.min(v, max - EDGE))
      let left: number, top: number
      if (a.right + GAP + w <= vw - EDGE) {
        left = a.right + GAP
        top = clamp(a.top, vh - h)
      } else if (a.left - GAP - w >= EDGE) {
        left = a.left - GAP - w
        top = clamp(a.top, vh - h)
      } else {
        left = clamp(a.left, vw - w)
        top = a.bottom + GAP + h <= vh - EDGE ? a.bottom + GAP : Math.max(EDGE, a.top - GAP - h)
      }
      setPos({ left, top })
    }
    place()
    window.addEventListener('scroll', place, { passive: true, capture: true })
    window.addEventListener('resize', place)
    return () => {
      window.removeEventListener('scroll', place, { capture: true })
      window.removeEventListener('resize', place)
    }
  }, [anchor])

  return createPortal(
    <div
      ref={tip}
      className="tooltip"
      role="tooltip"
      id={id}
      style={pos ? { left: pos.left, top: pos.top } : { left: 0, top: 0, visibility: 'hidden' }}
    >
      {children}
    </div>,
    document.body,
  )
}
