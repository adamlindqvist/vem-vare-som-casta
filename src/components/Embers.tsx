import { useEffect, useRef } from 'react'

interface Ember {
  x: number
  y: number
  vx: number
  vy: number
  /** Seconds lived, and how long it lives. */
  age: number
  life: number
  size: number
  /** Offset so embers don't sway and flicker in step. */
  phase: number
  /** Sparks thrown off the title fall back down; embers from the fire keep rising. */
  spark: boolean
}

const MAX_SPARKS = 260
/** Where the burning edge is across the title, from start to end. Matches the forge keyframes in styles.css. */
const EDGE_FROM = -0.2
const EDGE_TRAVEL = 1.4

const between = (min: number, max: number) => min + Math.random() * (max - min)

function glowSprite(core: string, glow: string): HTMLCanvasElement {
  const sprite = document.createElement('canvas')
  sprite.width = sprite.height = 64
  const ctx = sprite.getContext('2d')
  if (ctx) {
    const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32)
    g.addColorStop(0, core)
    g.addColorStop(0.16, core)
    g.addColorStop(0.3, `rgb(${glow} / 0.4)`)
    g.addColorStop(1, `rgb(${glow} / 0)`)
    ctx.fillStyle = g
    ctx.fillRect(0, 0, 64, 64)
  }
  return sprite
}

/**
 * Embers rising behind the title and the group photo on the front page, stirred by the pointer.
 * While the title is being forged (.forge__heat's CSS animation) sparks fly from its burning edge.
 * Fills its positioned parent in height and the window in width. Draws nothing with reduced motion.
 */
