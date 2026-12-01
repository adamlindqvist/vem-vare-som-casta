/**
 * Serves the built site (dist/client) the way GitHub Pages does: plain files, folder/index.html,
 * and 404.html for anything else. No server code runs, so this shows what visitors will get.
 *
 *   npm run build && npm run preview          → http://localhost:3000
 *   BASE_PATH=/guild npm run build && BASE_PATH=/guild npm run preview → http://localhost:3000/guild/
 */
import { createServer } from 'node:http'
import { readFile, stat } from 'node:fs/promises'
import { extname, join, normalize } from 'node:path'

const root = 'dist/client'
const port = Number(process.env.PORT) || 3000
const base = `/${(process.env.BASE_PATH ?? '').replace(/^\/+|\/+$/g, '')}/`.replace('//', '/')
const types = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.txt': 'text/plain', '.xml': 'application/xml',
}

async function file(path) {
  try {
    const s = await stat(path)
    if (s.isFile()) return path
    if (s.isDirectory()) return file(join(path, 'index.html'))
  } catch {}
  return null
}

createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost')
  let pathname = decodeURIComponent(url.pathname)
  // Like Pages: /roster → /roster/ when it's a folder.
  if (pathname.startsWith(base) && !pathname.endsWith('/') && !extname(pathname)) {
    const dir = await stat(join(root, normalize(pathname.slice(base.length)))).catch(() => null)
    if (dir?.isDirectory()) {
      res.writeHead(301, { Location: encodeURI(pathname + '/') + url.search }).end()
      return
    }
  }
  const found = pathname.startsWith(base) ? await file(join(root, normalize(pathname.slice(base.length)))) : null
  const path = found ?? join(root, '404.html')
  res.writeHead(found ? 200 : 404, { 'Content-Type': types[extname(path)] ?? 'application/octet-stream' })
  res.end(await readFile(path))
}).listen(port, () => console.log(`Static site on http://localhost:${port}${base}`))
