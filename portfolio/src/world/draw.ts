// All the drawing for the scene: thin ink lines on paper, small stick figures, one accent colour for you.
// World units: x runs along the ground, y is height above it.
import { FLOWERS_MAX, type Act, type BallState, type CatState } from './net'

export const H = 270
export const G = 218          // where the ground line sits, from the top
export const MIN_X = 30
export const MAX_X = 1700
export const BALL_R = 6
export const HOOP = { board: 118, rim: 122, tip: 146, y: 94 }
export const HOLD_SECS = 5

export type Spot = { act: Act; x: number; d: -1 | 1; at: number; label: string; secs: number }
/** x: where you stand. at: where the thing itself is. secs = Infinity: until you stop. */
export const SPOTS: Spot[] = [
  { act: 'bench', x: 420, d: 1, at: 420, label: 'sit', secs: Infinity },
  { act: 'birds', x: 530, d: 1, at: 562, label: 'feed the birds', secs: 5.5 },
  { act: 'slip', x: 672, d: 1, at: 690, label: 'drop a slip', secs: 0.4 },
  { act: 'coffee', x: 842, d: 1, at: 862, label: 'brew coffee', secs: 4.5 },
  { act: 'laptop', x: 1000, d: 1, at: 1024, label: 'use the laptop', secs: Infinity },
  { act: 'shower', x: 1160, d: 1, at: 1160, label: 'take a shower', secs: Infinity },
  { act: 'garden', x: 1308, d: 1, at: 1340, label: 'hold to water', secs: HOLD_SECS },
]
export const spotOf = (act: Act) => SPOTS.find((s) => s.act === act)!

export type Actor = {
  id: string; me: boolean; name: string
  x: number; y: number; vy: number
  v: -1 | 0 | 1; d: -1 | 1
  err: number            // distance still to blend in after a network correction
  act: Act | null; at: number
  mug: number            // carrying coffee until this time
  say: string; sayAt: number
  seen: number
}
export type Scene = {
  t: number; ambient: number; actors: Actor[]
  ball: BallState; cat: CatState & { d: -1 | 1; running: boolean; purr: number }
  flowers: number; bloomAt: number; swishAt: number
  aim: [number, number][] | null
  hint: string
}

export const SAY_SECS = 3.5
const PAPER = '#e4d9c1', INK = '#1c1a17', PROP = '#5d503c', FAINT = 'rgba(93,80,60,.45)', LEAF = '#6b5c43', RED = '#bc3b38'
const FONT = "'Schibsted Grotesk', system-ui, sans-serif"

type C = CanvasRenderingContext2D
/** Polyline in world coordinates. */
function line(c: C, pts: number[], color = PROP, w = 1.4) {
  c.beginPath(); c.moveTo(pts[0], G - pts[1])
  for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], G - pts[i + 1])
  c.strokeStyle = color; c.lineWidth = w; c.stroke()
}
function ring(c: C, x: number, y: number, r: number, color = PROP, fill?: string, w = 1.4) {
  c.beginPath(); c.arc(x, G - y, r, 0, 7)
  if (fill) { c.fillStyle = fill; c.fill() }
  c.strokeStyle = color; c.lineWidth = w; c.stroke()
}
function rect(c: C, x: number, y: number, w: number, h: number, fill?: string, color = PROP) {
  if (fill) { c.fillStyle = fill; c.fillRect(x, G - y - h, w, h) }
  c.strokeStyle = color; c.lineWidth = 1.4; c.strokeRect(x, G - y - h, w, h)
}
const noise = (i: number) => { const s = Math.sin(i * 127.1) * 43758.5453; return s - Math.floor(s) }
const mix = (a: number, b: number, p: number) => a + (b - a) * Math.min(1, Math.max(0, p))
const ease = (p: number) => { const q = Math.min(1, Math.max(0, p)); return q * q * (3 - 2 * q) }
const since = (s: Scene, act: Act) => s.actors.reduce((m, a) => (a.act === act ? Math.max(m, s.t - a.at) : m), -1)

