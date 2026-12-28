// All the drawing for the scene: thin ink lines on paper, small stick figures, one accent colour for you.
// World units: x runs along the ground, y is height above it.
import { FLOWERS_MAX, type Act, type BallState, type CatState, type Drop, type Floor, type HorseState, type Item, type Rally } from './net'

export const H = 372
export const G = 312          // where the ground line sits, from the top
export const UP = 104         // height of the upstairs floor
export const MIN_X = -190
export const MAX_X = 2490
export const HOUSE = { left: 770, right: 1380 }
export const STAIRS = { foot: 1104, top: 1220 }
export const BALL_R = 6
export const HOOP = { board: 118, rim: 122, tip: 146, y: 94 }
export const HOLD_SECS = 5
export const PING = { L: 1270, R: 1346, net: 1308 }

/** How long each activity lasts. Infinity: until you stop. */
export const SECS: Record<Act, number> = {
  birds: 5.5, slip: 0.4, coffee: 4.5, laptop: Infinity, shower: Infinity, garden: HOLD_SECS, bench: Infinity,
  up: 1.3, down: 1.3, sleep: Infinity, read: Infinity, pingL: Infinity, pingR: Infinity,
  fish: Infinity, grill: 5, milk: HOLD_SECS, eat: 2.6, drink: 2.6,
}
export type Spot = { act: Act; f: Floor; x: number; d: -1 | 1; at: number; r?: number; label: string }
/** x: where you stand. at, r: where the thing itself is and how wide, for clicks. */
export const SPOTS: Spot[] = [
  { act: 'bench', f: 0, x: 420, d: 1, at: 420, r: 28, label: 'sit' },
  { act: 'birds', f: 0, x: 530, d: 1, at: 575, r: 28, label: 'feed the birds' },
  { act: 'slip', f: 0, x: 672, d: 1, at: 690, label: 'drop a slip' },
  { act: 'coffee', f: 0, x: 842, d: 1, at: 874, r: 34, label: 'brew coffee' },
  { act: 'laptop', f: 0, x: 1000, d: 1, at: 1024, r: 32, label: 'use the laptop' },
  { act: 'up', f: 0, x: STAIRS.foot, d: 1, at: 1162, r: 48, label: 'go upstairs' },
  { act: 'shower', f: 0, x: 1300, d: 1, at: 1300, r: 28, label: 'take a shower' },
  { act: 'garden', f: 0, x: 1448, d: 1, at: 1532, r: 66, label: 'water' },
  { act: 'grill', f: 0, x: 1690, d: 1, at: 1712, r: 22, label: 'grill the fish' },
  { act: 'fish', f: 0, x: 1885, d: 1, at: 1930, r: 108, label: 'fish' },
  { act: 'milk', f: 0, x: 2152, d: 1, at: 2190, r: 34, label: 'milk the cow' },
  { act: 'down', f: 1, x: STAIRS.top, d: -1, at: 1190, r: 34, label: 'go downstairs' },
  { act: 'sleep', f: 1, x: 846, d: 1, at: 846, r: 44, label: 'sleep' },
  { act: 'read', f: 1, x: 1046, d: -1, at: 1000, r: 62, label: 'read' },
  { act: 'pingL', f: 1, x: 1258, d: 1, at: 1276, r: 30, label: 'play table tennis' },
  { act: 'pingR', f: 1, x: 1358, d: -1, at: 1340, r: 30, label: 'play table tennis' },
]
export const spotOf = (act: Act) => SPOTS.find((s) => s.act === act)

