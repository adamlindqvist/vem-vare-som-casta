import { createServer, type Server } from 'node:http'
import { createReadStream, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import type { AddressInfo } from 'node:net'
import { chromium } from 'playwright'
import type { CharacterModel } from '../lib/types'

/**
 * Saves the files Wowhead's 3D model viewer needs, so the static site can serve them itself.
 *
 * Wowhead's file server (wow.zamimg.com) doesn't allow other sites to fetch from it in the browser,
 * and GitHub Pages can't forward requests. So each data run opens the viewer in headless Chromium
 * (Playwright) for every character whose model changed, behind a local server that fetches each
 * file the viewer asks for from Wowhead and saves it under public/modelviewer/. The site then points
 * the viewer there (src/components/ModelViewer.tsx). Race models and textures are shared, so later
 * characters mostly reuse saved files.
 *
 * public/modelviewer/captured.json maps each model (as JSON) to the files it used; a model whose
 * files are all on disk is skipped. Without Chromium (`npx playwright install chromium-headless-shell`)
 * nothing new is saved, and those characters show the static render instead.
 */

export const VIEWER_ENV = 'classicplus'
const UPSTREAM = 'https://wow.zamimg.com/modelviewer/'
const VIEWER_SCRIPT = `${VIEWER_ENV}/viewer/viewer.min.js`
/** The viewer is done when no file has been requested for this long. */
const IDLE_MS = 2500
const MODEL_TIMEOUT_MS = 90_000

type Captured = Record<string, string[]>

/**
 * The viewer adds a stylesheet from wow.zamimg.com to the page, which would make every visitor's
 * browser call Wowhead. Its one rule (.unselectable) is in src/styles.css instead.
 */
const WOWHEAD_CSS = `$("head").append('<link rel="stylesheet" href="//wow.zamimg.com/modelviewer/viewer/viewer.css" type="text/css" />')`
function withoutWowheadCss(script: Buffer) {
  const text = script.toString('utf8')
  if (!text.includes(WOWHEAD_CSS)) console.warn('[model] the viewer no longer loads viewer.css the known way; check src/server/modelviewer.ts')
  return Buffer.from(text.replace(WOWHEAD_CSS, '0'))
}

const signature = (m: CharacterModel) => JSON.stringify(m)

const HARNESS = `<!doctype html><meta charset="utf-8"><body style="margin:0">
<div id="v" style="width:600px;height:800px"></div>
<script src="/jquery.js"></script>
<script>window.WH = { debug() {}, defaultAnimation: 'Stand', WebP: { getImageExtension: () => '.webp' } }</script>
<script src="/mv/${VIEWER_SCRIPT}"></script>`

/** Returns the slugs whose model files are all saved. */
export async function captureModels(models: Map<string, CharacterModel>, dir = 'public/modelviewer'): Promise<Set<string>> {
  const root = resolve(dir)
  const manifestPath = join(root, 'captured.json')
  const captured: Captured = existsSync(manifestPath) ? JSON.parse(readFileSync(manifestPath, 'utf8')) : {}
  const complete = (sig: string) => !!captured[sig]?.every((f) => existsSync(join(root, f))) && existsSync(join(root, VIEWER_SCRIPT))

  const ready = new Set<string>()
  const todo = new Map<string, CharacterModel>()
  for (const [slug, m] of models) {
    if (complete(signature(m))) ready.add(slug)
    else todo.set(signature(m), m)
  }
  if (!todo.size) return ready

  // Files the current model asked for, and when the last request started or ended.
  let used = new Set<string>()
  let inflight = 0
  let lastActivity = Date.now()
  const server: Server = createServer(async (req, res) => {
    const url = new URL(req.url ?? '/', 'http://x')
    if (url.pathname === '/') return res.writeHead(200, { 'content-type': 'text/html' }).end(HARNESS)
    if (url.pathname === '/jquery.js') {
      res.writeHead(200, { 'content-type': 'text/javascript' })
      return createReadStream(resolve('node_modules/jquery/dist/jquery.min.js')).pipe(res)
    }
    const path = decodeURIComponent(url.pathname.replace(/^\/mv\//, ''))
    if (!url.pathname.startsWith('/mv/') || path.includes('..')) return res.writeHead(404).end()
    inflight++
    lastActivity = Date.now()
    try {
      const file = join(root, path)
      if (!existsSync(file)) {
        const up = await fetch(UPSTREAM + path, { signal: AbortSignal.timeout(30_000) })
        if (!up.ok) return res.writeHead(up.status).end()
        mkdirSync(dirname(file), { recursive: true })
        const body = Buffer.from(await up.arrayBuffer())
        writeFileSync(file, path === VIEWER_SCRIPT ? withoutWowheadCss(body) : body)
      }
      used.add(path)
      res.writeHead(200).end(readFileSync(file))
    } catch (e) {
      console.warn(`[model] ${path}: ${(e as Error).message}`)
      res.writeHead(502).end()
    } finally {
      inflight--
      lastActivity = Date.now()
    }
  })
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r))
  const origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`

  let browser
  try {
    // SwiftShader gives headless Chromium WebGL without a GPU.
    browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
  } catch (e) {
    server.close()
    console.warn(`[model] could not start Chromium; 3D models are not updated. Run: npx playwright install chromium-headless-shell\n${(e as Error).message.split('\n')[0]}`)
    return ready
  }

  try {
    const page = await browser.newPage({ viewport: { width: 600, height: 800 } })
    page.on('pageerror', (e) => console.warn(`[model] viewer error: ${e.message}`))
    for (const [sig, m] of todo) {
      used = new Set([VIEWER_SCRIPT])
      try {
        await page.goto(origin)
        await page.evaluate(
          ({ m, contentPath }) => {
            const w = window as any
            w.viewer = new w.ZamModelViewer({
              type: 2,
              contentPath,
              container: w.jQuery('#v'),
              aspect: 600 / 800,
              hd: false,
              items: m.items,
              models: { id: m.modelId, type: 16 },
              charCustomization: { options: m.customizations },
            })
          },
          { m, contentPath: `${origin}/mv/${VIEWER_ENV}/` },
        )
        const start = Date.now()
        lastActivity = Date.now()
        while (inflight > 0 || Date.now() - lastActivity < IDLE_MS) {
          if (Date.now() - start > MODEL_TIMEOUT_MS) throw new Error('timed out')
          await new Promise((r) => setTimeout(r, 200))
        }
        if (used.size < 3) throw new Error('the viewer asked for no model files')
        captured[sig] = [...used].sort()
      } catch (e) {
        console.warn(`[model] model ${m.modelId} with ${m.items.length} items: ${(e as Error).message}`)
      }
    }
  } finally {
    await browser.close()
    server.close()
  }

  mkdirSync(root, { recursive: true })
  writeFileSync(manifestPath, JSON.stringify(captured))
  for (const [slug, m] of models) if (complete(signature(m))) ready.add(slug)
  console.log(`[model] opened the viewer for ${todo.size} new or changed models; ${ready.size} of ${models.size} characters have a 3D model`)
  return ready
}