/** A wisp of steam or smoke: one wavy line that drifts up. */
function wisp(c: C, x: number, y: number, t: number, h: number, color = FAINT) {
  c.beginPath()
  for (let i = 0; i <= 10; i++) { const p = i / 10, px = x + Math.sin(p * 7 - t * 2.4) * 3 * p; if (i) c.lineTo(px, G - y - p * h); else c.moveTo(px, G - y) }
  c.strokeStyle = color; c.lineWidth = 1.3; c.stroke()
}

function cloud(c: C, x: number, y: number, k: number) {
  c.save(); c.translate(x, y); c.scale(k, k); c.beginPath(); c.moveTo(6, 22)
  c.bezierCurveTo(-3, 22, -3, 10, 7, 10); c.bezierCurveTo(8, 0, 24, -2, 27, 8); c.bezierCurveTo(33, 3, 44, 6, 43, 14); c.bezierCurveTo(52, 14, 52, 22, 45, 22); c.closePath()
  c.strokeStyle = 'rgba(93,80,60,.3)'; c.lineWidth = 1.3 / k; c.stroke(); c.restore()
}

function tree(c: C, x: number, h: number) {
  c.fillStyle = PROP; c.fillRect(x - 2.5, G - h * 0.5, 5, h * 0.5)
  c.save(); c.translate(x, G - h * 0.68); c.scale(h / 76, h / 76); c.beginPath(); c.moveTo(-16, 20)
  c.bezierCurveTo(-28, 14, -29, -2, -19, -8); c.bezierCurveTo(-16, -22, -2, -25, 3, -19); c.bezierCurveTo(14, -25, 24, -14, 21, -6); c.bezierCurveTo(30, 0, 27, 16, 15, 20); c.closePath()
  c.fillStyle = LEAF; c.fill(); c.restore()
}

function hoop(c: C, s: Scene) {
  const { board, rim, tip, y } = HOOP
  line(c, [100, 0, 100, 112, board, 112], PROP, 2)
  line(c, [board, y - 6, board, y + 34], PROP, 2.6)
  line(c, [board, y, tip, y], RED, 2)
  const e = s.t - s.swishAt, k = e < 0.6 ? Math.sin(e * 22) * 4 * (1 - e / 0.6) : 0
  for (let i = 0; i < 4; i++) line(c, [rim + i * 8, y, rim + 4 + i * 5.3 + k, y - 18], PROP, 1)
  line(c, [rim + 2, y - 7, tip - 2 + k * 0.4, y - 7], PROP, 0.8); line(c, [rim + 3 + k, y - 13, tip - 4 + k, y - 13], PROP, 0.8)
}

function ballAt(c: C, x: number, y: number) {
  c.save(); c.translate(x, G - y); c.rotate(x / BALL_R)
  c.beginPath(); c.arc(0, 0, BALL_R, 0, 7); c.fillStyle = PAPER; c.fill(); c.strokeStyle = INK; c.lineWidth = 1.5; c.stroke()
  c.lineWidth = 1; c.beginPath(); c.moveTo(-BALL_R, 0); c.lineTo(BALL_R, 0); c.moveTo(0, -BALL_R); c.lineTo(0, BALL_R); c.stroke()
  c.restore()
}

function bird(c: C, x: number, y: number, d: number, t: number, flying: boolean, peck: number) {
  c.save(); c.translate(x, G - y); c.scale(d, 1); c.strokeStyle = INK; c.lineWidth = 1.2; c.fillStyle = PAPER
  if (!flying) { c.beginPath(); c.moveTo(-1, 0); c.lineTo(-1, -3); c.moveTo(2, 0); c.lineTo(2, -3); c.stroke() }
  c.beginPath(); c.moveTo(-9, -7); c.quadraticCurveTo(-3, -11, 3, -8); c.quadraticCurveTo(5, -3, -1, -2.6); c.quadraticCurveTo(-6, -3, -9, -7); c.fill(); c.stroke()
  c.beginPath(); c.arc(4.5, -9 + peck, 2.3, 0, 7); c.fill(); c.moveTo(6.8, -9 + peck); c.lineTo(9.4, -8.2 + peck); c.stroke()
  if (flying) { c.beginPath(); c.moveTo(-3, -8); c.lineTo(-5, -8 + Math.sin(t * 36 + x) * 8); c.lineTo(1, -8); c.stroke() }
  c.restore()
}
function birds(c: C, s: Scene) {
  tree(c, 590, 104); line(c, [590, 58, 556, 66], PROP, 2)
  const e = since(s, 'birds'), from = s.actors.find((a) => a.act === 'birds')?.x ?? 530
  if (e > 0.4 && e < 4.6) for (let i = 0; i < 8; i++) {
    const p = Math.min(1, (e - 0.4) * 2 - i * 0.05)
    if (p > 0 && e < 2.4 + i * 0.25) ring(c, mix(from + 10, 548 + i * 5, p), mix(26, 1, p) + Math.sin(p * Math.PI) * 9, 0.7, INK)
  }
  for (let i = 0; i < 3; i++) {
    const down = e < 0 ? 0 : ease((e - 0.7 - i * 0.15) / 0.8) * (1 - ease((e - 4.4) / 0.8))
    const flying = down > 0.01 && down < 0.99
    bird(c, mix(560 + i * 11, 551 + i * 16, down), mix(65 - i * 2.6, 0, down) + Math.sin(down * Math.PI) * 10, i % 2 ? 1 : -1, s.t, flying, down >= 0.99 ? Math.max(0, Math.sin(s.t * 9 + i * 2)) * 5 : 0)
  }
}

