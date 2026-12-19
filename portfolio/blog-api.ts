// Dev-only API behind the blog editor (#/write).
// It only exists while `npm run dev` is running on your machine, so the
// deployed site has no way to write anything. Publishing = git push.
import fs from 'node:fs/promises'
import path from 'node:path'
import type { IncomingMessage, ServerResponse } from 'node:http'
import type { Plugin } from 'vite'

const ROOT = import.meta.dirname
const POSTS = path.join(ROOT, 'posts')
const ASSETS = path.join(ROOT, 'public', 'blog')
const SLUG = /^[a-z0-9][a-z0-9-]{0,80}$/
const MAX_BYTES = 100 * 1024 * 1024

function readBody(req: IncomingMessage): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = []
    let size = 0
    req.on('data', (c: Buffer) => {
      size += c.length
      if (size > MAX_BYTES) { reject(new Error('file too large (100 MB max)')); req.destroy(); return }
      chunks.push(c)
    })
    req.on('end', () => resolve(Buffer.concat(chunks)))
    req.on('error', reject)
  })
}

function send(res: ServerResponse, status: number, body: unknown) {
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json')
  res.end(JSON.stringify(body))
}

function cleanName(name: string) {
  const base = path.basename(name).toLowerCase().replace(/[^a-z0-9._-]+/g, '-').replace(/^-+|-+$/g, '')
  return base && !base.startsWith('.') ? base : `file-${Date.now()}`
}

async function exists(p: string) {
  try { await fs.access(p); return true } catch { return false }
}

export function blogApi(): Plugin {
  return {
    name: 'blog-dev-api',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use('/__blog', async (req, res) => {
        try {
          // The editor always sends this header. A page on another site can't
          // send it without a CORS preflight, which the dev server refuses.
          if (req.headers['x-blog-editor'] !== '1') return send(res, 403, { error: 'forbidden' })

          const url = new URL(req.url ?? '/', 'http://localhost')
          const [, kind, slug] = url.pathname.split('/')

          if (kind === 'posts' && !slug && req.method === 'GET') {
            await fs.mkdir(POSTS, { recursive: true })
            const files = (await fs.readdir(POSTS)).filter((f) => f.endsWith('.md'))
            const posts = await Promise.all(files.map(async (f) => ({ slug: f.slice(0, -3), raw: await fs.readFile(path.join(POSTS, f), 'utf8') })))
            return send(res, 200, posts)
          }

          if (!slug || !SLUG.test(slug)) return send(res, 400, { error: 'bad slug: use lowercase letters, numbers and dashes' })
          const file = path.join(POSTS, `${slug}.md`)

          if (kind === 'posts' && req.method === 'PUT') {
            await fs.mkdir(POSTS, { recursive: true })
            await fs.writeFile(file, (await readBody(req)).toString('utf8'))
            return send(res, 200, { ok: true })
          }

          if (kind === 'posts' && req.method === 'DELETE') {
            await fs.rm(file, { force: true })
            await fs.rm(path.join(ASSETS, slug), { recursive: true, force: true })
            return send(res, 200, { ok: true })
          }

          if (kind === 'upload' && req.method === 'POST') {
            const dir = path.join(ASSETS, slug)
            await fs.mkdir(dir, { recursive: true })
            let name = cleanName(url.searchParams.get('name') ?? '')
            const ext = path.extname(name)
            const stem = name.slice(0, name.length - ext.length)
            for (let i = 1; await exists(path.join(dir, name)); i++) name = `${stem}-${i}${ext}`
            await fs.writeFile(path.join(dir, name), await readBody(req))
            return send(res, 200, { name })
          }

          send(res, 404, { error: 'not found' })
        } catch (e) {
          send(res, 500, { error: e instanceof Error ? e.message : String(e) })
        }
      })
    },
  }
}
