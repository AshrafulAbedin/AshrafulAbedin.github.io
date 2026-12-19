import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent as RPointerEvent } from 'react'
import type { Project } from '../data'
import { Icon } from './Icon'
import { visuals } from './Visuals'

export function ProjectCard({ p, big, visual = big }: { p: Project; big?: boolean; visual?: boolean }) {
  const Visual = visual ? visuals[p.id] : undefined
  return (
    <article id={`p-${p.id}`} className={`card project reveal ${big ? 'big' : ''} ${p.status}`}>
      <div className="mini-term mono" aria-hidden="true">
        <div className="mini-bar"><span /><span /><span /><em>{p.id}</em></div>
        {(Visual ? p.preview.slice(0, 3) : p.preview).map((l, i) => <div key={i} className="mini-ln">{l || '\u00a0'}</div>)}
        {Visual && <div className="visual"><Visual /></div>}
      </div>
      <div className="project-body">
        <div className="project-top">
          {p.status === 'ongoing'
            ? <span className="badge live"><span className="pulse" /> {p.stage ?? 'in progress'}</span>
            : <span className="badge">shipped</span>}
          {p.context && <span className="ctx mono">{p.context}</span>}
        </div>
        <h3>{p.name}</h3>
        <p className="tagline">{p.tagline}</p>
        <p className="desc">{p.description}</p>
        <ul className="hl">{p.highlights.map((h) => <li key={h}>{h}</li>)}</ul>
        <div className="tags">{p.tech.map((t) => <span key={t}>{t}</span>)}</div>
        <div className="links">
          {p.repo && <a href={p.repo} target="_blank" rel="noreferrer"><Icon name="github" size={16} /> source</a>}
          {p.demo && <a href={p.demo} target="_blank" rel="noreferrer"><Icon name="external" size={16} /> live demo</a>}
          {!p.repo && !p.demo && <span className="dim mono">repo coming soon</span>}
        </div>
      </div>
    </article>
  )
}

type Dir = 'left' | 'right'
const THRESHOLD = 110   // px of drag needed to commit a swipe
const DEPTH = 3         // cards visible in the stack