function house(c: C, s: Scene) {
  const L = 770, R = 1240, T = 92
  // roof, chimney, outer walls with open doorways
  line(c, [L - 16, T - 5, 1005, 164, R + 16, T - 5], PROP, 2); line(c, [L, T, R, T])
  ring(c, 1005, 124, 9); line(c, [996, 124, 1014, 124], PROP, 1); line(c, [1005, 115, 1005, 133], PROP, 1)
  line(c, [862, 123, 862, 148, 878, 148, 878, 128]); wisp(c, 870, 151, s.ambient, 30)
  for (const x of [L, R]) line(c, [x, T, x, 56], PROP, 2)
  for (const x of [932, 1092]) line(c, [x, T, x, 56])
  // kitchen
  rect(c, 846, 0, 62, 26, PAPER); line(c, [842, 26, 912, 26], PROP, 2); line(c, [877, 0, 877, 26], PROP, 1); ring(c, 872, 14, 0.8); ring(c, 882, 14, 0.8)
  line(c, [808, T, 808, 80], PROP, 1); line(c, [800, 72, 804, 80, 812, 80, 816, 72, 800, 72])
  line(c, [850, 62, 902, 62]); for (let i = 0; i < 3; i++) { rect(c, 856 + i * 15, 62, 7, 7); line(c, [863 + i * 15, 68, 866 + i * 15, 67, 863 + i * 15, 64], PROP, 1) }
  const brew = since(s, 'coffee')
  line(c, [870, 27, 870, 50, 888, 50, 888, 27]); line(c, [870, 43, 888, 43], PROP, 1); ring(c, 884, 46.5, 1, brew >= 0 ? RED : PROP)
  if (brew < 3.3) rect(c, 875, 27, 6, 5, PAPER)
  if (brew > 0.6 && brew < 3) line(c, [878, 43, 878, 32], INK, 1.2)
  if (brew > 1) { wisp(c, 876, 52, s.t, 16); wisp(c, 882, 52, s.t + 1, 12) }
  // study
  rect(c, 950, 62, 24, 17); line(c, [953, 65, 960, 73, 964, 68, 967, 71, 971, 65], PROP, 1)
  line(c, [1040, 60, 1080, 60]); [9, 11, 8, 10, 9, 11].forEach((h, i) => rect(c, 1044 + i * 5, 60, 4, h))
  line(c, [991, 30, 993, 14, 1006, 14]); line(c, [993, 14, 992, 0]); line(c, [1005, 14, 1006, 0])
  line(c, [1012, 23, 1056, 23], PROP, 2); line(c, [1016, 23, 1015, 0]); line(c, [1052, 23, 1053, 0])
  const on = since(s, 'laptop')
  line(c, [1020, 24.5, 1033, 24.5, 1038, 37], INK, 1.8)
  if (on >= 0) for (let i = 0; i < 3; i++) { const p = (s.t * 0.5 + i / 3) % 1; c.globalAlpha = 1 - p; c.fillStyle = INK; c.font = `10px 'JetBrains Mono', monospace`; c.textAlign = 'center'; c.fillText(['{ }', '</>', ';'][i], 1030 + Math.sin(i * 3 + p * 3) * 7, G - 42 - p * 24); c.globalAlpha = 1 }
  // bathroom
  line(c, [1110, 28, 1112, 21, 1124, 21, 1126, 28, 1110, 28]); line(c, [1118, 21, 1118, 0]); line(c, [1118, 28, 1118, 33, 1122, 33], PROP, 1); ring(c, 1118, 54, 8)
  line(c, [1188, 6, 1188, 74, 1164, 74, 1164, 70], PROP, 1.6); line(c, [1159, 67, 1169, 67, 1166, 70, 1162, 70, 1159, 67])
  line(c, [1206, 52, 1226, 52]); line(c, [1210, 52, 1210, 34, 1222, 34, 1222, 52])
}
/** Drawn over the person: water and the shoulder-high curtain. */
function showerFront(c: C, s: Scene) {
  const on = since(s, 'shower')
  if (on >= 0) {
    for (let i = 0; i < 9; i++) { const p = (s.t * 1.8 + noise(i)) % 1, x = 1158 + noise(i + 40) * 12; line(c, [x, 66 - p * 32, x, 62 - p * 32], INK, 1) }
    wisp(c, 1148, 44, s.t, 30); wisp(c, 1176, 40, s.t + 2, 34)
  }
  const w = on < 0 ? 10 : mix(10, 50, ease(on * 2.2))
  line(c, [1134, 31, 1188, 31], PROP, 1.6)
  c.fillStyle = PAPER; c.fillRect(1136, G - 31, w, 26)
  for (let i = 0; i <= 6; i++) { const x = 1136 + (w * i) / 6; c.beginPath(); c.moveTo(x, G - 31); c.quadraticCurveTo(x + (i % 2 ? 1.5 : -1.5), G - 18, x, G - 5); c.strokeStyle = PROP; c.lineWidth = 1; c.stroke() }
  line(c, [1132, 8, 1134, 0, 1190, 0, 1192, 8], PROP, 1.6)
}