export type Actor = {
  id: string; me: boolean; name: string
  x: number; f: Floor; y: number; vy: number
  v: -1 | 0 | 1; d: -1 | 1
  err: number            // distance still to blend in after a network correction
  act: Act | null; at: number
  item: Item | null
  mug: number            // carrying coffee until this time
  say: string; sayAt: number
  seen: number
}
export type Scene = {
  t: number; ambient: number; actors: Actor[]
  ball: BallState
  cat: CatState & { d: -1 | 1; running: boolean; purr: number; fed: number; climb: number }
  horse: HorseState & { d: -1 | 1 }
  drops: Drop[]
  rally: Rally & { at: number }
  bite: boolean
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
const stairP = (a: Actor, t: number) => Math.min(1, (t - a.at) / SECS.up)
/** Height of the floor under someone, including part-way up the stairs. */
export const floorOf = (a: Actor, t: number) => (a.act === 'up' ? stairP(a, t) * UP : a.act === 'down' ? (1 - stairP(a, t)) * UP : a.f * UP)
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
  const { left: L, right: R } = HOUSE, T = 92
  // paper behind it all, so clouds don't drift through the rooms
  c.beginPath(); for (const [x, y] of [[L, 1], [L, UP + T], [L - 16, UP + T - 5], [1075, 276], [R + 16, UP + T - 5], [R, UP + T], [R, 1]]) c.lineTo(x, G - y)
  c.fillStyle = PAPER; c.fill()
  // roof, chimney, attic window
  line(c, [L - 16, UP + T - 5, 1075, 276, R + 16, UP + T - 5], PROP, 2); line(c, [L, UP + T, R, UP + T])
  ring(c, 1075, 236, 10); line(c, [1065, 236, 1085, 236], PROP, 1); line(c, [1075, 226, 1075, 246], PROP, 1)
  c.fillRect(900, G - 256, 17, 26); line(c, [900, 230, 900, 256, 917, 256, 917, 235]); wisp(c, 909, 259, s.ambient, 30)
  // outer walls: open doorways downstairs, windows upstairs
  for (const x of [L, R]) { line(c, [x, UP, x, 56], PROP, 2); line(c, [x, UP + T, x, UP], PROP, 2) }
  c.fillStyle = '#c4b392'; c.fillRect(L, G - UP, R - L, UP - T); line(c, [L, UP, R, UP], INK, 1.3); line(c, [L, T, R, T])
  for (const x of [932, 1092, 1232]) { line(c, [x, T, x, 56]); line(c, [x, UP + T, x, UP + 56]) }

  // kitchen
  rect(c, 846, 0, 62, 26, PAPER); line(c, [842, 26, 912, 26], PROP, 2); line(c, [877, 0, 877, 26], PROP, 1); ring(c, 872, 14, 0.8); ring(c, 882, 14, 0.8)
  rect(c, 784, 0, 26, 50, PAPER); line(c, [784, 32, 810, 32], PROP, 1); line(c, [806, 36, 806, 42]); line(c, [806, 20, 806, 27])
  line(c, [828, T, 828, 80], PROP, 1); line(c, [820, 72, 824, 80, 832, 80, 836, 72, 820, 72])
  line(c, [850, 62, 902, 62]); for (let i = 0; i < 3; i++) { rect(c, 856 + i * 15, 62, 7, 7); line(c, [863 + i * 15, 68, 866 + i * 15, 67, 863 + i * 15, 64], PROP, 1) }
  const brew = since(s, 'coffee')
  line(c, [870, 27, 870, 50, 888, 50, 888, 27]); line(c, [870, 43, 888, 43], PROP, 1); ring(c, 884, 46.5, 1, brew >= 0 ? RED : PROP)
  if (brew < 3.3) rect(c, 875, 27, 6, 5, PAPER)
  if (brew > 0.6 && brew < 3) line(c, [878, 43, 878, 32], INK, 1.2)
  if (brew > 1) { wisp(c, 876, 52, s.t, 16); wisp(c, 882, 52, s.t + 1, 12) }
  // study
  rect(c, 950, 62, 24, 17); line(c, [953, 65, 960, 73, 964, 68, 967, 71, 971, 65], PROP, 1)
  books(c, 1040, 60, 7, 3)
  line(c, [991, 30, 993, 14, 1006, 14]); line(c, [993, 14, 992, 0]); line(c, [1005, 14, 1006, 0])
  line(c, [1012, 23, 1056, 23], PROP, 2); line(c, [1016, 23, 1015, 0]); line(c, [1052, 23, 1053, 0])
  const on = since(s, 'laptop')
  line(c, [1020, 24.5, 1033, 24.5, 1038, 37], INK, 1.8)
  if (on >= 0) floatText(c, ['{ }', '</>', ';'], 1030, 42, s.t)
  // stairs
  const { foot, top } = STAIRS, n = 11
  const steps: number[] = [foot + 4, 0]
  for (let i = 1; i <= n; i++) { const x = foot + 4 + ((top - foot - 4) * (i - 1)) / n, y = (UP * i) / n; steps.push(x, y, x + (top - foot - 4) / n, y) }
  c.fillStyle = PAPER; c.fillRect(foot + 60, G - UP + 0.7, top - foot - 62, UP - T - 1)
  line(c, steps, PROP, 1.6); line(c, [foot + 14, 0, top, UP - 9], PROP, 1.2)
  line(c, [foot + 2, 0, foot + 2, 27, top - 6, UP + 24, top - 6, UP], PROP, 1.2)
  for (let i = 1; i < 6; i++) { const x = foot + i * 18.5, y = ((x - foot - 4) / (top - foot - 4)) * UP; line(c, [x, y + 2, x, y + 25], FAINT, 1) }
  // bathroom
  line(c, [1250, 28, 1252, 21, 1264, 21, 1266, 28, 1250, 28]); line(c, [1258, 21, 1258, 0]); line(c, [1258, 28, 1258, 33, 1262, 33], PROP, 1); ring(c, 1258, 54, 8)
  line(c, [1328, 6, 1328, 74, 1304, 74, 1304, 70], PROP, 1.6); line(c, [1299, 67, 1309, 67, 1306, 70, 1302, 70, 1299, 67])
  line(c, [1346, 52, 1366, 52]); line(c, [1350, 52, 1350, 34, 1362, 34, 1362, 52])

  c.save(); c.translate(0, -UP)
  // bedroom
  rect(c, 838, 46, 34, 28); line(c, [855, 46, 855, 74], PROP, 1); line(c, [838, 60, 872, 60], PROP, 1); line(c, [834, 77, 876, 77]); line(c, [836, 77, 834, 44], PROP, 1); line(c, [874, 77, 876, 44], PROP, 1)
  line(c, [812, 0, 812, 28]); line(c, [886, 0, 886, 18]); line(c, [812, 8, 886, 8], PROP, 2); c.beginPath(); c.roundRect(815, G - 17, 18, 7, 3); c.fillStyle = PAPER; c.fill(); c.strokeStyle = PROP; c.lineWidth = 1.4; c.stroke(); line(c, [814, 10, 886, 10])
  rect(c, 902, 0, 18, 16); line(c, [911, 16, 911, 24], PROP, 1); line(c, [905, 24, 908, 31, 914, 31, 917, 24, 905, 24]); ring(c, 911, 8, 0.8)
  // library
  rect(c, 942, 0, 74, 82); for (let i = 0; i < 4; i++) books(c, 944, 3 + i * 19.5, 12, i * 13, 70)
  line(c, [1018, 0, 1026, 78], PROP, 1.2); line(c, [1026, 0, 1034, 78], PROP, 1.2); for (let i = 1; i < 7; i++) line(c, [1018 + i * 1.1, i * 11, 1026 + i * 1.1, i * 11], PROP, 1)
  line(c, [1036, 0, 1036, 14, 1062, 14, 1064, 34], PROP, 1.8); line(c, [1062, 14, 1062, 0], PROP, 1.8); line(c, [1036, 20, 1044, 20], PROP, 1.6)
  line(c, [1078, 0, 1078, 50], PROP, 1.2); line(c, [1070, 48, 1074, 58, 1082, 58, 1086, 48, 1070, 48])
  // landing
  rect(c, 1140, 44, 30, 26); line(c, [1146, 50, 1152, 58, 1158, 52, 1164, 62], PROP, 1); line(c, [1106, 0, 1108, 12, 1118, 12, 1120, 0]); for (const k of [-5, 0, 5]) line(c, [1113, 12, 1113 + k, 28 - Math.abs(k)], PROP, 1.2)
  // table tennis
  const lone = s.actors.filter((a) => a.act === 'pingL' || a.act === 'pingR')
  const fold = lone.length === 1 ? (lone[0].act === 'pingL' ? 'R' : 'L') : null
  line(c, [fold === 'L' ? PING.net : 1278, 20, fold === 'R' ? PING.net : 1338, 20], INK, 2.2)
  if (fold) line(c, [PING.net, 20, PING.net, 50], INK, 2.2); else line(c, [PING.net, 20, PING.net, 26], PROP, 1.4)
  line(c, [1284, 20, 1282, 0]); line(c, [1332, 20, 1334, 0]); line(c, [PING.net, T, PING.net, 80], PROP, 1); line(c, [1294, 72, 1300, 80, 1316, 80, 1322, 72, 1294, 72])
  if (s.rally.to || s.rally.count) {
    c.font = `600 13px 'JetBrains Mono', monospace`; c.textAlign = 'center'; c.fillStyle = PROP; c.fillText(String(s.rally.count), PING.net, G - 58)
  }
  const pb = pingBall(s)
  if (pb) ring(c, pb[0], pb[1], 2, INK, PAPER, 1.3)
  c.restore()
}
function books(c: C, x: number, y: number, n: number, seed: number, w = 38) {
  line(c, [x, y, x + w, y])
  for (let i = 0; i < n; i++) rect(c, x + 2 + i * ((w - 4) / n), y, (w - 4) / n - 0.8, 8 + noise(i + seed) * 5, noise(i * 3 + seed) > 0.72 ? '#b9a786' : undefined)
}
function floatText(c: C, words: string[], x: number, y: number, t: number) {
  words.forEach((w, i) => {
    const p = (t * 0.45 + i / words.length) % 1
    c.globalAlpha = 1 - p; c.fillStyle = INK; c.font = `10px 'JetBrains Mono', monospace`; c.textAlign = 'center'
    c.fillText(w, x + Math.sin(i * 3 + p * 3) * 7, G - y - p * 24); c.globalAlpha = 1
  })
}

