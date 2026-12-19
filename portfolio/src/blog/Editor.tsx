// The blog editor. Only bundled into `npm run dev`; the live site never ships it.
import { useCallback, useEffect, useRef, useState, type ClipboardEvent, type DragEvent, type KeyboardEvent } from 'react'
import { Prose } from './Blog'
import { parse, readingMinutes, serialize, type Meta } from './posts'

type Entry = { slug: string; raw: string }
type View = 'split' | 'write' | 'preview'

const H = { 'X-Blog-Editor': '1' }
const api = async <T,>(path: string, init: RequestInit = {}): Promise<T> => {
  const res = await fetch(`/__blog/${path}`, { ...init, headers: { ...H, ...init.headers } })
  const data = await res.json()
  if (!res.ok) throw new Error(data.error ?? res.statusText)
  return data as T
}

const today = () => new Date().toISOString().slice(0, 10)
const slugify = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[^\w\s-]/g, '').trim().replace(/[\s_]+/g, '-').replace(/-+/g, '-').slice(0, 80)
const blankMeta = (): Meta => ({ title: '', date: today(), tags: [], summary: '', draft: true, cover: '' })
const EMBED = /\.(png|jpe?g|gif|webp|avif|svg|pdf|csv|tsv|mp4|webm|mov|mp3|wav|ogg|m4a)$/i
const BACKUP = 'blog-editor-backup'

type Doc = { slug: string; isNew: boolean; meta: Meta; body: string }

export default function Editor() {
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

  const refresh = useCallback(() => api<Entry[]>('posts').then(setList).catch((e) => setStatus(`✗ ${e.message}`)), [])
  useEffect(() => { refresh() }, [refresh])
  useEffect(() => { document.title = 'write — blog editor' }, [])
  useEffect(() => { localStorage.setItem(BACKUP, JSON.stringify(doc)) }, [doc])
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => { if (dirty) e.preventDefault() }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])

  const flash = (s: string) => { setStatus(s); window.setTimeout(() => setStatus((c) => (c === s ? '' : c)), 3500) }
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

  const save = async () => {
    if (!doc.meta.title.trim()) return flash('✗ give the post a title first')
    if (!slug) return flash('✗ the title needs at least one letter or number')
    if (doc.isNew && list.some((p) => p.slug === slug)) return flash(`✗ a post called "${slug}" already exists — change the title`)
    setBusy(true)
    try {
      await api(`posts/${slug}`, { method: 'PUT', body: raw })
      setDoc((d) => ({ ...d, slug, isNew: false }))
      setSaved(raw)
      flash(`✓ saved posts/${slug}.md`)
      refresh()
    } catch (e) { flash(`✗ ${(e as Error).message}`) } finally { setBusy(false) }
  }

  const remove = async () => {
    if (doc.isNew || !confirm(`Delete "${doc.meta.title}"? This removes posts/${doc.slug}.md and every file in public/blog/${doc.slug}/.`)) return
    await api(`posts/${doc.slug}`, { method: 'DELETE' })
    setSaved(null)
    setDoc({ slug: '', isNew: true, meta: blankMeta(), body: '' })
    flash('✓ deleted')
    refresh()
  }

  // ── text helpers ──
  const replaceSel = (fn: (sel: string) => { text: string; select?: [number, number] }) => {
    const el = ta.current!
    const { selectionStart: s, selectionEnd: e, value } = el
    const { text, select } = fn(value.slice(s, e))
    const next = value.slice(0, s) + text + value.slice(e)
    setBody(next)
    requestAnimationFrame(() => {
      el.focus()
      const [a, b] = select ?? [text.length, text.length]
      el.setSelectionRange(s + a, s + b)
    })
  }
  const wrap = (before: string, after = before, placeholder = 'text') =>
    replaceSel((sel) => { const t = sel || placeholder; return { text: before + t + after, select: [before.length, before.length + t.length] } })
  const linePrefix = (prefix: string) => {
    const el = ta.current!
    const { selectionStart: s, selectionEnd: e, value } = el
    const start = value.lastIndexOf('\n', s - 1) + 1
    const block = value.slice(start, e)
    const lines = block.split('\n')
    const on = lines.every((l) => l.startsWith(prefix))
    const out = lines.map((l, i) => (on ? l.slice(prefix.length) : prefix === '1. ' ? `${i + 1}. ${l}` : prefix + l)).join('\n')
    setBody(value.slice(0, start) + out + value.slice(e))
    requestAnimationFrame(() => { el.focus(); el.setSelectionRange(start, start + out.length) })
  }
  const insertBlock = (text: string) =>
    replaceSel(() => {
      const before = ta.current!.value.slice(0, ta.current!.selectionStart)
      const lead = before === '' || before.endsWith('\n\n') ? '' : before.endsWith('\n') ? '\n' : '\n\n'
      return { text: `${lead}${text}\n` }
    })

  const upload = async (files: FileList | File[]) => {
    if (!slug) return flash('✗ give the post a title first, so files have a folder')
    const arr = [...files]
    if (!arr.length) return
    setBusy(true)
    try {
      const out: string[] = []
      for (const f of arr) {
        flash(`↑ uploading ${f.name} …`)
        const { name } = await api<{ name: string }>(`upload/${slug}?name=${encodeURIComponent(f.name || 'pasted.png')}`, { method: 'POST', body: f })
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
    else if (e.key === 'Tab') { e.preventDefault(); replaceSel(() => ({ text: '  ' })) }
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
        <a className="mono small dim" href="#/blog">→ view blog</a>
      </aside>

      <div className="ed-main">
        <div className="ed-meta">
          <input className="ed-title" placeholder="Post title" value={doc.meta.title} onChange={(e) => setMeta({ title: e.target.value })} />
          <div className="ed-fields mono">
            <label>slug <code>{slug || '—'}</code>{doc.isNew ? '' : ' 🔒'}</label>
            <label>date <input type="date" value={doc.meta.date} onChange={(e) => setMeta({ date: e.target.value })} /></label>
            <label>tags <input placeholder="ml, cv, notes" value={doc.meta.tags.join(', ')} onChange={(e) => setMeta({ tags: e.target.value.split(',').map((t) => t.trim()).filter(Boolean) })} /></label>
            <label>cover <input placeholder="cover.png (optional)" value={doc.meta.cover} onChange={(e) => setMeta({ cover: e.target.value })} /></label>
            <label className="ed-check"><input type="checkbox" checked={doc.meta.draft} onChange={(e) => setMeta({ draft: e.target.checked })} /> draft (hidden on live site)</label>
          </div>
          <input className="ed-summary" placeholder="One-line summary shown in the post list" value={doc.meta.summary} onChange={(e) => setMeta({ summary: e.target.value })} />
        </div>

        <div className="ed-toolbar">
          {tools.map(([label, title, fn]) => <button key={title} title={title} onMouseDown={(e) => e.preventDefault()} onClick={fn} className="mono">{label}</button>)}
          <button className="mono ed-attach" title="Attach image, PDF, CSV, video… (or drag & drop / paste)" onClick={() => fileInput.current?.click()}>📎 attach</button>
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
              <Prose md={doc.body} slug={slug || '_'} />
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
          <button className="btn btn-sm" onClick={save} disabled={busy}>save <kbd>Ctrl S</kbd></button>
        </div>
      </div>
    </div>
  )
}