function garden(c: C, s: Scene) {
  line(c, [1328, 0, 1328, 7, 1456, 7, 1456, 0], PROP, 1.6)
  for (let i = 0; i < FLOWERS_MAX; i++) {
    const x = 1335 + i * 10.4, open = i < s.flowers
    const p = open ? (i >= s.flowers - 3 ? ease((s.t - s.bloomAt) * 1.2 - (i % 3) * 0.25) : 1) : 0
    const h = 5 + p * (12 + noise(i) * 13), sway = Math.sin(s.ambient * 1.5 + i) * p * 1.4
    line(c, [x, 7, x + sway, 7 + h], PROP, 1.2); line(c, [x - 3, 12, x, 9, x + 3, 12], PROP, 1.1)
    if (p > 0.2) {
      for (let k = 0; k < 5; k++) ring(c, x + sway + Math.cos(k * 1.257 + 0.3) * 3 * p, 7 + h + Math.sin(k * 1.257 + 0.3) * 3 * p, 1.9 * p, i % 2 ? RED : PROP, PAPER, 1)
      ring(c, x + sway, 7 + h, 0.9, INK, INK, 0.5)
    }
  }
}

/** Bottom of the cat at (x, y). */
function catAt(c: C, x: number, y: number, d: number, s: Scene) {
  const run = s.cat.running, happy = s.t - s.cat.purr < 2.5, wag = Math.sin(s.ambient * (happy ? 7 : 2)) * 4
  c.save(); c.translate(x, G - y); c.scale(d, 1); c.strokeStyle = INK; c.lineWidth = 1.5; c.fillStyle = PAPER
  const path = (f: () => void, fill = false) => { c.beginPath(); f(); if (fill) c.fill(); c.stroke() }
  if (run) {
    const k = Math.sin(s.t * 22) * 5
    path(() => { c.moveTo(-8, -6); c.lineTo(-9 - k, 0); c.moveTo(-6, -6); c.lineTo(-6 + k, 0); c.moveTo(6, -6); c.lineTo(7 + k, 0); c.moveTo(8, -6); c.lineTo(9 - k, 0) })
    path(() => { c.moveTo(-9, -9); c.quadraticCurveTo(-16, -12, -19, -17 + wag) })
    path(() => c.ellipse(0, -8, 10, 4.2, 0, 0, 7), true)
  } else {
    path(() => { c.moveTo(-7, -2); c.quadraticCurveTo(-16, -1, -14 + wag * 0.4, -10 - wag * 0.5) })
    path(() => { c.moveTo(-8, 0); c.quadraticCurveTo(-9, -10, 1, -13); c.lineTo(6, -11); c.quadraticCurveTo(6, -4, 7, 0); c.closePath() }, true)
  }
  const hx = run ? 11 : 5, hy = run ? -12 : -15
  path(() => { c.moveTo(hx - 5, hy - 1); c.lineTo(hx - 4.5, hy - 7.5); c.lineTo(hx - 1, hy - 4.6); c.lineTo(hx + 1.5, hy - 4.6); c.lineTo(hx + 4.6, hy - 7.5); c.lineTo(hx + 5, hy - 1); c.quadraticCurveTo(hx + 4, hy + 4, hx, hy + 4); c.quadraticCurveTo(hx - 4, hy + 4, hx - 5, hy - 1) }, true)
  c.lineWidth = 1.1
  if (happy) path(() => { c.moveTo(hx - 2.6, hy - 0.4); c.quadraticCurveTo(hx - 1.4, hy - 2, hx - 0.4, hy - 0.4); c.moveTo(hx + 1.2, hy - 0.4); c.quadraticCurveTo(hx + 2.4, hy - 2, hx + 3.4, hy - 0.4) })
  else { c.fillStyle = INK; c.fillRect(hx - 2.2, hy - 1.4, 1.3, 1.8); c.fillRect(hx + 1.7, hy - 1.4, 1.3, 1.8) }
  c.restore()
  if (happy) for (let i = 0; i < 2; i++) {
    const p = (s.t * 0.8 + i / 2) % 1, px = x + Math.sin(p * 5 + i * 2) * 6, py = G - y - 24 - p * 18
    c.globalAlpha = 1 - p; c.fillStyle = RED; c.beginPath(); c.moveTo(px, py + 3); c.bezierCurveTo(px - 6, py - 2, px - 2.4, py - 5, px, py - 2); c.bezierCurveTo(px + 2.4, py - 5, px + 6, py - 2, px, py + 3); c.fill(); c.globalAlpha = 1
  }
}