export const flight = (r: Rally) => Math.max(0.55, 0.95 - r.count * 0.02) * (r.wall ? 1.6 : 1)
function pingBall(s: Scene): [number, number] | null {
  const r = s.rally
  if (!r.to) return null
  const p = Math.min(1.15, (s.t - r.at) / flight(r)), end = PING[r.to], start = r.wall ? end : PING[r.to === 'L' ? 'R' : 'L']
  // one hop on the table on the way in
  const hop = (q: number) => (q < 0.65 ? 22 + (1 - q / 0.65) * 5 + Math.sin((q / 0.65) * Math.PI) * 8 : 22 + Math.sin(((q - 0.65) / 0.35) * 1.57) * 7)
  if (!r.wall) return [start + (end - start) * p, hop(p)]
  return p < 0.45 ? [start + (PING.net - start) * (p / 0.45), 28 + Math.sin((p / 0.45) * Math.PI) * 5] : [PING.net + (end - PING.net) * ((p - 0.45) / 0.55), hop((p - 0.45) / 0.55)]
}

function animal(c: C, x: number, y: number, d: number, k: number, draw: () => void) {
  c.save(); c.translate(x, G - y); c.scale(d * k, k); c.strokeStyle = INK; c.lineWidth = 1.6 / Math.sqrt(k); c.fillStyle = PAPER; draw(); c.restore()
}
function legs(c: C, xs: number[], top: number, swing: number) {
  xs.forEach((x, i) => { const k = Math.sin(swing + (i % 2) * Math.PI + (i > 1 ? 1.2 : 0)) * (swing ? 7 : 0); c.beginPath(); c.moveTo(x, -top); c.lineTo(x + k * 0.5, -top / 2); c.lineTo(x + k, 0); c.stroke() })
}
function horse(c: C, s: Scene) {
  const h = s.horse, rider = s.actors.find((a) => a.id === h.by), run = Boolean(rider?.v), nod = run ? Math.sin(s.t * 15) * 1.5 : Math.sin(s.ambient) * 0.8
  animal(c, h.x, rider?.y ?? 0, h.d, 1, () => {
    legs(c, [-15, -11, 13, 17], 19, run ? s.t * 15 : 0)
    c.beginPath(); c.moveTo(-20, -30); c.quadraticCurveTo(-31, -30 + nod, -27, -13); c.quadraticCurveTo(-25, -22, -20, -25); c.fillStyle = LEAF; c.fill(); c.stroke(); c.fillStyle = PAPER
    c.beginPath(); c.moveTo(-20, -30); c.quadraticCurveTo(-8, -34, 3, -30.5); c.quadraticCurveTo(12, -31, 18, -42 + nod); c.lineTo(22, -52 + nod); c.lineTo(24, -47 + nod)
    c.quadraticCurveTo(31, -43 + nod, 35, -36 + nod); c.quadraticCurveTo(34, -32 + nod, 30, -33 + nod); c.lineTo(25, -36 + nod); c.quadraticCurveTo(24, -24, 18, -18); c.quadraticCurveTo(0, -13, -17, -18); c.quadraticCurveTo(-23, -23, -20, -30); c.fill(); c.stroke()
    c.beginPath(); c.moveTo(21, -51 + nod); c.quadraticCurveTo(12, -46 + nod, 8, -31); c.lineTo(4, -31); c.quadraticCurveTo(8, -46 + nod, 21, -51 + nod); c.fillStyle = LEAF; c.fill()
    c.fillStyle = INK; c.beginPath(); c.arc(26, -42.5 + nod, 1.1, 0, 7); c.fill()
    c.beginPath(); c.moveTo(-6, -32.5); c.quadraticCurveTo(0, -28.5, 6, -31); c.strokeStyle = RED; c.lineWidth = 2.4; c.stroke()
  })
}
function cow(c: C, x: number, d: number, k: number, s: Scene, seed: number) {
  const nod = Math.max(0, Math.sin(s.ambient * 0.5 + seed)) * 7, tail = Math.sin(s.ambient * 2 + seed) * 4
  animal(c, x, 0, d, k, () => {
    c.beginPath(); c.moveTo(-23, -28); c.quadraticCurveTo(-29, -20, -27 + tail, -9); c.stroke()
    legs(c, [-18, -13, 13, 18], 13, 0)
    c.beginPath(); c.arc(-9, -11, 4.4, 0, Math.PI); c.fill(); c.stroke()
    c.beginPath(); c.roundRect(-23, -31, 46, 20, 7); c.fill(); c.stroke()
    c.fillStyle = LEAF; c.beginPath(); c.ellipse(-9, -25, 7, 4.6, 0.2, 0, 7); c.ellipse(9, -17, 5.5, 3.6, -0.3, 0, 7); c.fill(); c.fillStyle = PAPER
    c.save(); c.translate(27, -31 + nod)
    c.beginPath(); c.moveTo(-6, -4); c.lineTo(-12, -2); c.moveTo(-2, -7); c.quadraticCurveTo(-3, -12, 0, -12); c.moveTo(4, -7); c.quadraticCurveTo(7, -11, 5, -13); c.stroke()
    c.beginPath(); c.moveTo(-6, -6); c.lineTo(6, -7); c.lineTo(9, 4); c.quadraticCurveTo(7, 8, 1, 7); c.lineTo(-5, 3); c.closePath(); c.fill(); c.stroke()
    c.fillStyle = INK; c.beginPath(); c.arc(1, -2.5, 1.1, 0, 7); c.fill(); c.restore()
  })
}
function farm(c: C, s: Scene) {
  // shelter, then a fence behind the animals
  line(c, [2376, 0, 2376, 52]); line(c, [2452, 0, 2452, 52]); line(c, [2366, 50, 2414, 78, 2462, 50], PROP, 2); line(c, [2376, 52, 2452, 52]); for (let i = 0; i < 7; i++) line(c, [2390 + i * 7, 0, 2394 + i * 6, 11 + noise(i) * 5], FAINT, 1.2)
  for (let x = 2104; x <= 2366; x += 32.75) line(c, [x, 0, x, 25], PROP, 1.8)
  line(c, [2104, 20, 2366, 20]); line(c, [2104, 11, 2366, 11])
  cow(c, 2330, -1, 1, s, 2); cow(c, 2190, 1, 1, s, 0); cow(c, 2262, -1, 0.62, s, 4)
  const e = since(s, 'milk')
  if (e >= 0) { bottle(c, 2181, 0, Math.min(1, e / HOLD_SECS)); if (Math.sin(s.t * 13) > -0.2) line(c, [2181, 9, 2181, 13], INK, 1) }
}