export function Embers() {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = ref.current
    const stage = canvas?.parentElement
    const ctx = canvas?.getContext('2d')
    if (!canvas || !stage || !ctx || matchMedia('(prefers-reduced-motion: reduce)').matches) return

    const sprites = [
      glowSprite('#fff0bf', '255 160 50'),
      glowSprite('#ffc45e', '255 110 30'),
      glowSprite('#ff7a3a', '200 40 20'),
    ]
    const heat = stage.querySelector<HTMLElement>('.forge__heat')
    const forging = heat?.getAnimations?.()[0]

    let width = 0
    let height = 0
    let left = 0
    let embers: Ember[] = []

    function rise(anywhere: boolean): Ember {
      const life = between(5, 11)
      return {
        x: between(0, width),
        y: height * between(0.7, 1),
        vx: between(-8, 8),
        vy: -between(0.05, 0.12) * height,
        age: anywhere ? between(0, life) : 0,
        life,
        size: Math.random() < 0.12 ? between(9, 15) : between(4, 8),
        phase: between(0, Math.PI * 2),
        spark: false,
      }
    }

    function resize() {
      const w = document.documentElement.clientWidth
      const h = stage!.clientHeight
      if (w === width && h === height) return
      width = w
      height = h
      left = -(stage!.getBoundingClientRect().left + window.scrollX)
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5)
      canvas!.width = Math.round(w * dpr)
      canvas!.height = Math.round(h * dpr)
      canvas!.style.width = `${w}px`
      canvas!.style.height = `${h}px`
      canvas!.style.left = `${left}px`
      ctx!.setTransform(dpr, 0, 0, dpr, 0, 0)
      const count = Math.round(Math.min(90, Math.max(32, w / 14)))
      embers = Array.from({ length: count }, () => {
        const e = rise(true)
        e.y += e.vy * e.age
        return e
      })
    }

    let sparks: Ember[] = []
    /** Throws sparks off the burning edge while it crosses the title. */
    function forge(dt: number) {
      if (!heat || forging?.playState !== 'running') return
      const progress = forging.effect?.getComputedTiming().progress
      if (progress == null) return
      const edge = EDGE_FROM + EDGE_TRAVEL * progress
      const box = heat.getBoundingClientRect()
      const x = box.left + box.width * edge
      // The box is as wide as the page; only the letters throw sparks.
      const letters = document.createRange()
      letters.selectNodeContents(heat)
      const text = letters.getBoundingClientRect()
      if (x < text.left || x > text.right) return
      const top = canvas!.getBoundingClientRect().top
      const n = Math.min(Math.round(dt * 170 + Math.random()), MAX_SPARKS - sparks.length)
      for (let i = 0; i < n; i++) {
        sparks.push({
          x: x + between(-10, 10),
          y: text.top - top + text.height * between(0.1, 0.9),
          vx: between(-160, 220),
          vy: between(-320, -30),
          age: 0,
          life: between(0.6, 1.7),
          size: between(4, 10),
          phase: between(0, Math.PI * 2),
          spark: true,
        })
      }
    }

    const pointer = { x: 0, y: 0, vx: 0, vy: 0, at: 0 }
    function onPointerMove(e: PointerEvent) {
      const dt = (e.timeStamp - pointer.at) / 1000
      if (dt > 0 && dt < 0.1) {
        const clamp = (v: number) => Math.max(-900, Math.min(900, v))
        pointer.vx = clamp((e.clientX - pointer.x) / dt)
        pointer.vy = clamp((e.clientY - pointer.y) / dt)
      }
      pointer.x = e.clientX
      pointer.y = e.clientY
      pointer.at = e.timeStamp
    }

    function draw(e: Ember, dt: number, top: number) {
      e.age += dt
      if (e.spark) {
        e.vy += 420 * dt
        e.vx *= 1 - 0.9 * dt
      } else {
        // The pointer drags nearby embers along, like a hand through smoke.
        const dx = e.x - pointer.x
        const dy = e.y + top - pointer.y
        const near = 1 - Math.hypot(dx, dy) / 150
        if (near > 0) {
          e.vx += pointer.vx * near * 1.6 * dt
          e.vy += pointer.vy * near * 1.6 * dt
        }
        e.vx += (Math.sin(e.age * 1.1 + e.phase) * 16 - e.vx) * 0.9 * dt
        e.vy += (-0.085 * height - e.vy) * 0.6 * dt
      }
      e.x += e.vx * dt
      e.y += e.vy * dt
      const t = e.age / e.life
      if (t >= 1) return
      const flicker = 0.78 + 0.22 * Math.sin(e.age * 9 + e.phase)
      ctx!.globalAlpha = Math.min(1, t * 8) * (1 - t) * flicker
      // Hot when new, red as it dies.
      const sprite = sprites[t < 0.25 ? 0 : t < 0.6 ? 1 : 2]
      const size = e.size * (1 - t * 0.5) * 2
      ctx!.drawImage(sprite, e.x - size / 2, e.y - size / 2, size, size)
    }

    let frame = 0
    let last = 0
    function tick(now: number) {
      frame = requestAnimationFrame(tick)
      const dt = Math.min((now - last) / 1000, 0.05)
      last = now
      const top = canvas!.getBoundingClientRect().top
      const calm = Math.exp(-6 * dt)
      pointer.vx *= calm
      pointer.vy *= calm
      ctx!.clearRect(0, 0, width, height)
      ctx!.globalCompositeOperation = 'lighter'
      forge(dt)
      for (let i = 0; i < embers.length; i++) {
        draw(embers[i], dt, top)
        if (embers[i].age >= embers[i].life) embers[i] = rise(false)
      }
      for (const s of sparks) draw(s, dt, top)
      sparks = sparks.filter((s) => s.age < s.life)
    }

    resize()
    const resized = new ResizeObserver(resize)
    resized.observe(stage)
    resized.observe(document.body)
    // Only runs while on screen; the browser already pauses it in a hidden tab.
    const seen = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(frame)
      if (!entry.isIntersecting) return
      last = performance.now()
      frame = requestAnimationFrame(tick)
    })
    seen.observe(stage)
    window.addEventListener('pointermove', onPointerMove, { passive: true })
    return () => {
      cancelAnimationFrame(frame)
      resized.disconnect()
      seen.disconnect()
      window.removeEventListener('pointermove', onPointerMove)
    }
  }, [])

  return <canvas ref={ref} className="embers" aria-hidden="true" />
}
