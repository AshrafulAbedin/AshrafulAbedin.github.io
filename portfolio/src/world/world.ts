// The scene's rules: walking, riding, activities, carrying things, the ball, the animals, and keeping everyone in sync.
import {
  clip, connect, FLOWERS_MAX, ITEMS, NAME_MAX,
  type Act, type BallState, type CatState, type Drop, type Floor, type HorseState, type Item, type Msg, type Net, type Rally,
} from './net'
import {
  BALL_R, drawScene, FARM, flight, G, H, handOf, HOOK, HOOP, HOUSE, MAX_X, MIN_X, POND, SAY_SECS, SECS, SPOTS, spotOf, STAIRS, UP,
  type Actor, type Scene,
} from './draw'

const WALK = 130
const RIDE = 300
const CAT_SPEED = 185
const REACH = 26
const GRAVITY = 620
const CEILING = 86         // how high a ball can go upstairs
const HEARTBEAT = 5000
const GONE = 16            // seconds of silence before someone is dropped
const MAX_PEOPLE = 40
const MAX_DROPS = 24
const BITE = 1.6           // seconds you have to pull once a fish bites
const REEL = 0.9           // seconds for your catch to come up
const SWING = 0.24         // how far off you can time a table tennis hit
const COW_SPEED = 20
const SHELF = 4            // how many of each thing the fridge holds
const PLACES = 'chill-places'
const FRIDGE = 'chill-fridge'

type Target = 'ball' | 'cat' | 'horse' | 'meena' | `drop:${string}` | Act
type Options = {
  name: string; reduceMotion: boolean
  onSlip(): void; onHeard(text: string): void
  /** The library opens the blog, when there is something to read. */
  hasPosts(): boolean; onRead(): void
}

const low = (f: Floor) => (f ? HOUSE.left + 12 : MIN_X), high = (f: Floor) => (f ? HOUSE.right - 12 : MAX_X)
const clampX = (x: number, f: Floor = 0) => Math.min(high(f), Math.max(low(f), x))
const isStairs = (act: Act | null) => act === 'up' || act === 'down'
const isPing = (act: Act | null) => act === 'pingL' || act === 'pingR'
/** You keep F down for these, and letting go early gets you nothing. */
const isHeld = (act: Act | null) => act === 'garden' || act === 'milk' || act === 'grill'
const makeActor = (id: string, me: boolean, x: number, t: number): Actor =>
  ({ id, me, name: '', x, f: 0, y: 0, vy: 0, v: 0, d: 1, err: 0, act: null, at: 0, item: null, mug: 0, say: '', sayAt: 0, seen: t })

/** Where things were left last time, in this browser. People already here overrule it. */
function lastPlaces() {
  let p: Record<string, unknown> = {}
  try { p = JSON.parse(localStorage.getItem(PLACES) ?? '{}') ?? {} } catch { /* no storage */ }
  const at = (key: string, or: number) => {
    const f: Floor = p[`${key}Floor`] === 1 ? 1 : 0, x = p[key]
    return typeof x === 'number' && Number.isFinite(x) ? { x: clampX(x, f), f } : { x: or, f: 0 as Floor }
  }
  return { ball: at('ball', 240), cat: at('cat', 1650), horse: at('horse', -70).x }
}

/** Your own fridge, kept in this browser. */
function openFridge() {
  let p: Record<string, unknown> = {}
  try { p = JSON.parse(localStorage.getItem(FRIDGE) ?? '{}') ?? {} } catch { /* no storage */ }
  const n = (k: Item) => Math.min(SHELF, Math.max(0, Math.floor(Number(p[k])) || 0))
  return { fish: n('fish'), cooked: n('cooked'), milk: n('milk') }
}

