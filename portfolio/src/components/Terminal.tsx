import { Fragment, useEffect, useRef, useState, type ReactNode, type KeyboardEvent } from 'react'
import { siArchlinux } from 'simple-icons'
import { profile, projects, skills, socials } from '../data'

type Line = { id: number; kind: 'in' | 'out'; body: ReactNode }

const scrollTo = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' })
const open = (url: string) => window.open(url, '_blank', 'noopener,noreferrer')

const Neofetch = () => (
  <div className="neofetch">
    <svg className="ascii" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d={siArchlinux.path} />
    </svg>
    <div>
      <div><b className="amber">fardin</b>@<b className="amber">iut</b></div>
      <div className="dim">──────────────</div>
      <div><span className="green">role</span>   aspiring AI/ML engineer</div>
      <div><span className="green">uni</span>    SWE @ IUT, 2023–</div>
      <div><span className="green">os</span>     Arch Linux (btw)</div>
      <div><span className="green">editor</span> nvim</div>
      <div><span className="green">focus</span>  CV · systems · MLOps</div>
      <div><span className="green">status</span> {profile.openTo.toLowerCase()}</div>
    </div>
  </div>
)

const HELP: [string, string][] = [
  ['help', 'show this list'],
  ['about', 'who I am'],
  ['projects', 'list projects  ·  open <name>'],
  ['skills', 'what I work with'],
  ['contact', 'ways to reach me'],
  ['blog', 'read my writing'],
  ['house', 'walk around my house'],
  ['resume', 'open my resume'],
  ['goto <section>', 'about, projects, house, code, stack, contact'],
  ['neofetch', 'system info'],
  ['clear', 'clear the screen'],
]

function run(raw: string): ReactNode | 'CLEAR' {
  const [cmd, ...args] = raw.trim().split(/\s+/)
  const arg = args.join(' ').toLowerCase()
  switch (cmd.toLowerCase()) {
    case '': return null
    case 'help':
      return <div className="grid2">{HELP.map(([c, d]) => (<Fragment key={c}><span className="amber">{c}</span><span className="dim">{d}</span></Fragment>))}</div>
    case 'about': case 'whoami':
      return <div>{profile.bio.map((b) => <p key={b}>{b}</p>)}</div>
    case 'neofetch': return <Neofetch />
    case 'ls': case 'projects':
      return (
        <div className="grid2">
          {projects.map((p) => (<Fragment key={p.id}><span className="amber">{p.id}</span><span>{p.name} <span className={p.status === 'ongoing' ? 'green' : 'dim'}>[{p.status}]</span></span></Fragment>))}
          <span /><span className="dim">→ try: open {projects[0].id}</span>
        </div>
      )
    case 'open': case 'cd': {
      const p = projects.find((x) => x.id === arg || x.name.toLowerCase() === arg)
      if (!p) return <span className="red">no such project: {arg || '(empty)'}. try `projects`</span>
      if (p.repo) { open(p.repo); return <span>opening <span className="amber">{p.repo}</span> …</span> }
      window.dispatchEvent(new CustomEvent('deck-show', { detail: p.id })); scrollTo('projects')
      return <span>{p.name} has no public repo, so I scrolled you to its card.</span>
    }
    case 'skills': case 'stack':
      return <div className="grid2">{skills.map((s) => (<Fragment key={s.group}><span className="green">{s.group}</span><span>{s.items.join(', ')}</span></Fragment>))}</div>
    case 'contact': case 'socials':
      return (
        <div className="grid2">
          <span className="green">email</span><a href={`mailto:${profile.email}`}>{profile.email}</a>
          {socials.map((s) => (<Fragment key={s.label}><span className="green">{s.label.toLowerCase()}</span><a href={s.href} target="_blank" rel="noreferrer">{s.handle}</a></Fragment>))}
        </div>
      )
    case 'blog': window.location.hash = '#/blog'; return <span>opening blog …</span>
    case 'house': scrollTo('house'); return <span>door's open.</span>
    case 'write': window.location.hash = '#/write'; return <span>opening editor …</span>
    case 'resume': case 'cv': open(profile.resume); return <span>opening resume …</span>
    case 'github': open(`https://github.com/${profile.githubUser}`); return <span>opening github …</span>
    case 'goto': {
      const ok = ['about', 'projects', 'house', 'code', 'stack', 'contact']
      if (!ok.includes(arg)) return <span className="red">goto: pick one of {ok.join(', ')}</span>
      scrollTo(arg); return <span>→ {arg}</span>
    }
    case 'clear': return 'CLEAR'
    case 'sudo':
      if (arg.includes('hire')) { window.location.href = `mailto:${profile.email}?subject=Let's%20work%20together`; return <span className="green">[sudo] permission granted. drafting an email …</span> }
      return <span className="red">{profile.alias} is not in the sudoers file. This incident will be reported.</span>
    case 'rm': return <span className="red">nice try.</span>
    case 'vim': case 'nvim': return <span>you're already in a terminal portfolio. to exit vim, type <span className="amber">:q!</span> (and pray)</span>
    case 'exit': return <span className="dim">there is no escape. there is no place like 127.0.0.1.</span>
    default: return <span><span className="red">command not found: {cmd}</span><span className="dim">. Type `help`.</span></span>
  }
}

