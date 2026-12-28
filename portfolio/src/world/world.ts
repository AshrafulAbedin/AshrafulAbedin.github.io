// The scene's rules: walking, activities, the ball, the cat, and keeping everyone in sync.
import { clip, connect, FLOWERS_MAX, NAME_MAX, type Act, type BallState, type CatState, type Msg, type Net } from './net'
import { BALL_R, drawScene, H, handOf, HOOP, MAX_X, MIN_X, SAY_SECS, SPOTS, spotOf, type Actor, type Scene } from './draw'

const SPEED = 130
const CAT_SPEED = 175
const REACH = 30
const GRAVITY = 620
const HEARTBEAT = 5000
const GONE = 16          // seconds of silence before someone is dropped
const MAX_PEOPLE = 40
const PLACES = 'chill-places'

type Target = 'ball' | 'cat' | Act
type Options = { name: string; onSlip(): void; onHeard(text: string): void; reduceMotion: boolean }

const clampX = (x: number) => Math.min(MAX_X, Math.max(MIN_X, x))
const makeActor = (id: string, me: boolean, x: number, t: number): Actor =>
  ({ id, me, name: '', x, y: 0, vy: 0, v: 0, d: 1, err: 0, act: null, at: 0, mug: 0, say: '', sayAt: 0, seen: t })

/** Where the ball and cat were left last time, in this browser. People already here overrule it. */
function lastPlaces() {
  try {
    const p = JSON.parse(localStorage.getItem(PLACES) ?? '{}')
    const at = (v: unknown, or: number) => (typeof v === 'number' && Number.isFinite(v) ? clampX(v) : or)
    return { ball: at(p.ball, 240), cat: at(p.cat, 1510) }
  } catch { return { ball: 240, cat: 1510 } }
}