/** Where a held ball or cat sits. */
export const handOf = (a: Actor) => ({ x: a.x + a.d * 10, y: a.y + 25 })

function person(c: C, a: Actor, s: Scene) {
  const col = a.me ? RED : INK, e = s.t - a.at, act = a.act
  const ball = s.ball.by === a.id, cat = s.cat.by === a.id
  const seated = act === 'laptop' || act === 'bench'
  const walk = a.v && !a.y ? Math.sin(s.t * 14) : 0
  const base = a.y + (seated ? -1 : 0) + Math.abs(walk) * 1.2
  const L = (pts: number[], w = 2.3) => { const q = pts.map((v, i) => (i % 2 ? v + base : a.x + v * a.d)); line(c, q, col, w) }
  if (seated) L([0, 15, 9, 15, 10, 1])
  else if (a.y) { L([0, 15, -4, 9, -7, 4]); L([0, 15, 5, 9, 3, 3]) }
  else { L([0, 15, -2.5 - walk * 4, 7.5, -3 - walk * 7, 0]); L([0, 15, 2.5 + walk * 4, 7.5, 3 + walk * 7, 0]) }
  L([0, 15, 0, 29])
  c.beginPath(); c.arc(a.x + a.d * 0.6, G - base - 34.4, 5.4, 0, 7); c.fillStyle = col; c.fill()
  let one = [4 - walk * 4, 21, 5 - walk * 6, 15], two = [-4 + walk * 4, 21, -5 + walk * 6, 15]
  const drinking = s.t < a.mug && !act && !ball && !cat
  if (act === 'laptop') { const k = Math.sin(s.t * 22); one = [6, 21, 19, 26 + k]; two = [6, 20, 17, 26 - k] }
  else if (act === 'bench') one = [4, 21, 8, 17]
  else if (act === 'birds') { const p = Math.sin(Math.min(1, e / 0.7) * Math.PI); one = [6, 24 + p * 4, 12, 23 + p * 12] }
  else if (act === 'coffee') one = [6, 25, e > 3.3 ? 11 : 26, e > 3.3 ? 26 : 30]
  else if (act === 'garden') one = [6, 24, 12, 24]
  else if (act === 'slip') one = [6, 27, 14, 31]
  if (ball || cat) {
    const up = ball && a.me && s.aim ? 10 : 0
    one = [5, 22 + up * 0.5, 10, 23 + up]; two = [4, 20 + up * 0.5, 9, 20 + up]
  }
  if (drinking) { const sip = a.v ? 0 : ease(Math.sin(s.t * 0.9) * 4 - 2.6); one = [6, 23, mix(9, 6, sip), mix(25, 31, sip)] }
  if (act !== 'shower') { L([0, 27, ...two], 2); L([0, 27, ...one], 2) }
  if (drinking || (act === 'coffee' && e > 3.4)) { const x = a.x + a.d * (one[2] + 2), y = one[3] + base; rect(c, x - 2.5, y - 1, 5, 5, PAPER, INK); wisp(c, x, y + 5, s.t, 8) }
  if (act === 'garden') {
    const tilt = ease((e - 0.1) * 4) * 0.45, X = a.x + a.d * 12, Y = G - base - 24
    c.save(); c.translate(X, Y); c.scale(a.d, 1); c.rotate(tilt); c.strokeStyle = INK; c.fillStyle = PAPER; c.lineWidth = 1.4
    c.beginPath(); c.rect(1, -1, 9, 8); c.fill(); c.stroke(); c.beginPath(); c.moveTo(10, 5); c.lineTo(18, -2); c.moveTo(16, -4); c.lineTo(20, 0); c.stroke(); c.beginPath(); c.arc(4, -1, 4, Math.PI, 0); c.stroke(); c.restore()
    for (let i = 0; i < 12; i++) { const p = (s.t * 1.7 + noise(i)) % 1; line(c, [X + 18 + p * (10 + noise(i + 7) * 105), 24 + Math.sin(p * 3) * 6 - p * p * 18, X + 19 + p * (10 + noise(i + 7) * 105), 22 + Math.sin(p * 3) * 6 - p * p * 18], PROP, 1.1) }
    // five-second bar
    const w = 40, y = G - base - 54
    c.fillStyle = PAPER; c.fillRect(a.x - w / 2, y, w, 6); c.fillStyle = col; c.fillRect(a.x - w / 2, y, w * Math.min(1, e / HOLD_SECS), 6); c.strokeStyle = INK; c.lineWidth = 1.3; c.strokeRect(a.x - w / 2, y, w, 6)
  }
}