function pond(c: C, s: Scene) {
  const L = 1822, R = 2040
  c.beginPath(); c.moveTo(L, G); c.bezierCurveTo(L + 10, G + 52, R - 10, G + 52, R, G); c.closePath(); c.fillStyle = '#a9b3a0'; c.fill(); c.strokeStyle = PROP; c.lineWidth = 1.4; c.stroke()
  for (let i = 0; i < 4; i++) { const p = Math.sin(s.ambient * 0.35 + i * 1.7), x = 1931 + p * (76 - i * 7), dir = Math.cos(s.ambient * 0.35 + i * 1.7) > 0 ? 1 : -1; fishAt(c, x, -17 - i * 4.4, dir, i === 3 ? 0.8 : 0.65, 'rgba(93,80,60,.75)') }
  for (let i = 0; i < 5; i++) { const x = 1850 + i * 38 + Math.sin(s.ambient + i) * 3; line(c, [x, -6, x + 9, -6], 'rgba(93,80,60,.5)', 1) }
  // boardwalk
  line(c, [L - 6, 1.5, R + 6, 1.5], INK, 3); for (const x of [L + 26, 1931, R - 26]) line(c, [x, 0, x, -13], PROP, 2)
  for (const [x, h] of [[L - 12, 26], [L - 5, 34], [L - 17, 18], [R + 10, 30], [R + 17, 22]]) { line(c, [x, 0, x + Math.sin(s.ambient + x) * 1.5, h], PROP, 1.3); line(c, [x, h - 2, x, h + 5], LEAF, 3) }
}
function fishAt(c: C, x: number, y: number, d: number, k: number, col: string, cooked = false) {
  c.save(); c.translate(x, G - y); c.scale(d * k, k); c.beginPath(); c.moveTo(-6, 0); c.quadraticCurveTo(1, -6.5, 8, 0); c.quadraticCurveTo(1, 6.5, -6, 0); c.lineTo(-11, -4); c.lineTo(-11, 4); c.closePath()
  c.fillStyle = cooked ? '#a9794a' : PAPER; c.fill(); c.strokeStyle = col; c.lineWidth = 1.4; c.stroke()
  if (cooked) { c.beginPath(); for (const i of [-2, 1, 4]) { c.moveTo(i - 1, -2.5); c.lineTo(i + 1, 2.5) } c.stroke() } else { c.fillStyle = col; c.beginPath(); c.arc(4.5, -0.8, 0.9, 0, 7); c.fill() }
  c.restore()
}
function bottle(c: C, x: number, y: number, full: number) {
  c.beginPath(); c.roundRect(x - 3, G - y - 9, 6, 9, 1.6); c.fillStyle = PAPER; c.fill()
  c.fillStyle = '#fffaf0'; c.fillRect(x - 2.4, G - y - 0.8 - full * 7.4, 4.8, full * 7.4); c.strokeStyle = INK; c.lineWidth = 1.3; c.stroke()
  c.strokeRect(x - 1.5, G - y - 12, 3, 3)
}
function itemAt(c: C, kind: Item, x: number, y: number, d: number) {
  if (kind === 'milk') bottle(c, x, y - 3, 1); else fishAt(c, x + d * 3, y, d, 0.9, INK, kind === 'cooked')
}
function grill(c: C, s: Scene) {
  const e = since(s, 'grill')
  line(c, [1703, 0, 1708, 18]); line(c, [1723, 0, 1718, 18]); line(c, [1705, 7, 1721, 7], PROP, 1)
  c.beginPath(); c.moveTo(1697, G - 25); c.quadraticCurveTo(1699, G - 15, 1713, G - 15); c.quadraticCurveTo(1727, G - 15, 1729, G - 25); c.closePath(); c.fillStyle = e >= 0 ? '#c98b6b' : PAPER; c.fill(); c.strokeStyle = INK; c.lineWidth = 1.6; c.stroke()
  line(c, [1694, 26, 1732, 26], INK, 1.6)
  if (e >= 0) { fishAt(c, 1713, 29, 1, 0.95, INK, e > 2.8); wisp(c, 1706, 34, s.t, 34); wisp(c, 1719, 34, s.t + 1.4, 28) }
  rect(c, 1742, 0, 24, 15); line(c, [1742, 10, 1766, 10], PROP, 1); line(c, [1742, 5, 1766, 5], PROP, 1)
}

