import { useEffect, useRef, useState, type FormEvent } from 'react'
import { createWorld, type Ui, type World } from '../world/world'
import { SPOTS } from '../world/draw'
import { SAY_MAX } from '../world/net'
import { SlipBox } from './SlipBox'

const HOLDING: Partial<Record<string, string>> = { laptop: 'Close the laptop', shower: 'Turn the water off', bench: 'Stand up' }

export function House() {
  const stage = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const sayInput = useRef<HTMLInputElement>(null)
  const world = useRef<World | null>(null)
  const [near, setNear] = useState(false)
  const [ui, setUi] = useState<Ui>({ near: null, act: null, people: 1, online: false })
  const [slip, setSlip] = useState(false)
  const [text, setText] = useState('')
  const [heard, setHeard] = useState('')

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
    const w = createWorld(canvas.current!, {
      onUi: setUi,
      onSlip: () => setSlip(true),
      onHeard: (t) => { setHeard(t); clearTimeout(clear); clear = window.setTimeout(() => setHeard(''), 3500) },
      reduceMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    })
    world.current = w
    if (import.meta.env.DEV) Object.assign(window, { house: w })

    let inView = false
    const io = new IntersectionObserver(([e]) => { inView = e.intersectionRatio > 0.6; w.show(e.isIntersecting) }, { threshold: [0, 0.6, 0.65] })
    io.observe(el)

    // Keys work once the scene is focused, or when it fills the view and nothing else has focus.
    const keys = new Set<string>()
    const steer = () => w.hold(((keys.has('r') ? 1 : 0) - (keys.has('l') ? 1 : 0)) as -1 | 0 | 1)
    const side = (e: KeyboardEvent) => { const k = e.key.toLowerCase(); return k === 'arrowleft' || k === 'a' ? 'l' : k === 'arrowright' || k === 'd' ? 'r' : '' }
    const down = (e: KeyboardEvent) => {
      const at = document.activeElement
      const focused = at === el
      if (e.ctrlKey || e.metaKey || e.altKey || !(focused || (inView && (at === document.body || !at)))) return
      const s = side(e), k = e.key.toLowerCase()
      if (s) { keys.add(s); steer() }
      else if (k === 'e' && !e.repeat) w.use()
      else if (k === 't') sayInput.current?.focus({ preventScroll: true })
      else if (k === 'j' || (focused && (k === ' ' || k === 'arrowup'))) w.jump()
      else return
      e.preventDefault()
    }
    const up = (e: KeyboardEvent) => { const s = side(e); if (s && keys.delete(s)) steer() }
    const blur = () => { keys.clear(); steer() }
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    window.addEventListener('blur', blur)
    return () => {
      clearTimeout(clear); io.disconnect(); w.destroy(); world.current = null
      window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); window.removeEventListener('blur', blur)
    }
  }, [near])

  const say = (e: FormEvent) => {
    e.preventDefault()
    world.current?.say(text)
    setText('')
    stage.current?.focus({ preventScroll: true })
  }
  const pad = (v: -1 | 1) => ({
    onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => { e.currentTarget.setPointerCapture(e.pointerId); world.current?.hold(v) },
    onPointerUp: () => world.current?.hold(0),
    onPointerCancel: () => world.current?.hold(0),
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
  })
  const use = ui.act ? HOLDING[ui.act] : ui.near?.label

  return (
    <section id="house" className="section house">
      <div className="sec-head">
        <h2>My house</h2>
        <p className="sub">Come in and look around. Anyone else on this page is in here too.</p>
      </div>
      <div className="house-frame">
        <div ref={stage} className="house-stage" tabIndex={0} role="application" aria-label="My house. Arrow keys walk, E uses what's next to you, T talks, J jumps.">
          <canvas ref={canvas} onClick={(e) => { stage.current?.focus({ preventScroll: true }); world.current?.tap(e.nativeEvent.offsetX) }} />
        </div>
        <span className="house-count">{ui.people === 1 ? 'Just you here' : `${ui.people} people here`}</span>
        {use && <button className="btn house-use" onClick={() => world.current?.use()}>{use} <kbd>E</kbd></button>}
        <div className="house-bar">
          <button className="house-pad" aria-label="Walk left" {...pad(-1)}>←</button>
          <button className="house-pad" aria-label="Walk right" {...pad(1)}>→</button>
          <form onSubmit={say}>
            <input
              ref={sayInput} value={text} maxLength={SAY_MAX} onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Escape') stage.current?.focus({ preventScroll: true }) }}
              placeholder="Say something…" aria-label="Say something to everyone here" autoComplete="off" enterKeyHint="send"
            />
            <button className="btn btn-ghost" type="submit">Say</button>
          </form>
          <button className="btn" onClick={() => setSlip(true)}>Slip box</button>
        </div>
      </div>
      <div className="house-go">
        <span>Walk to</span>
        {SPOTS.map((s) => <button key={s.act} className={ui.act === s.act ? 'on' : ''} onClick={() => world.current?.goTo(s.act)}>{s.short}</button>)}
      </div>
      <p className="house-keys"><kbd>←</kbd> <kbd>→</kbd> walk, <kbd>E</kbd> use, <kbd>T</kbd> talk, <kbd>J</kbd> jump. Or click where you want to go.</p>
      <p className="sr-only" aria-live="polite">{heard && `Someone says: ${heard}`}</p>
      <SlipBox open={slip} onClose={() => setSlip(false)} />
    </section>
  )
}
