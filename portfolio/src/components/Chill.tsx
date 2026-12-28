import { useEffect, useRef, useState, type FormEvent, type PointerEvent as RPointerEvent } from 'react'
import { createWorld, type World } from '../world/world'
import { NAME_MAX, SAY_MAX } from '../world/net'
import { SlipBox } from './SlipBox'

const NAME = 'chill-name'
const savedName = () => { try { return localStorage.getItem(NAME) ?? '' } catch { return '' } }

export function Chill() {
  const stage = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const sayInput = useRef<HTMLInputElement>(null)
  const world = useRef<World | null>(null)
  const [near, setNear] = useState(false)
  const [slip, setSlip] = useState(false)
  const [name, setName] = useState(savedName)
  const [text, setText] = useState('')
  const [heard, setHeard] = useState('')
  const focusStage = () => stage.current?.focus({ preventScroll: true })

  // don't open a connection until someone scrolls close to it
  useEffect(() => {
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setNear(true); io.disconnect() } }, { rootMargin: '500px' })
    io.observe(stage.current!)
    return () => io.disconnect()
  }, [])

  useEffect(() => {
    if (!near) return
    const el = stage.current!
    let clear: number | undefined
    let posts = false
    import('../blog/posts').then((m) => { posts = m.posts.length > 0 }).catch(() => {})
    const w = createWorld(canvas.current!, {
      name: savedName(),
      onSlip: () => setSlip(true),
      onHeard: (t) => { setHeard(t); clearTimeout(clear); clear = window.setTimeout(() => setHeard(''), 3500) },
      hasPosts: () => posts,
      onRead: () => { window.location.hash = '#/blog' },
      reduceMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    })
    world.current = w
    if (import.meta.env.DEV) Object.assign(window, { chill: w })

    let inView = false
    const io = new IntersectionObserver(([e]) => { inView = e.intersectionRatio > 0.6; w.show(e.isIntersecting) }, { threshold: [0, 0.6, 0.65] })
    io.observe(el)

    // Keys work once the scene is focused, or when it's in view and nothing else has focus.
    const keys = new Set<string>()
    const steer = () => {
      const axis = (plus: string, minus: string) => ((keys.has(plus) ? 1 : 0) - (keys.has(minus) ? 1 : 0)) as -1 | 0 | 1
      w.hold(axis('right', 'left')); w.tilt(axis('up', 'down'))
    }
    const NAMES: Record<string, string> = { arrowleft: 'left', a: 'left', arrowright: 'right', d: 'right', arrowup: 'up', w: 'up', arrowdown: 'down', s: 'down' }
    const down = (e: KeyboardEvent) => {
      const at = document.activeElement, focused = at === el
      if (e.ctrlKey || e.metaKey || e.altKey || !(focused || (inView && (at === document.body || !at)))) return
      const k = e.key.toLowerCase(), dir = NAMES[k]
      if (dir === 'left' || dir === 'right') { keys.add(dir); steer() }
      else if (dir) {
        // up and down only belong to the scene while aiming or at the stairs; otherwise they scroll the page
        if (w.aiming()) { keys.add(dir); steer() }
        else if (e.repeat || !w.climb(dir === 'up')) { if (k !== 'arrowup' || !focused) return; if (!e.repeat) w.jump() }
      }
      else if (k === 'f') { if (!e.repeat) w.use() }
      else if (k === 'e') { if (!e.repeat) w.call() }
      else if (k === 't') sayInput.current?.focus({ preventScroll: true })
      else if (k === 'j' || (focused && k === ' ')) { if (!e.repeat) w.jump() }
      else return
      e.preventDefault()
    }
    const up = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase(), dir = NAMES[k]
      if (dir) { if (keys.delete(dir)) steer() }
      else if (k === 'f') w.unuse()
      else if (k === 'e') w.throw()
    }
    const drop = () => { keys.clear(); steer(); w.unuse(); w.cancelAim() }
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    window.addEventListener('blur', drop)
    return () => {
      clearTimeout(clear); io.disconnect(); w.destroy(); world.current = null
      window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); window.removeEventListener('blur', drop)
    }
  }, [near])

  const say = (e: FormEvent) => { e.preventDefault(); world.current?.say(text); setText(''); focusStage() }
  const keepName = () => {
    const n = name.trim()
    setName(n)
    try { localStorage.setItem(NAME, n) } catch { /* no storage */ }
    world.current?.rename(n)
  }
  /** A button you can hold. Keyboard clicks (detail 0) have no "let go", so they press and release. */
  const press = (on: (click: boolean) => void, off: () => void) => ({
    onPointerDown: (e: RPointerEvent<HTMLButtonElement>) => { e.currentTarget.setPointerCapture(e.pointerId); on(false) },
    onPointerUp: off,
    onPointerCancel: off,
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
    onClick: (e: React.MouseEvent) => { if (e.detail === 0) { on(true); off() } },
  })

  return (
    <section id="chill" className="section chill">
      <div className="sec-head"><h2>Chill</h2></div>
      <div className="chill-frame">
        <div ref={stage} className="chill-stage" tabIndex={0} role="application" aria-label="Chill. Arrow keys walk, Up and Down take the stairs, F uses or picks up what's next to you, E aims the ball, eats, hits or calls Kitty the cat, T talks, J jumps.">
          <canvas ref={canvas} onClick={(e) => { focusStage(); world.current?.tap(e.nativeEvent.offsetX, e.nativeEvent.offsetY) }} />
        </div>
        <div className="chill-bar">
          <input
            className="chill-name" value={name} maxLength={NAME_MAX} onChange={(e) => setName(e.target.value)} onBlur={keepName}
            onKeyDown={(e) => { if (e.key === 'Enter' || e.key === 'Escape') focusStage() }}
            placeholder="Your name" aria-label="Your name, shown under your character" autoComplete="nickname"
          />
          <form onSubmit={say}>
            <input
              ref={sayInput} value={text} maxLength={SAY_MAX} onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Escape') focusStage() }}
              placeholder="Say something…" aria-label="Say something to everyone here" autoComplete="off" enterKeyHint="send"
            />
          </form>
          <div className="chill-keys">
            <button className="walk" aria-label="Walk left" {...press(() => world.current?.hold(-1), () => world.current?.hold(0))}>←</button>
            <button className="walk" aria-label="Walk right" {...press(() => world.current?.hold(1), () => world.current?.hold(0))}>→</button>
            <button aria-label="F: use, pick up or put down" {...press((click) => world.current?.use(click), () => world.current?.unuse())}>F</button>
            <button aria-label="E: call Kitty, eat, hit, or hold to aim the ball" {...press(() => world.current?.call(), () => world.current?.throw())}>E</button>
            <button className="slip-open" onClick={() => setSlip(true)}>Slip box</button>
          </div>
        </div>
      </div>
      <p className="chill-help">
        <kbd>←</kbd> <kbd>→</kbd> or click to walk. <kbd>F</kbd> uses or picks up. <kbd>E</kbd> calls Kitty. With the ball, hold <kbd>E</kbd> to aim, <kbd>↑</kbd> <kbd>↓</kbd> to tilt, let go to shoot. <kbd>T</kbd> talks, <kbd>J</kbd> jumps.
        <br />Moyna the horse waits past the basketball court. The pond and the cows are out beyond the garden: fish for Kitty or the grill, milk for your coffee, and a fridge for the rest. Say hi to Meena.
      </p>
      <p className="sr-only" aria-live="polite">{heard}</p>
      <SlipBox open={slip} onClose={() => { setSlip(false); focusStage() }} />
    </section>
  )
}
