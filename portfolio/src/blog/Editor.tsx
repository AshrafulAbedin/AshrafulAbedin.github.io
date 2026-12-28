// The blog editor (#/write). See store.ts for where it saves.
import { useCallback, useEffect, useRef, useState, type ClipboardEvent, type DragEvent, type FormEvent, type KeyboardEvent } from 'react'
import { siteRepo } from '../data'
import { Prose } from './Blog'
import { fmtDate, parse, readingMinutes, serialize, type Meta } from './posts'
import { devStore, forgetToken, githubStore, keepToken, savedToken, type Entry, type Store } from './store'

type View = 'split' | 'write' | 'preview'

// today where you are, not in UTC
const today = () => { const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10) }
const slugify = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[^\w\s-]/g, '').trim().replace(/[\s_]+/g, '-').replace(/-+/g, '-').slice(0, 80)
const blankMeta = (): Meta => ({ title: '', date: today(), tags: [], summary: '', draft: true, cover: '' })
const EMBED = /\.(png|jpe?g|gif|webp|avif|svg|pdf|csv|tsv|mp4|webm|mov|mp3|wav|ogg|m4a)$/i
const BACKUP = 'blog-editor-backup'

type Doc = { slug: string; isNew: boolean; meta: Meta; body: string }

/** On the live site: ask for a GitHub token once, then open the editor. */
export default function Editor() {
  const [store, setStore] = useState<Store | null>(() => {
    if (import.meta.env.DEV) return devStore
    const t = savedToken()
    return t ? githubStore(t) : null
  })
  if (store) return <Desk store={store} onSignOut={() => { forgetToken(); setStore(null) }} />
  return <Connect onStore={setStore} />
}

function Connect({ onStore }: { onStore(s: Store): void }) {
  const [token, setToken] = useState('')
  const [remember, setRemember] = useState(true)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const t = token.trim()
    if (!t) return
    setBusy(true); setError('')
    try {
      const s = githubStore(t)
      await s.list()
      keepToken(t, remember)
      onStore(s)
    } catch (err) { setError((err as Error).message); setBusy(false) }
  }
  return (
    <section className="section blog connect">
      <h1>Write a post</h1>
      <p className="sub">This page is for the site's owner. Posts are saved to the GitHub repo, so it needs a token that can write there.</p>
      <ol>
        <li>Open <a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noreferrer">GitHub's new token page</a>.</li>
        <li>Under Repository access, choose Only select repositories, then <b>{siteRepo.repo.split('/')[1]}</b>.</li>
        <li>Under Permissions, set <b>Contents</b> to <b>Read and write</b>. Leave the rest alone.</li>
        <li>Generate the token and paste it here.</li>
      </ol>
      <form onSubmit={submit}>
        <input className="blog-search mono" type="password" value={token} onChange={(e) => setToken(e.target.value)} placeholder="github_pat_…" aria-label="GitHub token" autoComplete="off" />
        <label><input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} /> Stay connected in this browser</label>
        <button className="btn" disabled={busy}>{busy ? 'Checking…' : 'Start writing'}</button>
        {error && <p className="red" role="alert">{error}</p>}
      </form>
    </section>
  )
}