function label(c: C, a: Actor) {
  const text = a.name || (a.me ? 'you' : '')
  if (!text) return
  c.font = `600 12px ${FONT}`; c.textAlign = 'center'; c.fillStyle = a.me ? '#8f2927' : INK
  c.fillText(text, a.x, G + 18)
}

/** Break text to fit, splitting words that are longer than a whole line. */
function wrap(c: C, text: string, max: number) {
  const out: string[] = []
  let cur = ''
  for (const word of text.split(' ')) {
    const next = cur ? `${cur} ${word}` : word
    if (c.measureText(next).width <= max) { cur = next; continue }
    if (cur) out.push(cur)
    cur = ''
    for (const ch of word) { if (c.measureText(cur + ch).width > max) { out.push(cur); cur = '' } cur += ch }
  }
  if (cur) out.push(cur)
  return out
}
function bubble(c: C, a: Actor, t: number) {
  const e = t - a.sayAt
  c.font = `500 13px ${FONT}`
  const lines = wrap(c, a.say, 170), w = Math.max(...lines.map((l) => c.measureText(l).width)) + 18, h = lines.length * 16 + 10
  const x = a.x - w / 2, y = Math.max(4, G - a.y - 50 - h)
  c.save(); c.globalAlpha = Math.max(0, Math.min(1, e * 8, (SAY_SECS - e) * 4))
  c.beginPath(); c.roundRect(x, y, w, h, 7); c.fillStyle = '#f3ecdc'; c.fill(); c.strokeStyle = INK; c.lineWidth = 1.3; c.stroke()
  c.beginPath(); c.moveTo(a.x - 4, y + h - 0.8); c.lineTo(a.x, y + h + 5); c.lineTo(a.x + 4, y + h - 0.8); c.fill(); c.stroke()
  c.fillStyle = INK; c.textAlign = 'center'; lines.forEach((l, i) => c.fillText(l, a.x, y + 17 + i * 16))
  c.restore()
}