/** Drawn over the person: water and the shoulder-high curtain. */
function showerFront(c: C, s: Scene) {
  const on = since(s, 'shower')
  if (on >= 0) {
    for (let i = 0; i < 9; i++) { const p = (s.t * 1.8 + noise(i)) % 1, x = 1298 + noise(i + 40) * 12; line(c, [x, 66 - p * 32, x, 62 - p * 32], INK, 1) }
    wisp(c, 1288, 44, s.t, 30); wisp(c, 1316, 40, s.t + 2, 34)
  }
  const w = on < 0 ? 10 : mix(10, 50, ease(on * 2.2))
  line(c, [1274, 31, 1328, 31], PROP, 1.6)
  c.fillStyle = PAPER; c.fillRect(1276, G - 31, w, 26)
  for (let i = 0; i <= 6; i++) { const x = 1276 + (w * i) / 6; c.beginPath(); c.moveTo(x, G - 31); c.quadraticCurveTo(x + (i % 2 ? 1.5 : -1.5), G - 18, x, G - 5); c.strokeStyle = PROP; c.lineWidth = 1; c.stroke() }
  line(c, [1272, 8, 1274, 0, 1330, 0, 1332, 8], PROP, 1.6)
}

function garden(c: C, s: Scene) {
  line(c, [1468, 0, 1468, 7, 1596, 7, 1596, 0], PROP, 1.6)
  for (let i = 0; i < FLOWERS_MAX; i++) {
    const x = 1475 + i * 10.4, open = i < s.flowers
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
  const run = s.cat.running, eating = s.t - s.cat.fed < 3.2, happy = !eating && s.t - s.cat.purr < 2.5, wag = Math.sin(s.ambient * (happy ? 7 : 2)) * 4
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
  const hx = run ? 11 : eating ? 9 : 5, hy = run ? -12 : eating ? -8 + Math.sin(s.t * 12) * 1.2 : -15
  path(() => { c.moveTo(hx - 5, hy - 1); c.lineTo(hx - 4.5, hy - 7.5); c.lineTo(hx - 1, hy - 4.6); c.lineTo(hx + 1.5, hy - 4.6); c.lineTo(hx + 4.6, hy - 7.5); c.lineTo(hx + 5, hy - 1); c.quadraticCurveTo(hx + 4, hy + 4, hx, hy + 4); c.quadraticCurveTo(hx - 4, hy + 4, hx - 5, hy - 1) }, true)
  c.lineWidth = 1.1
  if (happy) path(() => { c.moveTo(hx - 2.6, hy - 0.4); c.quadraticCurveTo(hx - 1.4, hy - 2, hx - 0.4, hy - 0.4); c.moveTo(hx + 1.2, hy - 0.4); c.quadraticCurveTo(hx + 2.4, hy - 2, hx + 3.4, hy - 0.4) })
  else { c.fillStyle = INK; c.fillRect(hx - 2.2, hy - 1.4, 1.3, 1.8); c.fillRect(hx + 1.7, hy - 1.4, 1.3, 1.8) }
  c.restore()
  if (eating) fishAt(c, x + d * 19, 3, -d, 0.75, INK)
  if (happy) for (let i = 0; i < 2; i++) {
    const p = (s.t * 0.8 + i / 2) % 1, px = x + Math.sin(p * 5 + i * 2) * 6, py = G - y - 24 - p * 18
    c.globalAlpha = 1 - p; c.fillStyle = RED; c.beginPath(); c.moveTo(px, py + 3); c.bezierCurveTo(px - 6, py - 2, px - 2.4, py - 5, px, py - 2); c.bezierCurveTo(px + 2.4, py - 5, px + 6, py - 2, px, py + 3); c.fill(); c.globalAlpha = 1
  }
}

/** Where a held ball or cat sits. */
export const handOf = (a: Actor, riding = false) => ({ x: a.x + a.d * 10, y: a.y + 25 + (riding ? 18 : 0) })

function person(c: C, a: Actor, s: Scene) {
  const col = a.me ? RED : INK, e = s.t - a.at, act = a.act
  const ball = s.ball.by === a.id, cat = s.cat.by === a.id, riding = s.horse.by === a.id, floor = floorOf(a, s.t)
  if (act === 'sleep') {
    const y = floor + 13, puff = Math.sin(s.ambient * 1.6) * 0.8
    c.beginPath(); c.arc(824, G - y - 6, 5.4, 0, 7); c.fillStyle = col; c.fill()
    c.beginPath(); c.moveTo(831, G - floor - 10); c.quadraticCurveTo(836, G - y - 9 - puff, 852, G - y - 7 - puff); c.quadraticCurveTo(872, G - y - 6, 886, G - floor - 10); c.closePath(); c.fillStyle = '#cbb68d'; c.fill(); c.strokeStyle = PROP; c.lineWidth = 1.4; c.stroke()
    c.save(); c.translate(0, -floor); floatText(c, ['z', 'z', 'Z'], 830, 30, s.t * 0.7); c.restore()
    return
  }
  const seated = act === 'laptop' || act === 'bench' || act === 'read' || act === 'milk'
  const climbing = act === 'up' || act === 'down'
  const walk = climbing ? Math.sin(s.t * 14) : riding ? 0 : a.v && !a.y ? Math.sin(s.t * 14) : 0
  const base = floor + a.y + (riding ? 18 : 0) + (seated ? -1 : 0) + Math.abs(walk) * 1.2
  const L = (pts: number[], w = 2.3) => { const q = pts.map((v, i) => (i % 2 ? v + base : a.x + v * a.d)); line(c, q, col, w) }
  if (riding) L([0, 15, 6, 10, 4, 1])
  else if (seated) L([0, 15, 9, 15, 10, 1])
  else if (a.y) { L([0, 15, -4, 9, -7, 4]); L([0, 15, 5, 9, 3, 3]) }
  else { L([0, 15, -2.5 - walk * 4, 7.5, -3 - walk * 7, 0]); L([0, 15, 2.5 + walk * 4, 7.5, 3 + walk * 7, 0]) }
  L([0, 15, 0, 29])
  c.beginPath(); c.arc(a.x + a.d * 0.6, G - base - 34.4, 5.4, 0, 7); c.fillStyle = col; c.fill()
  let one = [4 - walk * 4, 21, 5 - walk * 6, 15], two = [-4 + walk * 4, 21, -5 + walk * 6, 15]
  const drinking = s.t < a.mug && !act && !ball && !cat && !a.item
  if (act === 'laptop') { const k = Math.sin(s.t * 22); one = [6, 21, 19, 26 + k]; two = [6, 20, 17, 26 - k] }
  else if (act === 'bench') one = [4, 21, 8, 17]
  else if (act === 'birds') { const p = Math.sin(Math.min(1, e / 0.7) * Math.PI); one = [6, 24 + p * 4, 12, 23 + p * 12] }
  else if (act === 'coffee') one = [6, 25, e > 3.3 ? 11 : 26, e > 3.3 ? 26 : 30]
  else if (act === 'garden') one = [6, 24, 12, 24]
  else if (act === 'grill') one = [7, 24, 14, 27 + Math.sin(s.t * 5)]
  else if (act === 'read') { one = [6, 21, 11, 22]; two = [5, 20, 10, 21] }
  else if (act === 'milk') { const k = Math.sin(s.t * 13) * 2; one = [8, 21, 22, 16 + k]; two = [8, 19, 20, 16 - k] }
  else if (act === 'fish') { one = [6, 23, 11, 25 + (s.bite && a.me ? Math.sin(s.t * 30) : 0)]; two = [5, 20, 9, 23] }
  else if (act === 'pingL' || act === 'pingR') { const me = act === 'pingL' ? 'L' : 'R', k = Math.max(0, 1 - (s.t - s.rally.at) * 5) * (s.rally.to && (s.rally.wall || s.rally.to !== me) ? 1 : 0); one = [6, 23, 9 + k * 4, 25 + k * 5] }
  else if (act === 'eat' || act === 'drink') { const k = act === 'eat' ? Math.abs(Math.sin(s.t * 7)) * 2 : 0; one = [7, 25, 7, 31 - k] }
  else if (act === 'slip') one = [6, 27, 14, 31]
  if (a.item && !act) one = [5, 22, 10, 23]
  if (ball || cat) {
    const up = ball && a.me && s.aim ? 10 : 0
    one = [5, 22 + up * 0.5, 10, 23 + up]; two = [4, 20 + up * 0.5, 9, 20 + up]
  }
  if (drinking) { const sip = a.v ? 0 : ease(Math.sin(s.t * 0.9) * 4 - 2.6); one = [6, 23, mix(9, 6, sip), mix(25, 31, sip)] }
  if (act !== 'shower') { L([0, 27, ...two], 2); L([0, 27, ...one], 2) }
  if (drinking || (act === 'coffee' && e > 3.4)) { const x = a.x + a.d * (one[2] + 2), y = one[3] + base; rect(c, x - 2.5, y - 1, 5, 5, PAPER, INK); wisp(c, x, y + 5, s.t, 8) }
  if (act === 'fish') {
    const X = a.x + a.d * 10, dip = s.bite && a.me ? 4 + Math.sin(s.t * 26) * 2 : Math.sin(s.ambient * 2) * 1
    line(c, [X, 25, X + a.d * 34, 52], INK, 1.6); c.beginPath(); c.moveTo(X + a.d * 34, G - 52); c.quadraticCurveTo(X + a.d * 42, G - 24, X + a.d * 40, G + 7 + dip); c.strokeStyle = PROP; c.lineWidth = 0.9; c.stroke(); ring(c, X + a.d * 40, -8 - dip, 2.4, INK, RED, 1.1)
    if (s.bite && a.me) { c.font = `700 18px ${FONT}`; c.textAlign = 'center'; c.fillStyle = RED; c.fillText('!', X + a.d * 40, G - 16) }
  }
  if (act === 'read') { const X = a.x + a.d * 11, Y = floor + 23; line(c, [X - 4, Y + 5, X, Y, X + 5, Y + 4], INK, 1.6); line(c, [X, Y, X, Y + 1], INK, 1.6) }
  if (act === 'pingL' || act === 'pingR') ring(c, a.x + a.d * (one[2] + 3), base + one[3] + 2, 3, INK, RED, 1.2)
  if (a.item && act !== 'grill' && act !== 'fish' && !(act === 'coffee' && e > 1.5)) itemAt(c, a.item, a.x + a.d * (one[2] + 2), base + one[3], a.d)
  const held = act === 'garden' || act === 'milk'
  if (act === 'garden') {
    const tilt = ease((e - 0.1) * 4) * 0.45, X = a.x + a.d * 12, Y = G - base - 24
    c.save(); c.translate(X, Y); c.scale(a.d, 1); c.rotate(tilt); c.strokeStyle = INK; c.fillStyle = PAPER; c.lineWidth = 1.4
    c.beginPath(); c.rect(1, -1, 9, 8); c.fill(); c.stroke(); c.beginPath(); c.moveTo(10, 5); c.lineTo(18, -2); c.moveTo(16, -4); c.lineTo(20, 0); c.stroke(); c.beginPath(); c.arc(4, -1, 4, Math.PI, 0); c.stroke(); c.restore()
    for (let i = 0; i < 12; i++) { const p = (s.t * 1.7 + noise(i)) % 1; line(c, [X + 18 + p * (10 + noise(i + 7) * 105), 24 + Math.sin(p * 3) * 6 - p * p * 18, X + 19 + p * (10 + noise(i + 7) * 105), 22 + Math.sin(p * 3) * 6 - p * p * 18], PROP, 1.1) }
  }
  if (held) {
    // five-second bar
    const w = 40, y = G - base - 54
    c.fillStyle = PAPER; c.fillRect(a.x - w / 2, y, w, 6); c.fillStyle = col; c.fillRect(a.x - w / 2, y, w * Math.min(1, e / HOLD_SECS), 6); c.strokeStyle = INK; c.lineWidth = 1.3; c.strokeRect(a.x - w / 2, y, w, 6)
  }
}

function tag(c: C, text: string, x: number, floor: number, col: string) {
  c.font = `600 12px ${FONT}`; c.textAlign = 'center'; c.fillStyle = col
  if (floor > UP - 1) { c.font = `600 10.5px ${FONT}`; c.fillText(text, x, G - floor + 10) } else c.fillText(text, x, G - floor + 18)
}
function label(c: C, a: Actor, t: number) {
  const text = a.name || (a.me ? 'you' : '')
  if (!text) return
  tag(c, text, a.x, floorOf(a, t), a.me ? '#8f2927' : INK)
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
function bubble(c: C, a: Actor, t: number, top: number) {
  const e = t - a.sayAt
  c.font = `500 13px ${FONT}`
  const lines = wrap(c, a.say, 170), w = Math.max(...lines.map((l) => c.measureText(l).width)) + 18, h = lines.length * 16 + 10
  const x = a.x - w / 2, y = Math.max(4, G - top - 50 - h)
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
  for (let i = 0; i < 5; i++) { const span = w + 260; cloud(c, ((((i * 310 + s.ambient * 4 - cam * 0.15) % span) + span) % span) - 130, 14 + noise(i + 3) * 62, 0.7 + noise(i) * 0.6) }
  c.save(); c.translate(-left, 0)
  c.fillStyle = '#c4b392'; c.fillRect(left, G, right - left, H - G)
  line(c, [left, 0, right, 0], INK, 1.3)
  // grass, and a wood at each end so the view never runs out
  for (let i = Math.floor(left / 47); i <= right / 47; i++) {
    const x = i * 47 + noise(i) * 30
    if ((x < 760 || x > 1390) && (x < 1800 || x > 2060)) line(c, [x - 3, 5, x, 0, x + 2, 6], FAINT, 1.1)
  }
  for (let i = Math.floor(left / 74) - 1; i <= right / 74 + 1; i++) { const x = i * 74 + noise(i + 60) * 34; if (x < -230 || x > 2530) tree(c, x, 74 + noise(i) * 44) }
  tree(c, 322, 78); tree(c, 1640, 92); tree(c, 1792, 70); tree(c, 2076, 84); tree(c, 20, 82)
  hoop(c, s)
  line(c, [396, 0, 398, 14]); line(c, [444, 0, 442, 14]); line(c, [392, 14, 448, 14], PROP, 2); line(c, [398, 14, 398, 29]); line(c, [442, 14, 442, 29]); line(c, [396, 22, 444, 22]); line(c, [396, 28, 444, 28])
  birds(c, s)
  line(c, [690, 0, 690, 27], PROP, 2); c.beginPath(); c.roundRect(680, G - 43, 22, 16, 3); c.fillStyle = PAPER; c.fill(); c.strokeStyle = PROP; c.lineWidth = 1.5; c.stroke(); line(c, [684, 38, 698, 38], INK, 2); line(c, [702, 32, 706, 32, 706, 42, 702, 42], RED, 1.4)
  // hitching rail and trough
  line(c, [-150, 0, -150, 24], PROP, 2); line(c, [-112, 0, -112, 24], PROP, 2); line(c, [-156, 20, -106, 20], PROP, 2); line(c, [-40, 9, -37, 0, -13, 0, -10, 9, -40, 9])
  house(c, s); garden(c, s); grill(c, s); pond(c, s); farm(c, s)
  const people = [...s.actors].sort((a, b) => Number(a.me) - Number(b.me))
  // an animal's name gives way to the name of anyone standing right there
  const named = (text: string, x: number, f: Floor) => { if (!s.actors.some((a) => a.f === f && Math.abs(a.x - x) < 42 && (a.me || a.name))) tag(c, text, x, f * UP, PROP) }
  const drawn = (a: Actor) => {
    const rides = s.horse.by === a.id, h = handOf(a, rides), up = floorOf(a, s.t)
    if (rides) horse(c, s)
    person(c, a, s)
    if (s.cat.by === a.id) catAt(c, h.x, up + h.y - 8, a.d, s)
    if (s.ball.by === a.id) ballAt(c, h.x, up + h.y + (a.me && s.aim ? 10 : 0))
  }
  people.filter((a) => a.act === 'shower').forEach(drawn)
  showerFront(c, s)
  for (const p of s.drops) itemAt(c, p.kind, p.x, p.f * UP + (p.kind === 'milk' ? 3 : 4), 1)
  if (!s.horse.by) { horse(c, s); named('Moyna', s.horse.x, 0) }
  named('Meena', 2262, 0)
  if (!s.cat.by) { const y = s.cat.climb ? s.cat.climb * UP : s.cat.f * UP; catAt(c, s.cat.x, y, s.cat.d, s); if (!s.cat.climb) named('Kitty', s.cat.x, s.cat.f) }
  people.filter((a) => a.act !== 'shower').forEach(drawn)
  if (!s.ball.by) ballAt(c, s.ball.x, s.ball.f * UP + s.ball.y)
  if (s.aim) s.aim.forEach(([x, y]) => { c.beginPath(); c.arc(x, G - y, 1.6, 0, 7); c.fillStyle = RED; c.fill() })
  const topOf = (a: Actor) => floorOf(a, s.t) + a.y + (s.horse.by === a.id ? 18 : 0)
  people.forEach((a) => { label(c, a, s.t); if (a.say) bubble(c, a, s.t, topOf(a)) })
  const me = people.find((a) => a.me)!
  if (s.hint && !me.say) {
    c.font = `500 12px ${FONT}`; c.textAlign = 'center'
    const tw = c.measureText(s.hint).width, y = G - topOf(me) - (me.act === 'shower' ? 84 : 58)
    c.fillStyle = 'rgba(228,217,193,.88)'; c.fillRect(me.x - tw / 2 - 4, y - 11, tw + 8, 16); c.fillStyle = INK; c.fillText(s.hint, me.x, y + 1)
  }
  c.restore()
}
