// Posts are Markdown files in /posts, with assets in /public/blog/<slug>/.
export type Meta = { title: string; date: string; tags: string[]; summary: string; draft: boolean; cover: string }
export type Post = Meta & { slug: string; body: string; minutes: number }

export function parse(raw: string): { meta: Meta; body: string } {
  const meta: Meta = { title: '', date: '', tags: [], summary: '', draft: false, cover: '' }
  const m = raw.replace(/^﻿/, '').match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/)
  if (!m) return { meta, body: raw }
  for (const line of m[1].split(/\r?\n/)) {
    const i = line.indexOf(':')
    if (i < 0) continue
    const key = line.slice(0, i).trim()
    const val = line.slice(i + 1).trim().replace(/^["']|["']$/g, '')
    if (key === 'tags') meta.tags = val.replace(/^\[|\]$/g, '').split(',').map((t) => t.trim().replace(/^["']|["']$/g, '')).filter(Boolean)
    else if (key === 'draft') meta.draft = val === 'true'
    else if (key === 'title' || key === 'date' || key === 'summary' || key === 'cover') meta[key] = val
  }
  return { meta, body: raw.slice(m[0].length) }
}

const q = (s: string) => (/[:#[\]"']/.test(s) ? JSON.stringify(s) : s)

export function serialize(meta: Meta, body: string) {
  const lines = [
    '---',
    `title: ${q(meta.title)}`,
    `date: ${meta.date}`,
    `tags: [${meta.tags.join(', ')}]`,
    `summary: ${q(meta.summary)}`,
  ]
  if (meta.cover) lines.push(`cover: ${q(meta.cover)}`)
  if (meta.draft) lines.push('draft: true')
  lines.push('---', '')
  return lines.join('\n') + body.replace(/^\n+/, '')
}

export const readingMinutes = (body: string) => Math.max(1, Math.round(body.split(/\s+/).filter(Boolean).length / 220))

export const toPost = (slug: string, raw: string): Post => {
  const { meta, body } = parse(raw)
  return { ...meta, title: meta.title || slug, slug, body, minutes: readingMinutes(body) }
}

const files = import.meta.glob('../../posts/*.md', { query: '?raw', import: 'default', eager: true }) as Record<string, string>

export const posts: Post[] = Object.entries(files)
  .map(([file, raw]) => toPost(file.split('/').pop()!.replace(/\.md$/, ''), raw))
  // drafts show up while you run the dev server, never on the live site
  .filter((p) => import.meta.env.DEV || !p.draft)
  .sort((a, b) => b.date.localeCompare(a.date))

export const fmtDate = (d: string) => {
  const t = new Date(`${d}T00:00:00`)
  return isNaN(t.getTime()) ? d : t.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
}

export const assetUrl = (slug: string, href: string, assets = `${import.meta.env.BASE_URL}blog`) =>
  /^([a-z][a-z0-9+.-]*:|\/|#)/i.test(href) ? href : `${assets}/${slug}/${href.replace(/^\.\//, '')}`
