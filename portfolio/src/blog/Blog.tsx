import { useEffect, useMemo, useRef, useState, type MouseEvent } from 'react'
import { assetUrl, fmtDate, posts, type Post } from './posts'
import { parseCsv, renderMarkdown } from './markdown'

const CSV_ROW_LIMIT = 500

async function fillCsv(el: HTMLElement, signal: AbortSignal) {
  const url = el.dataset.csv!
  try {
    const res = await fetch(url, { signal })
    if (!res.ok) throw new Error(`${res.status}`)
    const rows = parseCsv(await res.text(), url.toLowerCase().endsWith('.tsv') ? '\t' : ',')
    if (signal.aborted) return
    const [head = [], ...body] = rows
    const table = document.createElement('table')
    const thead = table.createTHead().insertRow()
    head.forEach((h) => { const th = document.createElement('th'); th.textContent = h; thead.appendChild(th) })
    const tbody = table.createTBody()
    body.slice(0, CSV_ROW_LIMIT).forEach((r) => {
      const tr = tbody.insertRow()
      r.forEach((c) => { const td = tr.insertCell(); td.textContent = c; if (c.trim() !== '' && !isNaN(Number(c))) td.className = 'num' })
    })
    el.replaceChildren(table)
    const note = document.createElement('div')
    note.className = 'csv-note'
    note.textContent = `${body.length} rows × ${head.length} columns${body.length > CSV_ROW_LIMIT ? ` · showing first ${CSV_ROW_LIMIT}` : ''}`
    el.appendChild(note)
  } catch (e) {
    if (!signal.aborted) el.textContent = `couldn't load ${url} (${e instanceof Error ? e.message : e})`
  }
}

/** Rendered Markdown. CSV embeds are fetched and turned into tables after render. */
export function Prose({ md, slug }: { md: string; slug: string }) {
  const html = useMemo(() => renderMarkdown(md, slug), [md, slug])
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const ac = new AbortController()
    ref.current?.querySelectorAll<HTMLElement>('[data-csv]').forEach((el) => fillCsv(el, ac.signal))
    return () => ac.abort()
  }, [html])

  // in-page links (#heading) would otherwise be read as routes
  const onClick = (e: MouseEvent) => {
    const a = (e.target as HTMLElement).closest('a')
    const href = a?.getAttribute('href') ?? ''
    if (href.startsWith('#') && !href.startsWith('#/')) {
      e.preventDefault()
      document.getElementById(decodeURIComponent(href.slice(1)))?.scrollIntoView({ behavior: 'smooth' })
    }
  }
  return <div ref={ref} className="prose" onClick={onClick} dangerouslySetInnerHTML={{ __html: html }} />
}

const PostMeta = ({ p }: { p: Post }) => (
  <div className="post-meta mono">
    <span>{fmtDate(p.date)}</span>
    <span className="dim">·</span>
    <span>{p.minutes} min read</span>
    {p.draft && <span className="draft-badge">draft</span>}
  </div>
)

export function BlogIndex() {
  const [tag, setTag] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const tags = useMemo(() => [...new Set(posts.flatMap((p) => p.tags))].sort(), [])
  const q = query.trim().toLowerCase()
  const shown = posts.filter((p) =>
    (!tag || p.tags.includes(tag)) &&
    (!q || `${p.title} ${p.summary} ${p.tags.join(' ')} ${p.body}`.toLowerCase().includes(q)))

  return (
    <section className="section blog">
      <div className="sec-head">
        <p className="cmd mono"><span className="green">$</span> cat ~/blog/*.md | less</p>
        <h2>Writing</h2>
        <p className="sub">Notes on things I'm building, learning and breaking.</p>
      </div>

      {posts.length > 0 && (
        <div className="blog-tools">
          <input className="blog-search mono" placeholder="grep posts…" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Search posts" />
          {tags.length > 0 && (
            <div className="tags">
              <button className={`tag ${!tag ? 'on' : ''}`} onClick={() => setTag(null)}>all</button>
              {tags.map((t) => <button key={t} className={`tag ${tag === t ? 'on' : ''}`} onClick={() => setTag(tag === t ? null : t)}>#{t}</button>)}
            </div>
          )}
        </div>
      )}

      <div className="post-list">
        {shown.map((p) => (
          <a key={p.slug} href={`#/blog/${p.slug}`} className={`post-row card ${p.cover ? 'has-cover' : ''}`}>
            {p.cover && <img className="post-cover" src={assetUrl(p.slug, p.cover)} alt="" loading="lazy" />}
            <div>
              <PostMeta p={p} />
              <h3>{p.title}</h3>
              {p.summary && <p className="post-summary">{p.summary}</p>}
              {p.tags.length > 0 && <div className="tags">{p.tags.map((t) => <span key={t} className="tag">#{t}</span>)}</div>}
            </div>
          </a>
        ))}
        {posts.length === 0 && <p className="dim mono">no posts yet. first one's coming soon.</p>}
        {posts.length > 0 && shown.length === 0 && <p className="dim mono">no posts match.</p>}
      </div>
    </section>
  )
}

export function BlogPost({ slug }: { slug: string }) {
  const i = posts.findIndex((p) => p.slug === slug)
  const p = posts[i]
  useEffect(() => { if (p) document.title = `${p.title} — Ashraful Abedin` }, [p])
  if (!p) {
    return (
      <section className="section blog">
        <p className="cmd mono"><span className="red">cat: {slug}.md: No such file or directory</span></p>
        <a className="btn btn-ghost" href="#/blog">← all posts</a>
      </section>
    )
  }
  const newer = posts[i - 1], older = posts[i + 1]
  return (
    <article className="section blog post">
      <a className="back mono" href="#/blog">← cd ../blog</a>
      <header className="post-head">
        <PostMeta p={p} />
        <h1>{p.title}</h1>
        {p.summary && <p className="sub">{p.summary}</p>}
        {p.tags.length > 0 && <div className="tags">{p.tags.map((t) => <span key={t} className="tag">#{t}</span>)}</div>}
      </header>
      {p.cover && <img className="post-hero" src={assetUrl(p.slug, p.cover)} alt="" />}
      <Prose md={p.body} slug={p.slug} />
      <nav className="post-nav mono">
        {older ? <a href={`#/blog/${older.slug}`}><span className="dim">← older</span>{older.title}</a> : <span />}
        {newer ? <a className="right" href={`#/blog/${newer.slug}`}><span className="dim">newer →</span>{newer.title}</a> : <span />}
      </nav>
    </article>
  )
}
