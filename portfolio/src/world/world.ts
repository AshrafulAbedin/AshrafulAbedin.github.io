// The house: movement, activities and keeping other visitors in sync.
import { clip, connect, isLive, type Act, type Msg, type Net } from './net'
import { drawScene, H, MAX_X, MIN_X, SAY_SECS, SPOTS, spotOf, type Actor, type Scene, type Spot } from './draw'

const SPEED = 215
const REACH = 48
const HEARTBEAT = 5000
const GONE = 16          // seconds of silence before someone is dropped
const MAX_PEOPLE = 40
const SHIRTS = ['#5f7fa3', '#4f7a4c', '#d29a3c', '#7d5a86', '#3f7f7a', '#8a8171', '#c77b52']
const SKINS = ['#e8bd94', '#c98f62', '#9c6a43', '#f0cfae']
const HAIRS = ['#1c1a17', '#4a3222', '#6b4a2f', '#2b2a33']

export type Ui = { near: Spot | null; act: Act | null; people: number; online: boolean }
type Options = { onUi(ui: Ui): void; onSlip(): void; onHeard(text: string): void; reduceMotion: boolean }

const hash = (s: string) => { let h = 7; for (const ch of s) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return h }
const clampX = (x: number) => Math.min(MAX_X, Math.max(MIN_X, x))

function makeActor(id: string, me: boolean, x: number, t: number): Actor {
  const h = hash(id)
  return {
    id, me, x, y: 0, vy: 0, v: 0, d: 1, err: 0, act: null, at: 0, ok: false, mug: 0, say: '', sayAt: 0, seen: t,
    shirt: me ? '#bc3b38' : SHIRTS[h % SHIRTS.length], skin: SKINS[(h >>> 4) % SKINS.length], hair: HAIRS[(h >>> 7) % HAIRS.length],
  }
}