/** Where a cow wants to be. Worked out from the clock, so everyone sees the same stroll without any messages. */
function stroll(cow: number) {
  const slot = 28, clock = Date.now() / 1000 + cow * 9.3, n = Math.floor(clock / slot) % 10000
  const spot = (i: number) => { const s = Math.sin(i * 12.9898 + cow * 78.233) * 43758.5453; return FARM.left + 30 + (s - Math.floor(s)) * (FARM.right - FARM.left - 65) }
  const from = spot(n - 1), gap = spot(n) - from
  return from + Math.sign(gap) * Math.min(Math.abs(gap), (clock % slot) * COW_SPEED)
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
    ball: { ...places.ball, y: BALL_R, vx: 0, vy: 0, by: null, n: -1, src: '~' },
    cat: { ...places.cat, by: null, to: null, n: -1, src: '~', d: -1, running: false, purr: -9, fed: -9, climb: 0 },
    horse: { x: places.horse, by: null, n: -1, src: '~', d: 1 },
    drops: [], rally: { to: null, solo: false, count: 0, at: 0 },
    birds: { down: [0, 0, 0], until: -9, seeds: [] },
    fish: [0, 1, 2, 3, 4].map((i) => ({ x: POND.left + 45 + i * 32, y: -14 - ((i * 7) % 17), d: i % 2 ? 1 : -1, shy: 0 })),
    bite: false, reel: -1,
    cows: [0, 1, 2].map((i) => ({ x: stroll(i), d: i % 2 ? -1 : 1, walking: false })), mooAt: -9,
    fridge: openFridge(), pick: 'milk',
    flowers: 0, bloomAt: -9, swishAt: -9, aim: null, hint: '',
  }
  const { ball, cat, horse, drops, rally, cows, birds } = scene
  const meena = cows[2]
  let held: -1 | 0 | 1 = 0
  let tilt: -1 | 0 | 1 = 0
  let goal: { x: number; f: Floor; then: Target | null } | null = null
  let aimAt = 0            // when aiming started, 0 = not aiming
  let angle = 60
  let auto = false         // watering or milking started by a click: runs without holding F
  let biteAt = 0           // when a fish next takes an interest, then when it bit
  let hunter = -1          // the fish on its way to your hook
  let reelAt = 0           // when you pulled it out, 0 = not reeling
  let swungAt = -9
  let opened = false       // the blog, from the library
  let catStep = 0          // the cat's progress along the stairs, 0 = not on them
  const orphan = { ball: 0, cat: 0, horse: 0 }
  let visible = true
  let raf = 0
  let last = now()

  const net: Net = connect({
    onMsg: receive,
    onReady: () => { net.send({ k: 'hi', id: me.id }); share() },
    onLost: () => others.clear(),
  })
  const share = () => net.send({ k: 's', id: me.id, name: me.name, x: Math.round(me.x), f: me.f, v: me.v, d: me.d, act: me.act, item: me.item })
  const sendBall = () => net.send({ k: 'ball', id: me.id, ...ball })
  const sendCat = () => net.send({ k: 'cat', id: me.id, x: cat.x, f: cat.f, by: cat.by, to: cat.to, n: cat.n, src: cat.src })
  const sendHorse = () => net.send({ k: 'horse', id: me.id, x: horse.x, by: horse.by, n: horse.n, src: horse.src })
  const remember = () => {
    try {
      localStorage.setItem(PLACES, JSON.stringify({ ball: Math.round(ball.x), ballFloor: ball.f, cat: Math.round(cat.x), catFloor: cat.f, horse: Math.round(horse.x) }))
    } catch { /* no storage */ }
  }

  function setBall(b: Partial<BallState>) { Object.assign(ball, b, { n: ball.n + 1, src: me.id }); sendBall(); remember() }
  function setCat(k: Partial<CatState>) { Object.assign(cat, k, { n: cat.n + 1, src: me.id }); sendCat(); remember() }
  function setHorse(h: Partial<HorseState>) { Object.assign(horse, h, { n: horse.n + 1, src: me.id }); sendHorse(); remember() }
  function setRally(r: Rally) { Object.assign(rally, r, { at: scene.t }); net.send({ k: 'pong', id: me.id, ...r }) }
  /** Newest change wins; on a tie, the lower id. Huge jumps are someone messing about. */
  const newer = (m: { n: number; src: string }, cur: { n: number; src: string }) =>
    (cur.n < 0 || m.n < cur.n + 1000) && (m.n > cur.n || (m.n === cur.n && m.src < cur.src))

  const actorOf = (id: string) => (id === me.id ? me : others.get(id))
  const riding = (a: Actor = me) => horse.by === a.id
  const hand = (a: Actor = me) => handOf(a, riding(a))
  const speak = (a: Actor, text: string) => { a.say = text; a.sayAt = now() }
  const release = (id: string) => {
    if (ball.by === id) Object.assign(ball, { by: null, y: Math.max(BALL_R, ball.y), vx: 0, vy: 0 })
    if (cat.by === id) cat.by = null
    if (cat.to === id) cat.to = null
    if (horse.by === id) horse.by = null
  }
  function addDrop(d: Drop) {
    if (drops.some((x) => x.key === d.key)) return
    if (drops.length >= MAX_DROPS) drops.shift()
    drops.push(d)
  }
  function removeDrop(key: string) {
    const i = drops.findIndex((d) => d.key === key)
    return i < 0 ? null : drops.splice(i, 1)[0]
  }

  function receive(m: Msg) {
    if (m.id === me.id) return
    if (m.k === 'bye') { others.delete(m.id); return release(m.id) }
    if (m.k === 'hi') {
      share()
      for (const thing of [ball, cat, horse]) if (thing.n < 0) Object.assign(thing, { n: 0, src: me.id })
      sendBall(); sendCat(); sendHorse()
      if (scene.flowers) net.send({ k: 'garden', id: me.id, flowers: scene.flowers })
      // one person is enough to say what's lying around
      if ([...others.keys()].every((id) => id === m.id || me.id < id)) for (const d of drops) net.send({ k: 'drop', id: me.id, ...d })
      return
    }
    if (m.k === 'ball') {
      if (!newer(m, ball)) return
      const { x, f, y, vx, vy, by, n, src } = m
      Object.assign(ball, { x: clampX(x, f), f, y: Math.max(BALL_R, y), vx, vy, by, n, src })
      if (by !== me.id) aimAt = 0
      return
    }
    if (m.k === 'cat') {
      if (!newer(m, cat)) return
      const { x, f, by, to, n, src } = m
      Object.assign(cat, { x: clampX(x, f), f, by, to, n, src }); catStep = 0
      return
    }
    if (m.k === 'horse') { if (newer(m, horse)) { const { x, by, n, src } = m; Object.assign(horse, { x: clampX(x), by, n, src }) } return }
    if (m.k === 'garden') { if (m.flowers > scene.flowers) { scene.flowers = m.flowers; scene.bloomAt = now() } return }
    if (m.k === 'drop') return addDrop({ key: m.key, kind: m.kind, x: clampX(m.x, m.f), f: m.f })
    if (m.k === 'take') { removeDrop(m.key); return }
    let a = others.get(m.id)
    if (m.k === 's') {
      const x = clampX(m.x, m.f)
      if (!a) {
        if (others.size >= MAX_PEOPLE) return
        a = makeActor(m.id, false, x, now())
        others.set(m.id, a)
      }
      a.seen = now(); a.name = m.name; a.item = m.item
      a.err = x - a.x
      if (a.f !== m.f || Math.abs(a.err) > 320) { a.x = x; a.err = 0 }
      a.f = m.f; a.v = m.v; a.d = m.d
      if (m.act !== a.act) begin(a, m.act)
      return
    }
    if (!a) return
    a.seen = now()
    if (m.k === 'pong') { if (isPing(a.act)) Object.assign(rally, { to: m.to, solo: m.solo, count: m.count, at: now() }) }
    if (m.k === 'pet' && cat.by === m.id) cat.purr = now()
    if (m.k === 'feed') cat.fed = now()
    if (m.k === 'moo' && now() - scene.mooAt > 0.8) scene.mooAt = now()
    if (m.k === 'jump' && !a.y && !a.act) a.vy = 210
    // a bubble has to have been up for a moment before the same person can replace it
    if (m.k === 'say' && now() - a.sayAt > 0.7) { speak(a, m.text); if (visible) o.onHeard(a.name ? `${a.name}: ${m.text}` : m.text) }
  }

  function begin(a: Actor, act: Act | null) {
    // once it's off the hook it's yours, even if you walk away while it's still swinging in
    if (a.me && reelAt) { a.item = 'fish'; reelAt = 0 }
    // the seeds are thrown: the birds come down and finish, whatever you do next
    if (act === 'birds') { birds.seeds = [...birds.seeds.filter((s) => now() - s.at < 5), { at: now(), from: a.x }].slice(-4); birds.until = now() + 5 }
    a.act = act; a.at = now()
    if (act) { a.y = 0; a.vy = 0; if (!isStairs(act)) a.mug = 0 }
  }
  function finish(a: Actor) {
    const act = a.act
    begin(a, null)
    if (act === 'up') { a.f = 1; a.x = STAIRS.top }
    if (act === 'down') { a.f = 0; a.x = STAIRS.foot }
    if (act === 'coffee') { a.item = null; a.mug = now() + 25 }
    if (act === 'grill') a.item = 'cooked'
    if (act === 'milk') a.item = 'milk'
    if (act === 'eat' || act === 'drink') a.item = null
    if (act === 'garden' && a.me && scene.flowers < FLOWERS_MAX) {
      scene.flowers = Math.min(FLOWERS_MAX, scene.flowers + 3); scene.bloomAt = now()
      net.send({ k: 'garden', id: me.id, flowers: scene.flowers })
    }
    if (a.me) share()
  }
  const stop = () => { if (me.act) { begin(me, null); share() } }

  const carrying = (): 'ball' | 'cat' | Item | null => (ball.by === me.id ? 'ball' : cat.by === me.id ? 'cat' : me.item)
  const inKitchen = () => !me.f && me.x > HOUSE.left && me.x < 932

  /** Whether you could use this right now, given what's in your hands. */
  function can(t: Target): boolean {
    const h = carrying()
    if (t === 'up' || t === 'down') return !riding()
    if (t === 'horse') return !horse.by && !me.f
    if (t === 'cat' && (cat.by || cat.climb)) return false
    if (t === 'fridge' && me.item) return scene.fridge[me.item] < SHELF
    if (h === 'fish') return t === 'cat' || t === 'grill'
    if (h === 'cooked') return t === 'cat'
    if (h === 'milk') return t === 'coffee'
    if (h || t === 'coffee' || t === 'grill') return false
    if (t === 'ball') return !ball.by
    if (t === 'pingL' || t === 'pingR') return ![...others.values()].some((a) => a.act === t)
    return true
  }
  const nearestCow = (x: number) => (Math.abs(cows[0].x - x) < Math.abs(cows[1].x - x) ? cows[0] : cows[1])
  /** Where to stand for it, and on which floor. null: it's gone. */
  function placeOf(t: Target): { x: number; f: Floor } | null {
    if (t === 'meena') return { x: meena.x + (me.x < meena.x ? -24 : 24), f: 0 }
    if (t === 'milk') { const k = nearestCow(me.x); return { x: k.x + (me.x < k.x ? -38 : 38), f: 0 } }
    if (t === 'ball') return ball
    if (t === 'cat') return cat
    if (t === 'horse') return { x: horse.x, f: 0 }
    if (t.startsWith('drop:')) return drops.find((d) => `drop:${d.key}` === t) ?? null
    return spotOf(t as Act) ?? null
  }
  /** The closest usable thing within reach. */
  function nearest(): Target | null {
    const found: [Target, number][] = SPOTS.filter((s) => s.f === me.f).map((s) => [s.act, Math.abs(s.x - me.x)])
    const add = (t: Target, x: number, pull = 4) => found.push([t, Math.abs(x - me.x) - pull])
    if (ball.f === me.f && ball.y < 60) add('ball', ball.x)
    if (cat.f === me.f) add('cat', cat.x)
    if (!me.f) { add('horse', horse.x); add('meena', meena.x, 6); add('milk', nearestCow(me.x).x, 14) }
    for (const d of drops) if (d.f === me.f) add(`drop:${d.key}`, d.x, 14) // so what you just put down wins over the spot you're at
    return found.filter(([t, d]) => d < REACH && can(t)).sort((a, b) => a[1] - b[1])[0]?.[0] ?? null
  }

  function act(a: Act, hands = false) {
    me.v = 0; auto = hands
    begin(me, a)
    if (a === 'fish') { scene.bite = false; hunter = -1; biteAt = now() + 0.8 + Math.random() * 2.5 }
    if (a === 'fridge' && !scene.fridge[scene.pick]) nextPick()
    if (a === 'read') opened = false
    share()
  }
  function stock(kind: Item, by: 1 | -1) {
    scene.fridge = openFridge() // another tab may have used it
    scene.fridge[kind] = Math.min(SHELF, Math.max(0, scene.fridge[kind] + by))
    try { localStorage.setItem(FRIDGE, JSON.stringify(scene.fridge)) } catch { /* no storage */ }
  }
  /** Point at the next thing in the fridge that there is any of. */
  function nextPick() {
    const at = ITEMS.indexOf(scene.pick)
    for (let i = 1; i <= ITEMS.length; i++) { const k = ITEMS[(at + i) % ITEMS.length]; if (scene.fridge[k]) { scene.pick = k; return } }
  }
  function take(t: Target, hands = false) {
    if (t === 'up' || t === 'down') return act(t)
    goal = null
    if (t === 'ball') { me.mug = 0; return setBall({ by: me.id, vx: 0, vy: 0 }) }
    if (t === 'horse') { me.x = horse.x; setHorse({ by: me.id }); return share() }
    if (t === 'cat') {
      if (!me.item) { me.mug = 0; return setCat({ by: me.id, to: null }) }
      // fish, raw or grilled: Kitty isn't fussy
      me.item = null; me.d = cat.x < me.x ? -1 : 1
      cat.fed = now(); cat.d = me.d === 1 ? -1 : 1
      setCat({ to: null }); net.send({ k: 'feed', id: me.id })
      return share()
    }
    if (t.startsWith('drop:')) {
      const d = removeDrop(t.slice(5))
      if (!d) return
      me.item = d.kind; me.mug = 0
      net.send({ k: 'take', id: me.id, key: d.key })
      return share()
    }
    if (t === 'meena') {
      me.v = 0; me.d = meena.x < me.x ? -1 : 1
      me.x = meena.x - me.d * 30 // a step back, so you can see each other
      if (now() - scene.mooAt > 0.8) { scene.mooAt = now(); net.send({ k: 'moo', id: me.id }) }
      return share()
    }
    if (t === 'milk') {
      const k = nearestCow(me.x)
      me.d = me.x < k.x ? 1 : -1; me.x = k.x - me.d * 38
      return act('milk', hands)
    }
    if (t === 'fridge' && me.item) { scene.pick = me.item; stock(me.item, 1); me.item = null }
    const s = spotOf(t as Act)!
    me.x = s.x; me.d = s.d
    act(s.act, hands)
    if (t === 'slip') o.onSlip()
  }

  function putDown() {
    const x = clampX(me.x + me.d * 12, me.f), f = me.f
    aimAt = 0
    if (ball.by === me.id) setBall({ by: null, x, f, y: hand().y, vx: 0, vy: 0 })
    else if (cat.by === me.id) setCat({ by: null, to: null, x, f })
    else if (me.item) {
      const d: Drop = { key: crypto.randomUUID().slice(0, 12), kind: me.item, x: Math.round(x), f }
      me.item = null; addDrop(d)
      net.send({ k: 'drop', id: me.id, ...d }); share()
    }
  }
  /** Leaves the horse a step behind, so the next F doesn't put you straight back on. */
  function dismount() {
    setHorse({ by: null, x: clampX(me.x - me.d * 36) })
    share()
  }

  /** Launch speed swings up and down while E is held, so you let go when the dots land where you want. */
  function launch() {
    const p = ((scene.t - aimAt) / 2.6) % 1, k = p < 0.5 ? p * 2 : 2 - p * 2
    const speed = 150 + k * 390, r = (angle * Math.PI) / 180, h = hand()
    return { x: h.x, y: h.y + 10, vx: Math.cos(r) * speed * me.d, vy: Math.sin(r) * speed }
  }
  function path(): [number, number][] {
    const l = launch(), out: [number, number][] = []
    let far = 0, px = l.x, py = l.y
    for (let t = 0; t < 3; t += 0.008) {
      const x = l.x + l.vx * t, y = l.y + l.vy * t - (GRAVITY * t * t) / 2
      if (y < BALL_R || (me.f && (y > CEILING || x < low(1) || x > high(1)))) break
      far += Math.hypot(x - px, y - py); px = x; py = y
      if (far > 9) { out.push([x, y + me.f * UP]); far = 0 }
    }
    return out
  }

  function moveBall(dt: number) {
    if (ball.by) {
      const a = actorOf(ball.by)
      if (a) { const h = hand(a); ball.x = h.x; ball.y = h.y; ball.f = a.f; orphan.ball = 0 }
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
      if (ball.x < low(ball.f) || ball.x > high(ball.f)) { ball.x = clampX(ball.x, ball.f); ball.vx *= -0.6 }
      if (ball.f) { if (ball.y > CEILING) { ball.y = CEILING; ball.vy = -Math.abs(ball.vy) * 0.6 } }
      else {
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
      }
      if (ball.y <= BALL_R && !ball.vy && Math.abs(ball.vx) < 5) { ball.vx = 0; if (ball.src === me.id) setBall({}); break }
    }
  }

  function moveCat(dt: number) {
    cat.running = false; cat.climb = 0
    const owner = cat.by ?? cat.to, a = owner ? actorOf(owner) : undefined
    if (owner && !a) { if ((orphan.cat += dt) > 2) release(owner) } else orphan.cat = 0
    if (cat.by) { catStep = 0; if (a) { cat.x = a.x; cat.f = a.f; cat.d = a.d } return }
    const from = cat.f ? STAIRS.top : STAIRS.foot, to = cat.f ? STAIRS.foot : STAIRS.top
    if (catStep || (a && a.f !== cat.f && Math.abs(cat.x - from) < 3)) {
      catStep += dt; cat.running = true; cat.d = cat.f ? -1 : 1
      if (catStep >= 1) { cat.x = to; cat.f = cat.f ? 0 : 1; catStep = 0 }
      else { cat.x = from + (to - from) * catStep; cat.climb = cat.f ? 1 - catStep : catStep }
      return
    }
    if (!a) return
    const gap = (a.f === cat.f ? a.x : from) - cat.x
    if (Math.abs(gap) > (a.f === cat.f ? 20 : 0)) { cat.d = gap > 0 ? 1 : -1; cat.x += cat.d * Math.min(CAT_SPEED * dt, Math.abs(gap)); cat.running = true }
    else if (!a.v && !isStairs(a.act)) { cat.to = null; cat.purr = scene.t; if (a.me) setCat({}) }
  }

  function moveHorse(dt: number) {
    if (!horse.by) return
    const a = actorOf(horse.by)
    if (a) { horse.x = a.x; horse.d = a.d; orphan.horse = 0 }
    else if ((orphan.horse += dt) > 2) release(horse.by)
  }

  /** Fishing, the library and table tennis: whatever depends on time passing while you do it. */
  function activities() {
    const t = scene.t
    if (me.act === 'read' && !opened && t - me.at > 1.4 && o.hasPosts()) { opened = true; o.onRead() }

    if (isPing(me.act)) {
      const due = rally.at + flight(rally), mine = side()
      if (!rally.to) { /* waiting for a serve */ }
      else if (rally.to === mine) { if (t > due + SWING) setRally({ to: null, solo: rally.solo, count: rally.count }) }
      else if (rival()) { if (t > due + 1.5) setRally({ to: null, solo: false, count: rally.count }) }
      // on your own, the practice partner returns it, and slips up more as the rally goes on
      else if (t >= due && Math.random() > Math.min(0.3, 0.03 + rally.count * 0.008)) setRally({ to: mine, solo: true, count: rally.count + 1 })
      else if (t >= due) setRally({ to: null, solo: true, count: rally.count })
    } else if ((rally.to || rally.count) && ![...others.values()].some((a) => isPing(a.act))) Object.assign(rally, { to: null, count: 0 })
  }
  const side = () => (me.act === 'pingL' ? 'L' : 'R')
  /** Whether a visitor is on the other side of the table. */
  const rival = () => { const act = side() === 'L' ? 'pingR' : 'pingL'; return [...others.values()].some((a) => a.act === act) }

  function moveBirds(dt: number) {
    birds.down = birds.down.map((p, i) => {
      const wanted = scene.t < birds.until - 0.5 + i * 0.15 && (p > 0 || scene.t > birds.until - 4.4 + i * 0.15)
      return Math.min(1, Math.max(0, p + (wanted ? dt : -dt) / 0.85))
    })
  }

  function moveFish(dt: number) {
    const t = scene.t, fishing = me.act === 'fish'
    const hook = { x: me.x + me.d * HOOK.x - me.d * 7, y: HOOK.y }
    scene.reel = reelAt ? Math.min(1, (t - reelAt) / REEL) : -1
    if (reelAt && t - reelAt > REEL) stop() // begin() hands you the fish
    if (!fishing || reelAt) { scene.bite = false; hunter = -1 }
    else if (scene.bite) { if (t > biteAt + BITE) { scene.bite = false; hunter = -1; biteAt = t + 1.5 + Math.random() * 2.5 } }
    else if (hunter < 0 && t >= biteAt) {
      // the nearest one notices
      const by = scene.fish.map((f, i) => [f.shy ? 1e4 : Math.abs(f.x - hook.x), i]).sort((a, b) => a[0] - b[0])[0]
      if (by[0] < 1e4) hunter = by[1]
    }
    scene.fish.forEach((f, i) => {
      if (i === hunter) {
        const dx = hook.x - f.x, dy = hook.y - f.y, far = Math.hypot(dx, dy)
        if (scene.bite) { f.x = hook.x + Math.sin(t * 26) * 0.8; f.y = hook.y - 1; return }
        // quick at first, wary near the hook
        const go = Math.min(far, (far > 26 ? 46 : 20) * dt)
        if (far > 1.5) { f.x += (dx / far) * go; f.y += (dy / far) * go; if (Math.abs(dx) > 2) f.d = dx > 0 ? 1 : -1 }
        else { f.d = me.d; scene.bite = true; biteAt = t }
        return
      }
      f.shy = Math.max(0, f.shy - dt / 6)
      const mid = (POND.left + POND.right) / 2, wide = 74 - i * 7
      if (!o.reduceMotion) f.x += f.d * (9 + i * 2.5) * dt
      if ((f.x - mid) * f.d > wide) f.d = f.d > 0 ? -1 : 1
      f.y += (-13 - ((i * 7) % 17) * 0.8 - f.y) * Math.min(1, dt)
    })
  }

  function moveCows(dt: number) {
    cows.forEach((k, i) => {
      const milker = [me, ...others.values()].find((a) => a.act === 'milk' && i < 2 && nearestCow(a.x + a.d * 38) === k)
      k.walking = false
      if (milker) { k.d = milker.d; return }
      if (k === meena && scene.t - scene.mooAt < SAY_SECS) return
      const gap = stroll(i) - k.x
      if (Math.abs(gap) > 140) k.x += gap // back after the tab was asleep
      else if (Math.abs(gap) > 0.05) { k.d = gap > 0 ? 1 : -1; k.x += k.d * Math.min(Math.abs(gap), COW_SPEED * 1.4 * dt); k.walking = true }
    })
  }
  function swing() {
    if (scene.t - swungAt < 0.3) return
    swungAt = scene.t
    const mine = side(), theirs = mine === 'L' ? 'R' : 'L'
    const visitor = rival()
    const next = (count: number) => setRally({ to: theirs, solo: !visitor, count })
    if (!rally.to) next(0)
    else if (rally.to === mine && Math.abs(scene.t - rally.at - flight(rally)) < SWING) next(rally.count + 1)
  }

  function step(a: Actor, dt: number) {
    if (a.act && scene.t - a.at > SECS[a.act] && (a.me || !isHeld(a.act))) finish(a)
    if (a.act && isStairs(a.act)) {
      const p = Math.min(1, (scene.t - a.at) / SECS.up), up = a.act === 'up'
      a.x = STAIRS.foot + (STAIRS.top - STAIRS.foot) * (up ? p : 1 - p); a.d = up ? 1 : -1; a.err = 0
    } else if (a.act) { a.x += a.err; a.err = 0 }
    else {
      const fix = a.err * Math.min(1, dt * 6)
      a.err -= fix
      a.x = clampX(a.x + a.v * (riding(a) ? RIDE : WALK) * dt + fix, a.f)
    }
    if (a.vy || a.y) { a.y += a.vy * dt; a.vy -= 700 * dt; if (a.y <= 0) { a.y = 0; a.vy = 0 } }
    if (a.say && scene.t - a.sayAt > SAY_SECS) a.say = ''
  }

  function steer(dt: number) {
    if (isStairs(me.act)) { if (held) goal = null; return }
    let v: -1 | 0 | 1 = held
    if (aimAt) {
      if (held && held !== me.d) { me.d = held; share() }
      v = 0; goal = null
      angle = Math.min(84, Math.max(15, angle + tilt * 55 * dt))
    } else if (held) goal = null
    else if (goal) {
      if (goal.then) { const p = placeOf(goal.then); if (p) { goal.x = clampX(p.x, p.f); goal.f = p.f } else goal.then = null }
      const climb = goal.f !== me.f
      const x = !climb ? goal.x : goal.f ? STAIRS.foot : STAIRS.top, gap = x - me.x
      if (Math.abs(gap) <= (riding() ? RIDE : WALK) * dt + 1) {
        const { then, f } = goal
        me.x = x
        if (me.act) stop()
        if (climb) { if (riding()) dismount(); return take(f ? 'up' : 'down') }
        goal = null
        if (then) { me.v = 0; if (riding()) dismount(); if (can(then)) take(then, true); return share() }
      } else v = gap > 0 ? 1 : -1
    }
    if (v && me.act) begin(me, null)
    if (v !== me.v) { me.v = v; if (v) me.d = v; share() }
  }

  const NAMES: Record<Item, string> = { fish: 'fish', cooked: 'grilled fish', milk: 'milk' }
  function hint() {
    const { act: doing } = me
    if (doing === 'fish') return reelAt ? '' : scene.bite ? 'F  pull!' : hunter >= 0 ? 'here comes one…     F  stop' : 'wait for a bite     F  stop'
    if (doing === 'fridge') {
      const kinds = ITEMS.filter((k) => scene.fridge[k])
      return !kinds.length ? 'the fridge is empty     F  close' : `F  take the ${NAMES[scene.pick]}${kinds.length > 1 ? '     E  next' : ''}`
    }
    if (doing === 'read') return o.hasPosts() ? 'opening the blog…' : 'no posts yet     F  stop'
    if (isPing(doing)) return !rally.to ? 'E  serve     F  stop' : rally.to === side() ? 'E  hit' : ''
    if (doing) return SECS[doing] === Infinity ? 'F  stop' : ''
    if (aimAt) return ''
    const h = carrying(), nearStairs = !me.f && Math.abs(me.x - STAIRS.foot) < REACH
    if (riding()) return nearStairs ? "Moyna can't use the stairs     F  get off" : h === 'ball' ? 'hold E  aim     F  get off' : 'F  get off'
    const n = nearest(), kind = n?.startsWith('drop:') ? drops.find((d) => `drop:${d.key}` === n)?.kind : null
    const f = !n ? (h ? 'F  put down' : '')
      : kind ? `F  pick up the ${NAMES[kind]}`
      : n === 'ball' ? 'F  pick up'
      : n === 'cat' ? (me.item ? 'F  give it to Kitty' : 'F  pick up Kitty')
      : n === 'horse' ? 'F  ride Moyna'
      : n === 'meena' ? 'F  say hi to Meena'
      : n === 'milk' ? 'hold F  milk the cow'
      : n === 'fridge' && me.item ? 'F  put it in the fridge'
      : n === 'garden' || n === 'grill' ? `hold F  ${spotOf(n)!.label}`
      : `F  ${spotOf(n as Act)!.label}`
    const e = h === 'ball' ? 'hold E  aim' : h === 'cat' ? 'E  pet' : h === 'cooked' ? 'E  eat' : h === 'milk' && inKitchen() ? 'E  drink' : ''
    if (!h && !n && !me.f) {
      if (Math.abs(me.x - spotOf('coffee')!.x) < REACH) return 'coffee needs milk, try the cows'
      if (Math.abs(me.x - spotOf('grill')!.x) < REACH) return 'catch a fish to grill'
    }
    if (me.item && n !== 'fridge' && !me.f && Math.abs(me.x - spotOf('fridge')!.x) < 12) return `no room for more ${NAMES[me.item]}`
    return [e, f].filter(Boolean).join('     ')
  }

  function frame() {
    raf = requestAnimationFrame(frame)
    const t = now(), dt = Math.min(0.05, t - last)
    last = t; scene.t = t
    if (!o.reduceMotion) scene.ambient += dt
    steer(dt)
    step(me, dt)
    for (const a of others.values()) { step(a, dt); if (t - a.seen > GONE) { others.delete(a.id); release(a.id) } }
    activities()
    moveBirds(dt); moveFish(dt); moveCows(dt)
    moveHorse(dt); moveBall(dt); moveCat(dt)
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
  const leave = () => {
    if (riding()) dismount()
    if (ball.by === me.id || cat.by === me.id) putDown()
    net.send({ k: 'bye', id: me.id })
  }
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
  /** F goes down. `click`: a button press that won't be followed by letting go. */
  function pressF(click = false) {
    if (isStairs(me.act)) return
    if (reelAt) return
    if (me.act === 'fish' && scene.bite) {
      // up it comes; another swims in from the deep end later
      const f = scene.fish[hunter]
      f.shy = 1; f.x = f.x > (POND.left + POND.right) / 2 ? POND.left + 45 : POND.right - 45; f.y = -26
      hunter = -1; scene.bite = false; reelAt = scene.t; scene.reel = 0
      return
    }
    if (me.act === 'fridge' && scene.fridge[scene.pick]) { me.item = scene.pick; stock(scene.pick, -1); return stop() }
    if (me.act) return stop()
    if (riding()) return dismount()
    const n = nearest()
    if (n) take(n, click)
    else putDown()
  }

  return {
    hold(v: -1 | 0 | 1) { held = v },
    /** Raise or lower the throw while aiming. */
    tilt(v: -1 | 0 | 1) { tilt = v },
    aiming: () => aimAt > 0,
    jump() { if (!me.y && !me.act && !aimAt) { me.vy = 210; net.send({ k: 'jump', id: me.id }) } },
    /** Take the stairs, if you're standing at them. */
    climb(up: boolean) {
      if (me.act || aimAt || riding() || me.f === (up ? 1 : 0) || Math.abs(me.x - (up ? STAIRS.foot : STAIRS.top)) > REACH) return false
      take(up ? 'up' : 'down')
      return true
    },
    rename(name: string) { me.name = clip(name, NAME_MAX); share() },
    use: pressF,
    /** F comes up: watering and milking stop unless the bar was full. */
    unuse() { if (isHeld(me.act) && !auto) stop() },
    /** E goes down: aim the ball, hit, pet, eat or drink what you have, or call Kitty. */
    call() {
      if (isPing(me.act)) return swing()
      if (me.act === 'fridge') return nextPick()
      if (me.act) return
      const h = carrying()
      if (h === 'ball') { aimAt = scene.t; me.v = 0; goal = null; share() }
      else if (h === 'cat') { cat.purr = now(); net.send({ k: 'pet', id: me.id }) }
      else if (h === 'cooked') { goal = null; act('eat') }
      else if (h === 'milk' && inKitchen()) { goal = null; act('drink') }
      else { say('pspsps Kitty'); if (!cat.by) setCat({ to: me.id }) }
    },
    /** E comes up: let the ball go. */
    throw() {
      if (!aimAt) return
      const l = launch()
      aimAt = 0
      if (ball.by === me.id) setBall({ ...l, f: me.f, by: null })
    },
    cancelAim() { aimAt = 0; tilt = 0 },
    /** A click, in CSS pixels from the canvas's top left corner. */
    tap(px: number, py: number) {
      if (aimAt || isStairs(me.act)) return
      const k = H / canvas.clientHeight, x = me.x + (px - canvas.clientWidth / 2) * k, y = G - py * k
      const f: Floor = y > UP - 3 && x > HOUSE.left && x < HOUSE.right ? 1 : 0
      const things: [Target, number][] = SPOTS.filter((s) => s.f === f).map((s) => [s.act, Math.abs(s.at - x) / (s.r ?? 20)])
      const add = (t: Target, at: number, r: number) => things.push([t, Math.abs(at - x) / r])
      if (!ball.by && ball.f === f) add('ball', ball.x, 22)
      if (!cat.by && cat.f === f) add('cat', cat.x, 22)
      if (!f) {
        if (!horse.by) add('horse', horse.x, 32)
        add('meena', meena.x, 24); for (const k of cows.slice(0, 2)) add('milk', k.x, 30)
      }
      for (const d of drops) if (d.f === f) add(`drop:${d.key}`, d.x, 16)
      const best = things.filter(([, d]) => d < 1).sort((a, b) => a[1] - b[1])[0]?.[0]
      if (best && best === me.act) { if (isPing(me.act)) swing(); else if (scene.bite || me.act === 'fridge') pressF(); return }
      goal = { x: clampX(x, f), f, then: best ?? null }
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
    peek: () => structuredClone({
      me, ball, cat, horse, drops, rally, cows, birds, fish: scene.fish, reel: scene.reel, mooAt: scene.mooAt, fridge: scene.fridge, pick: scene.pick, bite: scene.bite, flowers: scene.flowers, swishAt: scene.swishAt,
      aim: scene.aim, hint: scene.hint, t: scene.t, due: rally.at + flight(rally), others: [...others.values()],
    }),
    destroy() {
      leave(); net.close(); cancelAnimationFrame(raf); clearInterval(beat); ro.disconnect()
      window.removeEventListener('pagehide', leave); document.removeEventListener('visibilitychange', back)
    },
  }
}
export type World = ReturnType<typeof createWorld>