/** w is the visible width in world units. The camera sits on `cam`, so that person stays mid-screen. */
export function drawScene(c: C, s: Scene, cam: number, w: number) {
  const left = cam - w / 2, right = cam + w / 2
  c.fillStyle = PAPER; c.fillRect(0, 0, w, H)
  for (let i = 0; i < 5; i++) { const span = w + 260; cloud(c, ((((i * 310 + s.ambient * 4 - cam * 0.15) % span) + span) % span) - 130, 16 + noise(i + 3) * 40, 0.7 + noise(i) * 0.6) }
  c.save(); c.translate(-left, 0)
  c.fillStyle = '#c4b392'; c.fillRect(left, G, right - left, H - G)
  line(c, [left, 0, right, 0], INK, 1.3)
  // grass, and a wood at each end so the view never runs out
  for (let i = Math.floor(left / 47); i <= right / 47; i++) {
    const x = i * 47 + noise(i) * 30
    if (x < 760 || x > 1250) line(c, [x - 3, 5, x, 0, x + 2, 6], FAINT, 1.1)
  }
  for (let i = Math.floor(left / 74) - 1; i <= right / 74 + 1; i++) { const x = i * 74 + noise(i + 60) * 34; if (x < 20 || x > 1720) tree(c, x, 74 + noise(i) * 44) }
  tree(c, 322, 78); tree(c, 1580, 88)
  hoop(c, s)
  line(c, [396, 0, 398, 14]); line(c, [444, 0, 442, 14]); line(c, [392, 14, 448, 14], PROP, 2); line(c, [398, 14, 398, 29]); line(c, [442, 14, 442, 29]); line(c, [396, 22, 444, 22]); line(c, [396, 28, 444, 28])
  birds(c, s)
  line(c, [690, 0, 690, 27], PROP, 2); c.beginPath(); c.roundRect(680, G - 43, 22, 16, 3); c.fillStyle = PAPER; c.fill(); c.strokeStyle = PROP; c.lineWidth = 1.5; c.stroke(); line(c, [684, 38, 698, 38], INK, 2); line(c, [702, 32, 706, 32, 706, 42, 702, 42], RED, 1.4)
  house(c, s); garden(c, s)
  const people = [...s.actors].sort((a, b) => Number(a.me) - Number(b.me))
  people.filter((a) => a.act === 'shower').forEach((a) => person(c, a, s))
  showerFront(c, s)
  if (!s.cat.by) catAt(c, s.cat.x, 0, s.cat.d, s)
  people.filter((a) => a.act !== 'shower').forEach((a) => {
    person(c, a, s)
    const h = handOf(a)
    if (s.cat.by === a.id) catAt(c, h.x, h.y - 8, a.d, s)
    if (s.ball.by === a.id) ballAt(c, h.x, h.y + (a.me && s.aim ? 10 : 0))
  })
  if (!s.ball.by) ballAt(c, s.ball.x, s.ball.y)
  if (s.aim) s.aim.forEach(([x, y]) => { c.beginPath(); c.arc(x, G - y, 1.6, 0, 7); c.fillStyle = RED; c.fill() })
  people.forEach((a) => { label(c, a); if (a.say) bubble(c, a, s.t) })
  const me = people.find((a) => a.me)!
  if (s.hint && !me.say) {
    c.font = `500 12px ${FONT}`; c.textAlign = 'center'
    const tw = c.measureText(s.hint).width, y = G - me.y - (me.act ? 84 : 58)
    c.fillStyle = 'rgba(228,217,193,.88)'; c.fillRect(me.x - tw / 2 - 4, y - 11, tw + 8, 16); c.fillStyle = INK; c.fillText(s.hint, me.x, y + 1)
  }
  c.restore()
}
