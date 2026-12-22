import { useEffect, useId, useLayoutEffect, useRef, useState, type PointerEvent, type ReactNode, type RefObject } from 'react'
import { createPortal } from 'react-dom'

/**
 * Hover/focus/tap state for something that shows a game-style tooltip.
 * Spread `props` on the trigger (a button), pass `ref` to it, and render <FloatingTooltip> when `open`.
 */
export function useTooltip<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  const [open, setOpen] = useState(false)
  const id = useId()
  // A tap fires emulated mouseenter and focus before click. Those would open the tooltip and the click
  // would close it again, so a tap needed two presses. Hover counts only for a real mouse; a tap toggles.
  const touch = useRef(false)
  const isMouse = (e: PointerEvent) => e.pointerType === 'mouse'

  // Touch has no mouseleave, and iOS doesn't focus buttons on tap (so no blur): close on a tap elsewhere.
  useEffect(() => {
    if (!open) return
    const outside = (e: globalThis.PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', outside)
    return () => document.removeEventListener('pointerdown', outside)
  }, [open])

  const props = {
    onPointerDown: (e: PointerEvent) => (touch.current = !isMouse(e)),
    onPointerEnter: (e: PointerEvent) => isMouse(e) && setOpen(true),
    onPointerLeave: (e: PointerEvent) => isMouse(e) && setOpen(false),
    onFocus: () => !touch.current && setOpen(true),
    onBlur: () => setOpen(false),
    onClick: () => {
      if (touch.current) setOpen((o) => !o)
      touch.current = false
    },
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
    // The box grows when its details have loaded.
    const resized = new ResizeObserver(place)
    if (tip.current) resized.observe(tip.current)
    window.addEventListener('scroll', place, { passive: true, capture: true })
    window.addEventListener('resize', place)
    return () => {
      resized.disconnect()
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