export function createWorld(canvas: HTMLCanvasElement, o: Options) {
  const c = canvas.getContext('2d')!
  const now = () => performance.now() / 1000
  const me = makeActor(crypto.randomUUID(), true, 730, now())
  me.name = clip(o.name, NAME_MAX)
  const others = new Map<string, Actor>()
  const places = lastPlaces()
  const scene: Scene = {
    t: now(), ambient: 0, actors: [me],
    // src '~' sorts after every id: "nobody has touched this yet"
    ball: { x: places.ball, y: BALL_R, vx: 0, vy: 0, by: null, n: -1, src: '~' },
    cat: { x: places.cat, by: null, to: null, n: -1, src: '~', d: -1, running: false, purr: -9 },
    flowers: 0, bloomAt: -9, swishAt: -9, aim: null, hint: '',
  }
  const { ball, cat } = scene
  let held: -1 | 0 | 1 = 0
  let tilt: -1 | 0 | 1 = 0
  let goal: { x: number; then: Target | null } | null = null
  let aimAt = 0            // when aiming started, 0 = not aiming
  let angle = 60
  let auto = false         // watering started by a click: runs without holding F
  let orphan = { ball: 0, cat: 0 }
  let visible = true
  let raf = 0
  let last = now()

  const net: Net = connect({
    onMsg: receive,
    onReady: () => { net.send({ k: 'hi', id: me.id }); share() },
    onLost: () => others.clear(),
  })
  const share = () => net.send({ k: 's', id: me.id, name: me.name, x: Math.round(me.x), v: me.v, d: me.d, act: me.act })
  const sendBall = () => net.send({ k: 'ball', id: me.id, ...ball })
  const sendCat = () => net.send({ k: 'cat', id: me.id, x: cat.x, by: cat.by, to: cat.to, n: cat.n, src: cat.src })
  const remember = () => { try { localStorage.setItem(PLACES, JSON.stringify({ ball: Math.round(ball.x), cat: Math.round(cat.x) })) } catch { /* no storage */ } }

  function setBall(b: Partial<BallState>) { Object.assign(ball, b, { n: ball.n + 1, src: me.id }); sendBall(); remember() }
  function setCat(k: Partial<CatState>) { Object.assign(cat, k, { n: cat.n + 1, src: me.id }); sendCat(); remember() }
  /** Newest change wins; on a tie, the lower id. Huge jumps are someone messing about. */
  const newer = (m: { n: number; src: string }, cur: { n: number; src: string }) =>
    (cur.n < 0 || m.n < cur.n + 1000) && (m.n > cur.n || (m.n === cur.n && m.src < cur.src))

  const speak = (a: Actor, text: string) => { a.say = text; a.sayAt = now() }
  const release = (id: string) => {
    if (ball.by === id) Object.assign(ball, { by: null, y: Math.max(BALL_R, ball.y), vx: 0, vy: 0 })
    if (cat.by === id) cat.by = null
    if (cat.to === id) cat.to = null
  }

  function receive(m: Msg) {
    if (m.id === me.id) return
    if (m.k === 'bye') { others.delete(m.id); return release(m.id) }
    if (m.k === 'hi') {
      share()
      if (ball.n < 0) Object.assign(ball, { n: 0, src: me.id })
      if (cat.n < 0) Object.assign(cat, { n: 0, src: me.id })
      sendBall(); sendCat()
      if (scene.flowers) net.send({ k: 'garden', id: me.id, flowers: scene.flowers })
      return
    }
    if (m.k === 'ball') { if (newer(m, ball)) { const { x, y, vx, vy, by, n, src } = m; Object.assign(ball, { x: clampX(x), y: Math.max(BALL_R, y), vx, vy, by, n, src }); if (by !== me.id) aimAt = 0 } return }
    if (m.k === 'cat') { if (newer(m, cat)) { const { x, by, to, n, src } = m; Object.assign(cat, { x: clampX(x), by, to, n, src }) } return }
    if (m.k === 'garden') { if (m.flowers > scene.flowers) { scene.flowers = m.flowers; scene.bloomAt = now() } return }
    let a = others.get(m.id)
    if (m.k === 's') {
      if (!a) {
        if (others.size >= MAX_PEOPLE) return
        a = makeActor(m.id, false, clampX(m.x), now())
        others.set(m.id, a)
      }
      a.seen = now(); a.name = m.name
      a.err = clampX(m.x) - a.x
      if (Math.abs(a.err) > 220) { a.x += a.err; a.err = 0 }
      a.v = m.v; a.d = m.d
      if (m.act !== a.act) begin(a, m.act)
      return
    }
    if (!a) return
    a.seen = now()
    if (m.k === 'pet' && cat.by === m.id) cat.purr = now()
    if (m.k === 'jump' && !a.y && !a.act) a.vy = 210
    // a bubble has to have been up for a moment before the same person can replace it
    if (m.k === 'say' && now() - a.sayAt > 0.7) { speak(a, m.text); if (visible) o.onHeard(a.name ? `${a.name}: ${m.text}` : m.text) }
  }

  function begin(a: Actor, act: Act | null) {
    a.act = act; a.at = now()
    if (act) { a.y = 0; a.vy = 0; a.mug = 0 }
  }
  function finish(a: Actor) {
    const act = a.act
    begin(a, null)
    if (act === 'coffee') a.mug = now() + 25
    if (act === 'garden' && a.me && scene.flowers < FLOWERS_MAX) {
      scene.flowers = Math.min(FLOWERS_MAX, scene.flowers + 3); scene.bloomAt = now()
      net.send({ k: 'garden', id: me.id, flowers: scene.flowers })
    }
    if (a.me) share()
  }
  const stop = () => { if (me.act) { begin(me, null); share() } }

  const holding = () => (ball.by === me.id ? 'ball' : cat.by === me.id ? 'cat' : null)

  /** The closest thing within reach. */
  function nearest(): Target | null {
    const found: [Target, number][] = SPOTS.map((s) => [s.act, Math.abs(s.x - me.x)])
    if (!ball.by && ball.y < 60) found.push(['ball', Math.abs(ball.x - me.x) - 4])
    if (!cat.by) found.push(['cat', Math.abs(cat.x - me.x) - 4])
    const best = found.filter(([, d]) => d < REACH - 4).sort((a, b) => a[1] - b[1])[0]
    return best ? best[0] : null
  }

  function take(t: Target, hands = false) {
    if (t === 'ball') { me.mug = 0; return setBall({ by: me.id, vx: 0, vy: 0 }) }
    if (t === 'cat') { me.mug = 0; return setCat({ by: me.id, to: null }) }
    const s = spotOf(t)
    me.x = s.x; me.d = s.d; me.v = 0; goal = null; auto = hands
    begin(me, t)
    share()
    if (t === 'slip') o.onSlip()
  }

  function putDown() {
    const at = clampX(me.x + me.d * 12)
    aimAt = 0
    if (ball.by === me.id) setBall({ by: null, x: at, y: handOf(me).y, vx: 0, vy: 0 })
    else if (cat.by === me.id) setCat({ by: null, to: null, x: at })
  }

  /** Launch speed swings up and down while E is held, so you let go when the dots land where you want. */
  function launch() {
    const p = ((scene.t - aimAt) / 2.6) % 1, k = p < 0.5 ? p * 2 : 2 - p * 2
    const speed = 150 + k * 390, r = (angle * Math.PI) / 180, h = handOf(me)
    return { x: h.x, y: h.y + 10, vx: Math.cos(r) * speed * me.d, vy: Math.sin(r) * speed }
  }
  function path(): [number, number][] {
    const l = launch(), out: [number, number][] = []
    let far = 0, px = l.x, py = l.y
    for (let t = 0; t < 3; t += 0.008) {
      const x = l.x + l.vx * t, y = l.y + l.vy * t - (GRAVITY * t * t) / 2
      if (y < BALL_R) break
      far += Math.hypot(x - px, y - py); px = x; py = y
      if (far > 9) { out.push([x, y]); far = 0 }
    }
    return out
  }

  function moveBall(dt: number) {
    if (ball.by) {
      const a = ball.by === me.id ? me : others.get(ball.by)
      if (a) { const h = handOf(a); ball.x = h.x; ball.y = h.y; orphan.ball = 0 }
      else if ((orphan.ball += dt) > 2) release(ball.by)
      return
    }
    if (!ball.vx && !ball.vy && ball.y <= BALL_R) return
    // small steps, so a fast ball can't jump through the rim
    for (let left = dt; left > 0; left -= 0.006) {
      const h = Math.min(0.006, left), y0 = ball.y
      ball.vy -= GRAVITY * h; ball.x += ball.vx * h; ball.y += ball.vy * h
      if (ball.y < BALL_R) {
        ball.y = BALL_R
        if (Math.abs(ball.vy) < 45) { ball.vy = 0; ball.vx *= Math.max(0, 1 - 2.2 * h) } else { ball.vy *= -0.62; ball.vx *= 0.86 }
      }
      if (ball.x < MIN_X || ball.x > MAX_X) { ball.x = clampX(ball.x); ball.vx *= -0.6 }
      const { board, rim, tip, y } = HOOP
      if (ball.y > y - 8 && ball.y < y + 36 && Math.abs(ball.x - board) < BALL_R) {
        const side = ball.x > board ? 1 : -1
        ball.x = board + side * BALL_R; ball.vx = Math.abs(ball.vx) * side * 0.55
      }
      const dx = ball.x - tip, dy = ball.y - y, d = Math.hypot(dx, dy)
      if (d < BALL_R && d > 0) {
        const nx = dx / d, ny = dy / d, hit = ball.vx * nx + ball.vy * ny
        ball.x = tip + nx * BALL_R; ball.y = y + ny * BALL_R
        if (hit < 0) { ball.vx -= 1.55 * hit * nx; ball.vy -= 1.55 * hit * ny }
      }
      if (y0 >= y && ball.y < y && ball.x > rim && ball.x < tip) { scene.swishAt = scene.t; ball.vx *= 0.25; ball.vy *= 0.55 }
      if (ball.y <= BALL_R && !ball.vy && Math.abs(ball.vx) < 5) { ball.vx = 0; if (ball.src === me.id) setBall({}); break }
    }
  }

  function moveCat(dt: number) {
    cat.running = false
    const owner = cat.by ?? cat.to
    if (!owner) return
    const a = owner === me.id ? me : others.get(owner)
    if (!a) { if ((orphan.cat += dt) > 2) release(owner); return }
    orphan.cat = 0
    if (cat.by) { cat.x = a.x; cat.d = a.d; return }
    const gap = a.x - cat.x
    if (Math.abs(gap) > 20) { cat.d = gap > 0 ? 1 : -1; cat.x += cat.d * Math.min(CAT_SPEED * dt, Math.abs(gap)); cat.running = true }
    else if (!a.v) { cat.to = null; cat.purr = scene.t; if (a.me) setCat({}) }
  }

  function step(a: Actor, dt: number) {
    const s = a.act && spotOf(a.act)
    if (s && scene.t - a.at > s.secs && (a.me || a.act !== 'garden')) finish(a)
    if (a.act && !a.me) { a.x += a.err; a.err = 0 }
    if (!a.act) {
      const fix = a.err * Math.min(1, dt * 6)
      a.err -= fix
      a.x = clampX(a.x + a.v * SPEED * dt + fix)
    }
    if (a.vy || a.y) { a.y += a.vy * dt; a.vy -= 700 * dt; if (a.y <= 0) { a.y = 0; a.vy = 0 } }
    if (a.say && scene.t - a.sayAt > SAY_SECS) a.say = ''
  }

  const placeOf = (t: Target) => (t === 'ball' ? ball.x : t === 'cat' ? cat.x : spotOf(t).x)

  function steer(dt: number) {
    let v: -1 | 0 | 1 = held
    if (aimAt) {
      if (held && held !== me.d) { me.d = held; share() }
      v = 0; goal = null
      angle = Math.min(84, Math.max(15, angle + tilt * 55 * dt))
    } else if (held) goal = null
    else if (goal) {
      if (goal.then === 'ball' || goal.then === 'cat') goal.x = clampX(placeOf(goal.then))
      const gap = goal.x - me.x
      if (Math.abs(gap) <= SPEED * dt + 1) {
        const { then } = goal
        me.x = goal.x; goal = null
        if (then && !holding() && !(then === 'ball' && ball.by) && !(then === 'cat' && cat.by)) { me.v = 0; take(then, true); share(); return }
      } else v = gap > 0 ? 1 : -1
    }
    if (v && me.act) begin(me, null)
    if (v !== me.v) { me.v = v; if (v) me.d = v; share() }
  }

  function hint() {
    if (me.act === 'garden') return ''
    if (me.act) return spotOf(me.act).secs === Infinity ? 'F  stop' : ''
    if (aimAt) return ''
    const h = holding()
    if (h === 'ball') return 'hold E  aim     F  put down'
    if (h === 'cat') return 'E  pet     F  put down'
    const n = nearest()
    if (!n) return ''
    return n === 'ball' ? 'F  pick up' : n === 'cat' ? 'F  pick up the cat' : n === 'garden' ? 'hold F  water' : `F  ${spotOf(n).label}`
  }

  function frame() {
    raf = requestAnimationFrame(frame)
    const t = now(), dt = Math.min(0.05, t - last)
    last = t; scene.t = t
    if (!o.reduceMotion) scene.ambient += dt
    steer(dt)
    step(me, dt)
    for (const a of others.values()) { step(a, dt); if (t - a.seen > GONE) { others.delete(a.id); release(a.id) } }
    moveBall(dt); moveCat(dt)
    scene.actors = [me, ...others.values()]
    scene.aim = aimAt ? path() : null
    scene.hint = hint()
    draw()
  }
  function draw() {
    const k = canvas.height / H
    if (!k) return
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
  const leave = () => { if (holding()) putDown(); net.send({ k: 'bye', id: me.id }) }
  const back = () => { if (!document.hidden) { net.send({ k: 'hi', id: me.id }); share() } }
  window.addEventListener('pagehide', leave)
  document.addEventListener('visibilitychange', back)
  void document.fonts?.ready.then(draw)
  raf = requestAnimationFrame(frame)

  const say = (raw: string) => {
    const text = clip(raw)
    if (!text) return
    speak(me, text)
    net.send({ k: 'say', id: me.id, text })
  }

  return {
    hold(v: -1 | 0 | 1) { held = v },
    /** Raise or lower the throw while aiming. */
    tilt(v: -1 | 0 | 1) { tilt = v },
    aiming: () => aimAt > 0,
    jump() { if (!me.y && !me.act && !aimAt) { me.vy = 210; net.send({ k: 'jump', id: me.id }) } },
    rename(name: string) { me.name = clip(name, NAME_MAX); share() },
    /** F goes down. `click`: a button press that won't be followed by letting go. */
    use(click = false) {
      if (me.act) return stop()
      if (holding()) return putDown()
      const n = nearest()
      if (n) take(n, click)
    },
    /** F comes up: watering stops unless the bar was full. */
    unuse() { if (me.act === 'garden' && !auto) stop() },
    /** E goes down: aim the ball, pet the cat you're carrying, or call it over. */
    call() {
      if (me.act) return
      const h = holding()
      if (h === 'ball') { aimAt = scene.t; me.v = 0; goal = null; share() }
      else if (h === 'cat') { cat.purr = now(); net.send({ k: 'pet', id: me.id }) }
      else { say('pspsps'); if (!cat.by) setCat({ to: me.id }) }
    },
    /** E comes up: let the ball go. */
    throw() {
      if (!aimAt) return
      const l = launch()
      aimAt = 0
      if (holding() === 'ball') setBall({ ...l, by: null })
    },
    cancelAim() { aimAt = 0; tilt = 0 },
    /** A click at this many CSS pixels from the canvas's left edge. */
    tap(px: number) {
      if (aimAt) return
      const x = me.x + (px - canvas.clientWidth / 2) * (H / canvas.clientHeight)
      const things: [Target, number][] = SPOTS.map((s) => [s.act, Math.abs(s.at - x)])
      if (!ball.by) things.push(['ball', Math.abs(ball.x - x) - 6])
      if (!cat.by) things.push(['cat', Math.abs(cat.x - x) - 6])
      const best = things.filter(([, d]) => d < 20).sort((a, b) => a[1] - b[1])[0]
      if (best && best[0] === me.act) return
      goal = best && !holding() ? { x: placeOf(best[0]), then: best[0] } : { x: clampX(x), then: null }
    },
    say,
    /** Stop drawing while scrolled out of view. */
    show(on: boolean) {
      if (on === visible) return
      visible = on
      cancelAnimationFrame(raf)
      if (on) { last = now(); raf = requestAnimationFrame(frame) }
      else { held = 0; goal = null; aimAt = 0; if (me.v) { me.v = 0; share() } }
    },
    peek: () => structuredClone({ me, ball, cat, flowers: scene.flowers, swishAt: scene.swishAt, aim: scene.aim, hint: scene.hint, others: [...others.values()] }),
    destroy() {
      leave(); net.close(); cancelAnimationFrame(raf); clearInterval(beat); ro.disconnect()
      window.removeEventListener('pagehide', leave); document.removeEventListener('visibilitychange', back)
    },
  }
}
export type World = ReturnType<typeof createWorld>