/** A Tinder-style stack: drag the top card (or use the buttons / arrow keys). Right = like, left = skip. */
export function Deck({ items }: { items: Project[] }) {
  const [pos, setPos] = useState(0)
  const [verdicts, setVerdicts] = useState<Dir[]>([])
  const [dx, setDx] = useState(0)
  const [dragging, setDragging] = useState(false)
  const [flying, setFlying] = useState<Dir | null>(null)
  const start = useRef<{ x: number; y: number; id: number } | null>(null)
  const moved = useRef(false)
  const timer = useRef<number | undefined>(undefined)

  const done = pos >= items.length
  const liked = items.filter((_, i) => verdicts[i] === 'right')

  const swipe = (dir: Dir) => {
    if (done || flying) return
    setFlying(dir)
    setDx(0)
    timer.current = window.setTimeout(() => {
      setVerdicts((v) => { const n = v.slice(0, pos); n[pos] = dir; return n })
      setPos((p) => p + 1)
      setFlying(null)
    }, 320)
  }
  const undo = () => { if (pos > 0 && !flying) setPos((p) => p - 1) }
  const restart = () => { setPos(0); setVerdicts([]) }
  useEffect(() => () => window.clearTimeout(timer.current), [])

  // the terminal's `open <project>` brings that card to the top
  useEffect(() => {
    const show = (e: Event) => {
      const i = items.findIndex((p) => p.id === (e as CustomEvent<string>).detail)
      if (i >= 0) { setPos(i); setVerdicts((v) => v.slice(0, i)) }
    }
    window.addEventListener('deck-show', show)
    return () => window.removeEventListener('deck-show', show)
  }, [items])

  const onPointerDown = (e: RPointerEvent) => {
    if (e.button !== 0 || flying) return
    start.current = { x: e.clientX, y: e.clientY, id: e.pointerId }
    moved.current = false
  }
  useEffect(() => {
    const move = (e: PointerEvent) => {
      const s = start.current
      if (!s || e.pointerId !== s.id) return
      const x = e.clientX - s.x, y = e.clientY - s.y
      if (!moved.current) {
        if (Math.abs(y) > 12 && Math.abs(y) > Math.abs(x)) { start.current = null; return } // vertical: let the page scroll
        if (Math.abs(x) < 6) return
        moved.current = true
        setDragging(true)
      }
      setDx(x)
    }
    const up = (e: PointerEvent) => {
      const s = start.current
      start.current = null
      if (!s || !moved.current) return
      setDragging(false)
      const x = e.clientX - s.x
      if (Math.abs(x) > THRESHOLD) swipe(x > 0 ? 'right' : 'left')
      else setDx(0)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', up)
    return () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up) }
  })

  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'ArrowRight') { e.preventDefault(); swipe('right') }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); swipe('left') }
    else if (e.key === 'Backspace' || (e.key.toLowerCase() === 'z' && (e.ctrlKey || e.metaKey))) { e.preventDefault(); undo() }
  }

  const style = (i: number): CSSProperties & { '--depth'?: number } => {
    const d = i - pos
    if (d < 0) {
      const dir = verdicts[i] === 'right' ? 1 : -1
      return { transform: `translateX(${dir * 70}%) rotate(${dir * 18}deg)`, opacity: 0, pointerEvents: 'none', zIndex: 0 }
    }
    if (d === 0) {
      const x = flying ? (flying === 'right' ? 1 : -1) * 1.2 * window.innerWidth : dx
      return {
        transform: `translateX(${x}px) rotate(${x / 22}deg)`,
        zIndex: 10,
        transition: dragging ? 'none' : undefined,
        opacity: flying ? 0 : 1,
      }
    }
    const k = Math.min(d, DEPTH)
    const lift = Math.min(Math.abs(dx) / THRESHOLD, 1) // cards behind rise as you drag
    const depth = k - (d === 1 ? lift : 0)
    return {
      '--depth': depth,
      zIndex: 10 - d,
      opacity: d > DEPTH ? 0 : 1,
      pointerEvents: 'none',
    }
  }

  const pull = flying ? (flying === 'right' ? 1 : -1) : Math.max(-1, Math.min(1, dx / THRESHOLD))

  return (
    <div className="deck-wrap" onKeyDown={onKey}>
      <div className="deck-row">
      <button className="deck-btn skip" onClick={() => swipe('left')} disabled={done} aria-label="Skip" title="Skip (←)">✕</button>
      <div
        className={`deck ${dragging ? 'dragging' : ''}`}
        tabIndex={0}
        aria-roledescription="card stack"
        aria-label={`Projects, ${Math.min(pos + 1, items.length)} of ${items.length}. Use left and right arrow keys to swipe.`}
      >
        {items.map((p, i) => (
          <div
            key={p.id}
            className={`deck-card ${i === pos ? 'top' : i > pos ? 'behind' : ''}`}
            style={style(i)}
            aria-hidden={i !== pos}
            onPointerDown={i === pos ? onPointerDown : undefined}
            onClickCapture={(e) => { if (moved.current) { e.preventDefault(); e.stopPropagation(); moved.current = false } }}
            onDragStart={(e) => e.preventDefault()}
          >
            <ProjectCard p={p} visual />
            {i === pos && (
              <>
                <span className="verdict like" style={{ opacity: Math.max(0, pull) }}>like ♥</span>
                <span className="verdict skip" style={{ opacity: Math.max(0, -pull) }}>nope ✕</span>
              </>
            )}
          </div>
        ))}
        <div className={`deck-end card ${done ? 'show' : ''}`} aria-hidden={!done}>
          <p className="mono cmd"><span className="green">❯</span> echo $LIKED</p>
          <h3>{liked.length === 0 ? 'Tough crowd.' : liked.length === items.length ? 'You liked all of them!' : `You liked ${liked.length} of ${items.length}.`}</h3>
          {liked.length > 0 ? (
            <ul className="deck-liked">
              {liked.map((p) => (
                <li key={p.id}>
                  <b>{p.name}</b> <span className="dim">· {p.tagline}</span>
                  {(p.repo || p.demo) && <a href={p.repo ?? p.demo} target="_blank" rel="noreferrer" tabIndex={done ? 0 : -1}>{p.repo ? 'source' : 'demo'} ↗</a>}
                </li>
              ))}
            </ul>
          ) : <p className="sub">Nothing caught your eye? Maybe the GitHub feed below will.</p>}
          <div className="cta">
            <button className="btn" onClick={restart} tabIndex={done ? 0 : -1}>↺ shuffle again</button>
            <a className="btn btn-ghost" href="#contact" tabIndex={done ? 0 : -1}>let's talk →</a>
          </div>
        </div>
      </div>
      <button className="deck-btn like" onClick={() => swipe('right')} disabled={done} aria-label="Like" title="Like (→)">♥</button>
      </div>

      <div className="deck-progress mono">
        <button className="deck-btn undo" onClick={undo} disabled={pos === 0} aria-label="Back to previous card" title="Undo">↶</button>
        <div className="deck-dots">
          {items.map((p, i) => <i key={p.id} className={i < pos ? (verdicts[i] === 'right' ? 'liked' : 'seen') : i === pos ? 'now' : ''} />)}
        </div>
        <span className="dim">{done ? 'end of deck' : `${pos + 1} / ${items.length}`}</span>
      </div>
      <span className="deck-hint">drag the card · or press ← →</span>
    </div>
  )
}
