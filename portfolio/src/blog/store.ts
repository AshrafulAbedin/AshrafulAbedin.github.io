// Where the editor saves. Under `npm run dev` that's the files on disk. On the live site it's
// commits to the GitHub repo, made with a token only the owner has; each publish triggers a deploy.
import { siteRepo } from '../data'

export type Entry = { slug: string; raw: string }
export type Store = {
  live: boolean
  /** Folder that uploaded files can be previewed from before the site redeploys. */
  assets?: string
  list(): Promise<Entry[]>
  save(slug: string, raw: string, note: string): Promise<void>
  remove(slug: string): Promise<void>
  upload(slug: string, file: File): Promise<string>
}

export const devStore: Store = (() => {
  const api = async <T,>(path: string, init: RequestInit = {}): Promise<T> => {
    const res = await fetch(`/__blog/${path}`, { ...init, headers: { 'X-Blog-Editor': '1' } })
    const data = await res.json()
    if (!res.ok) throw new Error(data.error ?? res.statusText)
    return data as T
  }
  return {
    live: false,
    list: () => api<Entry[]>('posts'),
    save: async (slug, raw) => { await api(`posts/${slug}`, { method: 'PUT', body: raw }) },
    remove: async (slug) => { await api(`posts/${slug}`, { method: 'DELETE' }) },
    upload: async (slug, f) => (await api<{ name: string }>(`upload/${slug}?name=${encodeURIComponent(f.name || 'pasted.png')}`, { method: 'POST', body: f })).name,
  }
})()

const { repo, branch, root } = siteRepo
const POSTS = `${root}/posts`
const ASSETS = `${root}/public/blog`
const MAX_MB = 25
const TOKEN = 'blog-token'

export const savedToken = () => {
  try { return sessionStorage.getItem(TOKEN) ?? localStorage.getItem(TOKEN) ?? '' } catch { return '' }
}
export const forgetToken = () => { sessionStorage.removeItem(TOKEN); localStorage.removeItem(TOKEN) }
export const keepToken = (t: string, remember: boolean) => { forgetToken(); (remember ? localStorage : sessionStorage).setItem(TOKEN, t) }

const toBase64 = (b: Blob) => new Promise<string>((ok, fail) => {
  const r = new FileReader()
  r.onload = () => ok(String(r.result).split(',')[1] ?? '')
  r.onerror = () => fail(new Error("couldn't read that file"))
  r.readAsDataURL(b)
})
const cleanName = (name: string) => name.toLowerCase().replace(/[^a-z0-9._-]+/g, '-').replace(/^[-.]+|-+$/g, '') || `file-${Date.now()}`

type Item = { name: string; path: string; sha: string; type: string }

export function githubStore(token: string): Store {
  const shas = new Map<string, string>() // the version of each post we last saw, so a newer one is never overwritten
  const call = async (path: string, init: RequestInit = {}) => {
    const res = await fetch(`https://api.github.com/repos/${repo}${path}`, {
      ...init, cache: 'no-store',
      headers: { Accept: 'application/vnd.github+json', Authorization: `Bearer ${token}`, ...init.headers },
    })
    if (res.ok) return res
    if (res.status === 401) throw new Error('GitHub rejected the token. It may have expired.')
    if (res.status === 403) throw new Error('this token can\'t write here. It needs "Contents: Read and write" on this repo')
    if (res.status === 409 || res.status === 422) throw new Error('this file changed on GitHub since you opened it. Copy your text, reload and try again')
    throw Object.assign(new Error(`GitHub answered ${res.status}`), { status: res.status })
  }
  const dir = async (path: string): Promise<Item[]> => {
    try { return await (await call(`/contents/${path}?ref=${branch}`)).json() }
    catch (e) { if ((e as { status?: number }).status === 404) return []; throw e }
  }
  const put = async (path: string, content: string, message: string, sha?: string): Promise<string> => {
    const res = await call(`/contents/${path}`, { method: 'PUT', body: JSON.stringify({ message, content, branch, sha }) })
    return (await res.json()).content.sha
  }
  const del = (path: string, sha: string, message: string) => call(`/contents/${path}`, { method: 'DELETE', body: JSON.stringify({ message, sha, branch }) })

  return {
    live: true,
    assets: `https://raw.githubusercontent.com/${repo}/${branch}/${ASSETS}`,
    async list() {
      await call('') // a bad token fails here instead of looking like an empty blog
      const files = (await dir(POSTS)).filter((f) => f.name.endsWith('.md'))
      return Promise.all(files.map(async (f) => {
        const slug = f.name.slice(0, -3)
        const raw = await (await call(`/contents/${f.path}?ref=${branch}`, { headers: { Accept: 'application/vnd.github.raw+json' } })).text()
        shas.set(slug, f.sha)
        return { slug, raw }
      }))
    },
    async save(slug, raw, note) {
      shas.set(slug, await put(`${POSTS}/${slug}.md`, await toBase64(new Blob([raw])), `blog: ${note} ${slug}`, shas.get(slug)))
    },
    async remove(slug) {
      // [skip ci] on the attachments, so only the final commit redeploys the site
      for (const f of await dir(`${ASSETS}/${slug}`)) if (f.type === 'file') await del(f.path, f.sha, `blog: remove ${f.name} [skip ci]`)
      const sha = shas.get(slug)
      if (sha) await del(`${POSTS}/${slug}.md`, sha, `blog: delete ${slug}`)
      shas.delete(slug)
    },
    async upload(slug, file) {
      if (file.size > MAX_MB * 1024 * 1024) throw new Error(`${file.name} is over ${MAX_MB} MB. Host it elsewhere and link to it`)
      const taken = new Set((await dir(`${ASSETS}/${slug}`)).map((f) => f.name))
      const base = cleanName(file.name || 'pasted.png')
      const dotAt = base.lastIndexOf('.'), stem = dotAt > 0 ? base.slice(0, dotAt) : base, ext = dotAt > 0 ? base.slice(dotAt) : ''
      let name = base
      for (let i = 1; taken.has(name); i++) name = `${stem}-${i}${ext}`
      await put(`${ASSETS}/${slug}/${name}`, await toBase64(file), `blog: attach ${name} to ${slug} [skip ci]`)
      return name
    },
  }
}