const COMPLETIONS = ['help', 'about', 'projects', 'open ', 'skills', 'contact', 'resume', 'blog', 'house', 'goto ', 'neofetch', 'clear', 'github', 'sudo hire-me']

export function Terminal() {
  const idRef = useRef(2)
  const [lines, setLines] = useState<Line[]>([
    { id: 0, kind: 'in', body: 'neofetch' },
    { id: 1, kind: 'out', body: <><Neofetch /><p className="dim hint">type <span className="amber">help</span> to explore · try <span className="amber">sudo hire-me</span></p></> },
  ])
  const [value, setValue] = useState('')
  const [history, setHistory] = useState<string[]>([])
  const [hIdx, setHIdx] = useState(-1)
  const body = useRef<HTMLDivElement>(null)
  const input = useRef<HTMLInputElement>(null)

  useEffect(() => { const b = body.current; if (b) b.scrollTop = b.scrollHeight }, [lines])

  // Press "/" anywhere to jump into the terminal.
  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      const t = e.target as HTMLElement
      if (e.key === '/' && !['INPUT', 'TEXTAREA'].includes(t.tagName)) { e.preventDefault(); input.current?.focus({ preventScroll: false }) }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const submit = (cmd: string) => {
    const out = run(cmd)
    if (out === 'CLEAR') { setLines([]); return }
    const next: Line[] = [{ id: idRef.current++, kind: 'in', body: cmd }]
    if (out) next.push({ id: idRef.current++, kind: 'out', body: out })
    setLines((l) => [...l, ...next])
    if (cmd.trim()) setHistory((h) => [cmd, ...h].slice(0, 50))
  }

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') { submit(value); setValue(''); setHIdx(-1) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); const i = Math.min(hIdx + 1, history.length - 1); if (history[i] !== undefined) { setHIdx(i); setValue(history[i]) } }
    else if (e.key === 'ArrowDown') { e.preventDefault(); const i = hIdx - 1; setHIdx(i); setValue(i >= 0 ? history[i] : '') }
    else if (e.key === 'Tab') {
      e.preventDefault()
      const m = COMPLETIONS.filter((c) => c.startsWith(value.toLowerCase()))
      if (m.length === 1) setValue(m[0])
      else if (m.length > 1 && value) setLines((l) => [...l, { id: idRef.current++, kind: 'out', body: <span className="dim">{m.join('   ')}</span> }])
    } else if (e.key === 'l' && e.ctrlKey) { e.preventDefault(); setLines([]) }
  }

  return (
    <div className="term" onClick={() => window.getSelection()?.toString() || input.current?.focus({ preventScroll: true })}>
      <div className="term-bar">
        <span className="term-title">fardin@iut: ~</span>
        <kbd className="term-kbd" title="Press / to focus">/</kbd>
      </div>
      <div className="term-body" ref={body} aria-live="polite">
        {lines.map((l) =>
          l.kind === 'in'
            ? <div key={l.id} className="ln"><span className="prompt">❯</span> {l.body}</div>
            : <div key={l.id} className="out">{l.body}</div>,
        )}
        <label className="ln input-ln">
          <span className="prompt">❯</span>
          <input
            ref={input}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            onKeyDown={onKeyDown}
            spellCheck={false}
            autoCapitalize="off"
            autoComplete="off"
            aria-label="Terminal command"
            placeholder="help"
          />
        </label>
      </div>
      <div className="term-chips">
        {['help', 'projects', 'skills', 'contact', 'sudo hire-me'].map((c) => (
          <button key={c} onClick={(e) => { e.stopPropagation(); submit(c) }}>{c}</button>
        ))}
      </div>
    </div>
  )
}
