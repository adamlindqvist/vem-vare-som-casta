import { useEffect, useRef, useState } from 'react'
import type { CharacterModel } from '../lib/types'

/**
 * Wowhead's 3D model viewer (ZamModelViewer, WebGL), drawing the character from files the data run
 * saved under public/modelviewer/ (src/server/modelviewer.ts). The race model alone is about 30 MB (13 MB gzipped by Pages),
 * so nothing is downloaded until the visitor asks for it.
 */
const base = () => `${import.meta.env.BASE_URL}modelviewer/classicplus/`

let viewerScript: Promise<void> | null = null
function loadViewerScript() {
  viewerScript ??= (async () => {
    const w = window as any
    if (!w.jQuery) {
      const { default: jQuery } = await import('jquery')
      w.jQuery = w.$ = jQuery
    }
    // What the viewer expects from Wowhead's own pages.
    w.WH ??= {}
    w.WH.debug ??= () => {}
    w.WH.defaultAnimation ??= 'Stand'
    w.WH.WebP ??= { getImageExtension: () => '.webp' }
    await new Promise<void>((resolve, reject) => {
      const s = Object.assign(document.createElement('script'), { src: `${base()}viewer/viewer.min.js`, onload: () => resolve(), onerror: reject })
      document.head.append(s)
    })
  })().catch((e) => {
    viewerScript = null
    throw e
  })
  return viewerScript
}

export function ModelViewer({ model, onError }: { model: CharacterModel; onError: () => void }) {
  const el = useRef<HTMLDivElement>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let viewer: any = null
    let cancelled = false
    loadViewerScript()
      .then(() => {
        const node = el.current
        if (cancelled || !node) return
        const w = window as any
        viewer = new w.ZamModelViewer({
          type: 2,
          contentPath: new URL(base(), location.href).href,
          container: w.jQuery(node),
          aspect: node.clientWidth / node.clientHeight,
          hd: false,
          items: model.items,
          models: { id: model.modelId, type: 16 },
          charCustomization: { options: model.customizations },
        })
        setLoading(false)
      })
      .catch(() => !cancelled && onError())
    const node = el.current
    return () => {
      cancelled = true
      viewer?.destroy?.()
      if (node) node.innerHTML = ''
    }
  }, [model, onError])

  return (
    <div className="doll__model" aria-label="3D-modell av karaktären. Dra för att vrida, scrolla för att zooma.">
      {/* The viewer owns this element's children; React never renders into it. */}
      <div className="doll__model-canvas" ref={el} />
      {loading && <span className="doll__model-status">Laddar 3D-modellen…</span>}
    </div>
  )
}
