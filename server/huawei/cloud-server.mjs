/**
 * Production Huawei Cloud HTTP Server (ECS / CCE / CodeArts Deploy)
 * Serves:
 *  - Built Vite SPA (`dist/`)
 *  - Existing `/api/*` endpoints (`handleProductApi`)
 *  - Huawei Cloud Dual-Track `/api/huawei/*` & `/mcp` endpoints (`handleHuaweiApi`)
 */
import http from 'node:http'
import { createReadStream, existsSync, statSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { handleProductApi } from '../product-api.mjs'
import { handleHuaweiApi } from './api-router.mjs'

const rootDir = fileURLToPath(new URL('../../', import.meta.url))
const distDir = path.join(rootDir, 'dist')
const port = Number(process.env.PORT || 8080)
const host = process.env.HOST || '0.0.0.0'

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.wasm': 'application/wasm',
  '.glb': 'model/gltf-binary',
}

function serveStatic(req, res) {
  const urlPath = decodeURIComponent((req.url || '/').split('?')[0])
  const safePath = path.normalize(urlPath).replace(/^(\.\.[/\\])+/, '')
  let filePath = path.join(distDir, safePath === '/' ? 'index.html' : safePath)

  if (!filePath.startsWith(distDir) || !existsSync(filePath) || statSync(filePath).isDirectory()) {
    filePath = path.join(distDir, 'index.html')
  }
  if (!existsSync(filePath)) {
    res.writeHead(503, { 'Content-Type': 'text/plain; charset=utf-8' })
    res.end('dist/ not built yet. Run `npm run build` first.')
    return
  }

  const ext = path.extname(filePath).toLowerCase()
  res.writeHead(200, {
    'Content-Type': MIME[ext] || 'application/octet-stream',
    'Cache-Control': ext === '.html' ? 'no-cache' : 'public, max-age=31536000, immutable',
  })
  createReadStream(filePath).pipe(res)
}

const server = http.createServer(async (req, res) => {
  try {
    if (await handleHuaweiApi(req, res)) return
    if (await handleProductApi(req, res)) return
    serveStatic(req, res)
  } catch (error) {
    if (!res.writableEnded) {
      res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' })
      res.end(JSON.stringify({ error: String(error?.message || 'Internal Server Error') }))
    }
  }
})

server.listen(port, host, () => {
  console.log(`[Smart Accessible Travel · Huawei ICT Edition] Listening on http://${host}:${port}`)
  console.log(`  - Demo UI:        http://${host}:${port}/`)
  console.log(`  - Huawei Status:  http://${host}:${port}/api/huawei/status`)
  console.log(`  - MCP Endpoint:   http://${host}:${port}/mcp`)
})