function Desk({ store, onSignOut }: { store: Store; onSignOut(): void }) {
  const [list, setList] = useState<Entry[]>([])
  const [doc, setDoc] = useState<Doc>(() => {
    try { const b = JSON.parse(localStorage.getItem(BACKUP) ?? 'null'); if (b?.meta) return b } catch { /* ignore */ }
    return { slug: '', isNew: true, meta: blankMeta(), body: '' }
  })
  const [saved, setSaved] = useState<string | null>(null)
  const [status, setStatus] = useState('')
  const [view, setView] = useState<View>('split')
  const [busy, setBusy] = useState(false)
  const ta = useRef<HTMLTextAreaElement>(null)
  const fileInput = useRef<HTMLInputElement>(null)

  const raw = serialize(doc.meta, doc.body)
  const dirty = saved === null ? Boolean(doc.meta.title.trim() || doc.body.trim()) : raw !== saved
  const slug = doc.isNew ? slugify(doc.meta.title) : doc.slug

  const refresh = useCallback(() => store.list().then(setList).catch((e) => setStatus(`✗ ${e.message}`)), [store])
  useEffect(() => { refresh() }, [refresh])
  useEffect(() => { document.title = 'Write · blog editor' }, [])
  useEffect(() => { localStorage.setItem(BACKUP, JSON.stringify(doc)) }, [doc])
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => { if (dirty) e.preventDefault() }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])

  const flash = (s: string) => { setStatus(s); window.setTimeout(() => setStatus((c) => (c === s ? '' : c)), 6000) }
  const setMeta = (m: Partial<Meta>) => setDoc((d) => ({ ...d, meta: { ...d.meta, ...m } }))
  const setBody = (body: string) => setDoc((d) => ({ ...d, body }))

  const confirmDiscard = () => !dirty || confirm('You have unsaved changes. Discard them?')

  const openPost = (e: Entry) => {
    if (!confirmDiscard()) return
    const { meta, body } = parse(e.raw)
    setDoc({ slug: e.slug, isNew: false, meta: { ...blankMeta(), ...meta }, body })
    setSaved(e.raw)
  }

  const newPost = () => {
    if (!confirmDiscard()) return
    setDoc({ slug: '', isNew: true, meta: blankMeta(), body: '' })
    setSaved(null)
  }

  /** draft: false publishes. Leave it out to keep the post as it is. */
  const save = async (draft = doc.meta.draft) => {
    if (busy) return
    if (!doc.meta.title.trim()) return flash('✗ give the post a title first')
    if (!slug) return flash('✗ the title needs at least one letter or number')
    if (doc.isNew && list.some((p) => p.slug === slug)) return flash(`✗ a post called "${slug}" already exists — change the title`)
    const publishing = doc.meta.draft && !draft
    // the date is the day it goes public
    const meta = { ...doc.meta, draft, date: publishing || !doc.meta.date ? today() : doc.meta.date }
    const next = serialize(meta, doc.body)
    setBusy(true)
    try {
      await store.save(slug, next, draft ? 'draft' : publishing ? 'publish' : 'update')
      setDoc((d) => ({ ...d, slug, isNew: false, meta: { ...d.meta, draft, date: meta.date } }))
      setSaved(next)
      flash(draft ? '✓ draft saved' : store.live ? '✓ published. It will be on the site in about a minute' : '✓ saved as published. Commit and push to put it on the site')
      refresh()
    } catch (e) { flash(`✗ ${(e as Error).message}`) } finally { setBusy(false) }
  }

  const remove = async () => {
    if (doc.isNew || !confirm(`Delete "${doc.meta.title}"? This removes posts/${doc.slug}.md and every file in public/blog/${doc.slug}/.`)) return
    setBusy(true)
    try { await store.remove(doc.slug) } catch (e) { return flash(`✗ ${(e as Error).message}`) } finally { setBusy(false) }
    setSaved(null)
    setDoc({ slug: '', isNew: true, meta: blankMeta(), body: '' })
    flash('✓ deleted')
    refresh()
  }

  // ── text helpers ──
  /** Swap a stretch of the text the way typing does, so Ctrl+Z can bring it back. */
  const edit = (from: number, to: number, text: string, [a, b] = [text.length, text.length]) => {
    const el = ta.current
    if (!el) return setBody(doc.body.slice(0, from) + text + doc.body.slice(to))
    el.focus()
    el.setSelectionRange(from, to)
    // deprecated, but still the only way to change a textarea and keep the browser's undo history
    if (!document.execCommand('insertText', false, text)) setBody(el.value.slice(0, from) + text + el.value.slice(to))
    requestAnimationFrame(() => el.setSelectionRange(from + a, from + b))
  }
  const selection = () => {
    const el = ta.current
    return { s: el?.selectionStart ?? doc.body.length, e: el?.selectionEnd ?? doc.body.length, value: el?.value ?? doc.body }
  }
  const replaceSel = (fn: (sel: string) => { text: string; select?: [number, number] }) => {
    const { s, e, value } = selection()
    const { text, select } = fn(value.slice(s, e))
    edit(s, e, text, select)
  }
  const wrap = (before: string, after = before, placeholder = 'text') =>
    replaceSel((sel) => { const t = sel || placeholder; return { text: before + t + after, select: [before.length, before.length + t.length] } })
  const linePrefix = (prefix: string) => {
    const { s, e, value } = selection()
    const start = value.lastIndexOf('\n', s - 1) + 1
    const block = value.slice(start, e)
    const lines = block.split('\n')
    const on = lines.every((l) => l.startsWith(prefix))
    const out = lines.map((l, i) => (on ? l.slice(prefix.length) : prefix === '1. ' ? `${i + 1}. ${l}` : prefix + l)).join('\n')
    edit(start, e, out, [0, out.length])
  }
  /** Goes on its own lines after whatever is selected, and never replaces it. */
  const insertBlock = (text: string) => {
    const { e, value } = selection(), before = value.slice(0, e), after = value.slice(e)
    const lead = before === '' || before.endsWith('\n\n') ? '' : before.endsWith('\n') ? '\n' : '\n\n'
    edit(e, e, `${lead}${text}\n${after && !after.startsWith('\n') ? '\n' : ''}`)
  }

  const upload = async (files: FileList | File[]) => {
    if (!slug) return flash('✗ give the post a title first, so files have a folder')
    const arr = [...files]
    if (!arr.length) return
    setBusy(true)
    try {
      const out: string[] = []
      for (const f of arr) {
        flash(`↑ uploading ${f.name} …`)
        const name = await store.upload(slug, f)
        const label = f.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ') || 'image'
        out.push(EMBED.test(name) ? `![${label}](${name})` : `[${f.name}](${name})`)
      }
      insertBlock(out.join('\n\n'))
      flash(`✓ uploaded ${arr.length} file${arr.length > 1 ? 's' : ''} to public/blog/${slug}/`)
    } catch (e) { flash(`✗ ${(e as Error).message}`) } finally { setBusy(false) }
  }

  const onDrop = (e: DragEvent) => { if (e.dataTransfer.files.length) { e.preventDefault(); upload(e.dataTransfer.files) } }
  const onPaste = (e: ClipboardEvent) => { if (e.clipboardData.files.length) { e.preventDefault(); upload(e.clipboardData.files) } }

  const onKey = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    const mod = e.ctrlKey || e.metaKey
    if (mod && e.key.toLowerCase() === 'b') { e.preventDefault(); wrap('**') }
    else if (mod && e.key.toLowerCase() === 'i') { e.preventDefault(); wrap('*') }
    else if (mod && e.key.toLowerCase() === 'k') { e.preventDefault(); link() }
    else if (e.key === 'Tab') { e.preventDefault(); const { s, e: end } = selection(); if (s === end) edit(s, s, '  '); else linePrefix('  ') }
  }
  useEffect(() => {
    const onSave = (e: globalThis.KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); save() } }
    window.addEventListener('keydown', onSave)
    return () => window.removeEventListener('keydown', onSave)
  })

  const link = () => replaceSel((sel) => {
    const t = sel || 'link text'
    return { text: `[${t}](https://)`, select: [t.length + 3, t.length + 11] }
  })

  const tools: [string, string, () => void][] = [
    ['H2', 'Heading', () => linePrefix('## ')],
    ['H3', 'Subheading', () => linePrefix('### ')],
    ['B', 'Bold (Ctrl+B)', () => wrap('**')],
    ['I', 'Italic (Ctrl+I)', () => wrap('*')],
    ['S', 'Strikethrough', () => wrap('~~')],
    ['`', 'Inline code', () => wrap('`', '`', 'code')],
    ['{ }', 'Code block', () => replaceSel((sel) => ({ text: `\n\`\`\`python\n${sel || 'code'}\n\`\`\`\n`, select: [11, 11 + (sel || 'code').length] }))],
    ['link', 'Link (Ctrl+K)', link],
    ['embed', 'Embed an image or YouTube video from a link', () => { const { e } = selection(); edit(e, e, '![caption](https://)', [11, 19]) }],
    ['❝', 'Quote', () => linePrefix('> ')],
    ['•', 'Bullet list', () => linePrefix('- ')],
    ['1.', 'Numbered list', () => linePrefix('1. ')],
    ['☐', 'Task list', () => linePrefix('- [ ] ')],
    ['table', 'Table', () => insertBlock('| column | column |\n| --- | --- |\n| cell | cell |')],
    ['—', 'Divider', () => insertBlock('---')],
  ]

  const words = doc.body.split(/\s+/).filter(Boolean).length

  return (
    <div className="editor">
      <aside className="ed-side">
        <button className="btn btn-sm ed-new" onClick={newPost}>+ new post</button>
        <div className="ed-list">
          {list.length === 0 && <p className="dim mono small">no posts yet</p>}
          {[...list].sort((a, b) => parse(b.raw).meta.date.localeCompare(parse(a.raw).meta.date)).map((e) => {
            const m = parse(e.raw).meta
            return (
              <button key={e.slug} className={`ed-item ${!doc.isNew && doc.slug === e.slug ? 'on' : ''}`} onClick={() => openPost(e)}>
                <span>{m.title || e.slug}</span>
                <small className="mono">{m.date}{m.draft ? ' · draft' : ''}</small>
              </button>
            )
          })}
        </div>
        {store.live && <p className="small dim">Drafts stay off the site, but anyone can find them in your public repo.</p>}
        <a className="small dim" href="#/blog">View blog</a>
        {store.live && <button className="ed-del small" onClick={() => { if (confirmDiscard()) onSignOut() }}>Disconnect GitHub</button>}
      </aside>

      <div className="ed-main">
        <div className="ed-meta">
          <input className="ed-title" placeholder="Post title" value={doc.meta.title} onChange={(e) => setMeta({ title: e.target.value })} />
          <div className="ed-fields mono">
            <label>slug <code>{slug || '—'}</code>{doc.isNew ? '' : ' 🔒'}</label>
            <span>{doc.meta.draft ? 'dated the day you publish' : `published ${fmtDate(doc.meta.date)}`}</span>
            <label>tags <input placeholder="ml, cv, notes" value={doc.meta.tags.join(', ')} onChange={(e) => setMeta({ tags: e.target.value.split(',').map((t) => t.trim()).filter(Boolean) })} /></label>
            <label>cover <input placeholder="cover.png (optional)" value={doc.meta.cover} onChange={(e) => setMeta({ cover: e.target.value })} /></label>
          </div>
          <input className="ed-summary" placeholder="One-line summary shown in the post list" value={doc.meta.summary} onChange={(e) => setMeta({ summary: e.target.value })} />
        </div>

        <div className="ed-toolbar">
          {tools.map(([label, title, fn]) => <button key={title} title={title} onMouseDown={(e) => e.preventDefault()} onClick={fn} className="mono">{label}</button>)}
          <button className="mono ed-attach" title="Attach image, PDF, CSV, video… (or drag & drop / paste)" onClick={() => fileInput.current?.click()}>attach file</button>
          <input ref={fileInput} type="file" multiple hidden onChange={(e) => { if (e.target.files) upload(e.target.files); e.target.value = '' }} />
          <span className="ed-spacer" />
          <div className="ed-view">
            {(['write', 'split', 'preview'] as View[]).map((v) => <button key={v} className={`mono ${view === v ? 'on' : ''}`} onClick={() => setView(v)}>{v}</button>)}
          </div>
        </div>

        <div className={`ed-panes ${view}`}>
          {view !== 'preview' && (
            <textarea
              ref={ta}
              className="ed-text mono"
              value={doc.body}
              onChange={(e) => setBody(e.target.value)}
              onKeyDown={onKey}
              onDrop={onDrop}
              onDragOver={(e) => e.preventDefault()}
              onPaste={onPaste}
              spellCheck
              placeholder={'Write in Markdown…\n\nDrag & drop or paste images, PDFs, CSVs or videos here.\n![caption](file.pdf) embeds a PDF viewer, ![caption](data.csv) renders a table.'}
            />
          )}
          {view !== 'write' && (
            <div className="ed-preview">
              <h1 className="ed-preview-title">{doc.meta.title || <span className="dim">Untitled</span>}</h1>
              <Prose md={doc.body} slug={slug || '_'} assets={store.assets} />
            </div>
          )}
        </div>

        <div className="ed-status mono">
          <span>{words} words · {readingMinutes(doc.body)} min read</span>
          <span className={status.startsWith('✗') ? 'red' : status.startsWith('✓') ? 'green' : ''}>{status}</span>
          <span className="ed-spacer" />
          {!doc.isNew && <button className="ed-del" onClick={remove}>delete</button>}
          {!doc.isNew && <a className="dim" href={`#/blog/${doc.slug}`}>view ↗</a>}
          <span className={dirty ? 'amber' : 'dim'}>{dirty ? '● unsaved' : 'saved'}</span>
          {doc.meta.draft
            ? <button className="btn btn-sm btn-quiet" onClick={() => save()} disabled={busy}>Save draft</button>
            : <button className="btn btn-sm btn-quiet" onClick={() => save(true)} disabled={busy}>Unpublish</button>}
          <button className="btn btn-sm" onClick={() => save(false)} disabled={busy}>{doc.meta.draft ? 'Publish' : 'Update'}</button>
        </div>
      </div>
    </div>
  )
}