export function createWorld(canvas: HTMLCanvasElement, o: Options) {
  const c = canvas.getContext('2d')!
  const now = () => performance.now() / 1000
  const me = makeActor(crypto.randomUUID(), true, 985, now())
  const others = new Map<string, Actor>()
  const scene: Scene = { t: now(), ambient: 0, actors: [me], hoops: 0, growth: 0.3 }
  let growthGoal = 0.3
  let held: -1 | 0 | 1 = 0
  let goal: { x: number; act: Act | null } | null = null
  let online = false
  let visible = true
  let raf = 0
  let last = now()
  let uiKey = ''

  const net: Net = connect({
    onMsg: receive,
    onReady: () => { online = isLive; net.send({ k: 'hi', id: me.id }); share(); ui() },
    onLost: () => { online = false; others.clear(); ui() },
  })
  const share = () => net.send({ k: 's', id: me.id, x: Math.round(me.x), v: me.v, d: me.d, act: me.act, ok: me.ok })

  function ui() {
    const near = me.act ? null : SPOTS.find((s) => Math.abs(s.x - me.x) < REACH) ?? null
    const key = `${near?.act}|${me.act}|${others.size}|${online}`
    if (key === uiKey) return
    uiKey = key
    o.onUi({ near, act: me.act, people: others.size + 1, online })
  }

  function speak(a: Actor, text: string) { a.say = text; a.sayAt = now() }

  function receive(m: Msg) {
    if (m.id === me.id) return
    if (m.k === 'bye') { others.delete(m.id); return ui() }
    if (m.k === 'hi') return share()
    let a = others.get(m.id)
    if (m.k === 's') {
      if (!a) {
        if (others.size >= MAX_PEOPLE) return
        a = makeActor(m.id, false, clampX(m.x), now())
        others.set(m.id, a)
      }
      a.seen = now()
      a.err = clampX(m.x) - a.x
      if (Math.abs(a.err) > 320) { a.x += a.err; a.err = 0 }
      a.v = m.v; a.d = m.d; a.ok = m.ok
      if (m.act !== a.act) begin(a, m.act)
      return ui()
    }
    if (!a) return
    a.seen = now()
    if (m.k === 'jump' && !a.y && !a.act) a.vy = 330
    // a bubble has to have been up for a moment before the same person can replace it
    if (m.k === 'say' && now() - a.sayAt > 0.7) { speak(a, m.text); if (visible) o.onHeard(m.text) }
  }

  function begin(a: Actor, act: Act | null) {
    a.act = act; a.at = now()
    if (act) { a.y = 0; a.vy = 0; a.mug = 0 }
  }
  function finish(a: Actor) {
    if (a.act === 'ball' && a.ok) scene.hoops = (scene.hoops + 1) % 100
    if (a.act === 'garden') growthGoal = Math.min(1, growthGoal + 0.2)
    const mug = a.act === 'coffee'
    begin(a, null)
    if (mug) a.mug = now() + 25
  }

  function start(act: Act) {
    const s = spotOf(act)
    me.x = s.x; me.d = s.d; me.v = 0; goal = null
    me.ok = act === 'ball' && Math.random() < 0.65
    begin(me, act)
    share()
    if (act === 'slip') o.onSlip()
  }

  function step(a: Actor, dt: number) {
    const s = a.act && spotOf(a.act)
    if (s && scene.t - a.at > s.secs) finish(a)
    if (a.act && !a.me) { a.x += a.err; a.err = 0 }
    if (!a.act) {
      const fix = a.err * Math.min(1, dt * 6)
      a.err -= fix
      a.x = clampX(a.x + a.v * SPEED * dt + fix)
    }
    if (a.vy || a.y) { a.y += a.vy * dt; a.vy -= 1050 * dt; if (a.y <= 0) { a.y = 0; a.vy = 0 } }
    if (a.say && scene.t - a.sayAt > SAY_SECS) a.say = ''
  }

  function steer(dt: number) {
    let v: -1 | 0 | 1 = held
    if (held) goal = null
    else if (goal) {
      const gap = goal.x - me.x
      if (Math.abs(gap) <= SPEED * dt + 1) {
        const { act, x } = goal
        me.x = x; goal = null
        if (act) return start(act)
      } else v = gap > 0 ? 1 : -1
    }
    if (v && me.act) begin(me, null)
    if (v !== me.v) { me.v = v; if (v) me.d = v; share() }
  }

  function frame() {
    raf = requestAnimationFrame(frame)
    const t = now(), dt = Math.min(0.05, t - last)
    last = t; scene.t = t
    if (!o.reduceMotion) scene.ambient += dt
    steer(dt)
    step(me, dt)
    for (const a of others.values()) { step(a, dt); if (t - a.seen > GONE) others.delete(a.id) }
    scene.growth += (growthGoal - scene.growth) * Math.min(1, dt * 1.5)
    scene.actors = [me, ...others.values()]
    ui()
    draw()
  }
  function draw() {
    const k = canvas.height / H
    c.setTransform(k, 0, 0, k, 0, 0)
    c.lineJoin = 'round'; c.lineCap = 'round'
    drawScene(c, scene, me.x, canvas.width / k)
  }
  function resize() {
    const r = Math.min(2, window.devicePixelRatio || 1)
    canvas.width = Math.round(canvas.clientWidth * r); canvas.height = Math.round(canvas.clientHeight * r)
    draw()
  }

  const ro = new ResizeObserver(resize); ro.observe(canvas)
  const beat = window.setInterval(share, HEARTBEAT)
  const leave = () => net.send({ k: 'bye', id: me.id })
  const back = () => { if (!document.hidden) { net.send({ k: 'hi', id: me.id }); share() } }
  window.addEventListener('pagehide', leave)
  document.addEventListener('visibilitychange', back)
  void document.fonts?.ready.then(draw)
  raf = requestAnimationFrame(frame)

  return {
    hold(v: -1 | 0 | 1) { held = v },
    jump() { if (!me.y && !me.act) { me.vy = 330; net.send({ k: 'jump', id: me.id }) } },
    use() {
      if (me.act) { begin(me, null); return share() }
      const s = SPOTS.find((p) => Math.abs(p.x - me.x) < REACH)
      if (s) start(s.act)
    },
    goTo(act: Act) { if (me.act !== act) goal = { x: spotOf(act).x, act } },
    /** A click at this many CSS pixels from the canvas's left edge. */
    tap(px: number) {
      const x = me.x + (px - canvas.clientWidth / 2) * (H / canvas.clientHeight)
      // things are drawn beside where you stand to use them
      const s = SPOTS.find((p) => Math.abs(p.x + p.d * 22 - x) < 34)
      if (s && me.act !== s.act) goal = { x: s.x, act: s.act }
      else if (!s) goal = { x: clampX(x), act: null }
    },
    say(raw: string) {
      const text = clip(raw)
      if (!text) return
      speak(me, text)
      net.send({ k: 'say', id: me.id, text })
    },
    /** Stop drawing while scrolled out of view. */
    show(on: boolean) {
      if (on === visible) return
      visible = on
      cancelAnimationFrame(raf)
      if (on) { last = now(); raf = requestAnimationFrame(frame) }
      else { held = 0; goal = null; if (me.v) { me.v = 0; share() } }
    },
    peek: () => ({ x: me.x, act: me.act, say: me.say, hoops: scene.hoops, growth: growthGoal, others: [...others.values()].map(({ x, act, say }) => ({ x, act, say })) }),
    destroy() {
      leave(); net.close(); cancelAnimationFrame(raf); clearInterval(beat); ro.disconnect()
      window.removeEventListener('pagehide', leave); document.removeEventListener('visibilitychange', back)
    },
  }
}
export type World = ReturnType<typeof createWorld>
