// All the drawing for the scene: thin ink lines on paper, small stick figures, one accent colour for you.
// World units: x runs along the ground, y is height above it.
import { FLOWERS_MAX, type Act, type BallState, type CatState, type Drop, type Floor, type HorseState, type Item, type Rally } from './net'

export const H = 372
export const G = 312          // where the ground line sits, from the top
export const UP = 104         // height of the upstairs floor
export const MIN_X = -190
export const MAX_X = 2660
export const HOUSE = { left: 770, right: 1380 }
export const STAIRS = { foot: 1104, top: 1220 }
export const BALL_R = 6
export const HOOP = { board: 118, rim: 122, tip: 146, y: 94 }
export const HOLD_SECS = 5
export const FARM = { left: 2104, barn: 2410, right: 2620 }
export const POND = { left: 1822, right: 2040 }
/** How high up you sit on the horse. */
const SADDLE = 25
/** Where the hook hangs, from whoever is fishing. */
export const HOOK = { x: 40, y: -16 }
export const PING = { L: 1270, R: 1346, net: 1308 }

/** How long each activity lasts. Infinity: until you stop. */
export const SECS: Record<Act, number> = {
  birds: 5.5, slip: 0.4, coffee: 4.5, laptop: Infinity, shower: Infinity, garden: HOLD_SECS, bench: Infinity,
  up: 1.3, down: 1.3, sleep: Infinity, read: Infinity, pingL: Infinity, pingR: Infinity,
  fish: Infinity, grill: HOLD_SECS, milk: HOLD_SECS, eat: 2.6, drink: 2.6, fridge: Infinity,
}
export type Spot = { act: Act; f: Floor; x: number; d: -1 | 1; at: number; r?: number; label: string }
/** x: where you stand. at, r: where the thing itself is and how wide, for clicks. */
export const SPOTS: Spot[] = [
  { act: 'bench', f: 0, x: 420, d: 1, at: 420, r: 28, label: 'sit' },
  { act: 'birds', f: 0, x: 530, d: 1, at: 575, r: 28, label: 'feed the birds' },
  { act: 'slip', f: 0, x: 672, d: 1, at: 690, label: 'drop a slip' },
  { act: 'fridge', f: 0, x: 820, d: -1, at: 797, r: 18, label: 'open the fridge' },
  { act: 'coffee', f: 0, x: 842, d: 1, at: 874, r: 34, label: 'brew coffee' },
  { act: 'laptop', f: 0, x: 1000, d: 1, at: 1024, r: 32, label: 'use the laptop' },
  { act: 'up', f: 0, x: STAIRS.foot, d: 1, at: 1162, r: 48, label: 'go upstairs' },
  { act: 'shower', f: 0, x: 1300, d: 1, at: 1300, r: 28, label: 'take a shower' },
  { act: 'garden', f: 0, x: 1448, d: 1, at: 1532, r: 66, label: 'water' },
  { act: 'grill', f: 0, x: 1690, d: 1, at: 1712, r: 22, label: 'grill the fish' },
  { act: 'fish', f: 0, x: 1885, d: 1, at: 1930, r: 108, label: 'fish' },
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
  /** Seeds on the ground, and how far down from the branch each bird is (0..1). */
  birds: { down: number[]; until: number; seeds: { at: number; from: number }[] }
  fish: { x: number; y: number; d: -1 | 1; shy: number }[]
  bite: boolean
  /** 0..1 while your catch comes up out of the water, otherwise -1. */
  reel: number
  /** The last one is Meena. */
  cows: { x: number; d: -1 | 1; walking: boolean }[]
  mooAt: number
  /** What's in your fridge, and which kind you're pointing at. */
  fridge: Record<Item, number>; pick: Item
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
  for (const { at, from } of s.birds.seeds) {
    const e = s.t - at
    for (let i = 0; i < 8; i++) {
      const p = Math.min(1, (e - 0.3) * 2 - i * 0.05)
      if (p > 0 && e < 2.6 + i * 0.3) ring(c, mix(from + 10, 548 + i * 5, p), mix(26, 1, p) + Math.sin(p * Math.PI) * 9, 0.7, INK)
    }
  }
  s.birds.down.forEach((raw, i) => {
    const down = ease(raw), flying = raw > 0 && raw < 1
    bird(c, mix(560 + i * 11, 541 + i * 21, down), mix(65 - i * 2.6, 0, down) + Math.sin(down * Math.PI) * 10, i % 2 ? 1 : -1, s.t, flying, raw >= 1 ? Math.max(0, Math.sin(s.t * 9 + i * 2)) * 5 : 0)
  })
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
  for (const x of [L, R]) { line(c, [x, UP, x, 74], PROP, 2); line(c, [x, UP + T, x, UP], PROP, 2) }
  c.fillStyle = '#c4b392'; c.fillRect(L, G - UP, R - L, UP - T); line(c, [L, UP, R, UP], INK, 1.3); line(c, [L, T, R, T])
  for (const x of [932, 1092, 1232]) { line(c, [x, T, x, 74]); line(c, [x, UP + T, x, UP + 56]) }

  // kitchen
  rect(c, 846, 0, 62, 26, PAPER); line(c, [842, 26, 912, 26], PROP, 2); line(c, [877, 0, 877, 26], PROP, 1); ring(c, 872, 14, 0.8); ring(c, 882, 14, 0.8)
  fridge(c, s)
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
  line(c, [1278, 20, 1338, 20], INK, 2.2); line(c, [PING.net, 20, PING.net, 26], PROP, 1.4)
  line(c, [1284, 20, 1282, 0]); line(c, [1332, 20, 1334, 0]); line(c, [PING.net, T, PING.net, 80], PROP, 1); line(c, [1294, 72, 1300, 80, 1316, 80, 1322, 72, 1294, 72])
  const players = s.actors.filter((a) => a.act === 'pingL' || a.act === 'pingR')
  if (players.length === 1) partner(c, s, players[0].act === 'pingL' ? 'R' : 'L')
  if (s.rally.to || s.rally.count) {
    c.font = `600 13px 'JetBrains Mono', monospace`; c.textAlign = 'center'; c.fillStyle = PROP; c.fillText(String(s.rally.count), PING.net, G - 58)
  }
  const pb = pingBall(s)
  if (pb) ring(c, pb[0], pb[1], 2, INK, PAPER, 1.3)
  c.restore()
}
/** Plays the other side of the table until a visitor takes it. */
function partner(c: C, s: Scene, side: 'L' | 'R') {
  const x = side === 'L' ? PING.L - 12 : PING.R + 12, d = side === 'L' ? 1 : -1, e = s.t - s.rally.at
  const k = s.rally.to && s.rally.to !== side ? Math.max(0, 1 - e * 5) : 0, bob = Math.abs(Math.sin(s.ambient * 3)) * 0.8
  const L = (pts: number[]) => line(c, pts.map((v, i) => (i % 2 ? v + bob : x + v * d)), PROP, 1.5)
  L([-3, -bob, -2, 7.5, 0, 15, 3, 7.5, 4, -bob]); L([0, 15, 0, 29]); L([0, 27, -4, 21, -5, 16]); L([0, 27, 6, 23, 9 + k * 4, 25 + k * 5])
  ring(c, x + d * 0.6, 34.4 + bob, 5, PROP, PAPER, 1.5); ring(c, x + d * (12 + k * 4), 27 + k * 5 + bob, 3, PROP, PAPER, 1.3)
}
function fridge(c: C, s: Scene) {
  const open = s.actors.some((a) => a.act === 'fridge'), mine = s.actors.some((a) => a.me && a.act === 'fridge')
  rect(c, 782, 0, 30, 60, open ? '#f0e8d5' : PAPER)
  if (!open) { line(c, [782, 39, 812, 39], PROP, 1); line(c, [808, 44, 808, 52]); line(c, [808, 24, 808, 33]); return }
  line(c, [782, 60, 773, 56, 773, -2, 782, 0]); line(c, [776, 24, 776, 33])
  for (const y of [20, 40]) line(c, [782, y, 812, y], PROP, 1)
  if (!mine) return
  const shelf: Record<Item, number> = { milk: 41, cooked: 25, fish: 5 }
  for (let i = 0; i < s.fridge.milk; i++) bottle(c, 787 + i * 6.7, 41, 1)
  for (const kind of ['cooked', 'fish'] as const) for (let i = 0; i < s.fridge[kind]; i++) fishAt(c, 790.5 + (i % 2) * 13, shelf[kind] + (i > 1 ? 8 : 0), 1, 0.62, INK, kind === 'cooked')
  if (s.fridge[s.pick]) { const y = shelf[s.pick] + 4; c.beginPath(); c.moveTo(814, G - y); c.lineTo(819, G - y - 3); c.lineTo(819, G - y + 3); c.fillStyle = RED; c.fill() }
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

export const flight = (r: Rally) => Math.max(0.6, 0.95 - r.count * 0.015)
function pingBall(s: Scene): [number, number] | null {
  const r = s.rally
  if (!r.to) return null
  const p = Math.min(1.25, (s.t - r.at) / flight(r)), end = PING[r.to], start = PING[r.to === 'L' ? 'R' : 'L']
  // over the net, one bounce on the far half, then up to the bat
  return [start + (end - start) * p, p < 0.7 ? 22 + (1 - p / 0.7) * 5 + Math.sin((p / 0.7) * Math.PI) * 10 : 22 + Math.sin(((p - 0.7) / 0.3) * 1.57) * 7]
}

function animal(c: C, x: number, y: number, d: number, k: number, draw: () => void) {
  c.save(); c.translate(x, G - y); c.scale(d * k, k); c.strokeStyle = INK; c.lineWidth = 1.6 / Math.sqrt(k); c.fillStyle = PAPER; draw(); c.restore()
}
function legs(c: C, xs: number[], top: number, swing: number) {
  xs.forEach((x, i) => { const k = Math.sin(swing + (i % 2) * Math.PI + (i > 1 ? 1.2 : 0)) * (swing ? 7 : 0); c.beginPath(); c.moveTo(x, -top); c.lineTo(x + k * 0.5, -top / 2); c.lineTo(x + k, 0); c.stroke() })
}
/** One leg as an outline: hip, knee, fetlock, hoof. Angles are from straight down, positive forward. */
function limb(c: C, x: number, y: number, a: number, b: number, w: number) {
  const kx = x + Math.sin(a) * 13, ky = y + Math.cos(a) * 13, fx = kx + Math.sin(a + b) * 9.5, fy = ky + Math.cos(a + b) * 9.5
  c.beginPath(); c.moveTo(x - w, y); c.quadraticCurveTo(kx - 2.6, ky - 5, kx - 1.7, ky); c.lineTo(fx - 1.3, fy); c.lineTo(fx - 1.9, fy + 3)
  c.lineTo(fx + 3.4, fy + 3); c.lineTo(fx + 1.5, fy); c.lineTo(kx + 1.8, ky); c.quadraticCurveTo(kx + 2.6, ky - 5, x + w, y)
  c.fill(); c.stroke()
  c.beginPath(); c.moveTo(fx - 1.4, fy + 0.4); c.lineTo(fx + 1.9, fy + 0.4); c.stroke()
}
function horse(c: C, s: Scene) {
  const h = s.horse, rider = s.actors.find((a) => a.id === h.by), run = Boolean(rider?.v)
  const nod = run ? Math.sin(s.t * 13) * 1.3 : Math.sin(s.ambient) * 0.6, sway = run ? Math.sin(s.t * 13) * 2 - 3 : Math.sin(s.ambient * 1.3) * 1.2
  const swing = (phase: number, rest: [number, number]): [number, number] => {
    if (!run) return rest
    const p = s.t * 13 + phase
    return [Math.sin(p) * 0.62, -Math.max(0, Math.cos(p)) * 1.1]
  }
  animal(c, h.x, rider?.y ?? 0, h.d, 1, () => {
    c.lineWidth = 1.5
    // far legs; standing still, one foreleg is lifted
    limb(c, -15, -25.5, ...swing(2.6, [0.24, -0.2]), 4); limb(c, 17, -25.5, ...swing(4.4, [1.05, -1.35]), 3.6)
    // tail
    c.beginPath(); c.moveTo(-18, -40); c.bezierCurveTo(-28, -42, -32, -34, -34 + sway, -27); c.lineTo(-37 + sway, -26); c.quadraticCurveTo(-34 + sway, -24, -36 + sway, -19); c.lineTo(-41 + sway, -18.5)
    c.quadraticCurveTo(-38 + sway, -14, -42 + sway, -13.5); c.quadraticCurveTo(-30 + sway, -13, -25 + sway * 0.6, -22); c.quadraticCurveTo(-24, -30, -21.5, -35); c.fill(); c.stroke()
    // body, neck and head
    c.beginPath(); c.moveTo(-19, -40); c.bezierCurveTo(-12, -44, -4, -40.5, 2, -40.5); c.bezierCurveTo(8, -40.5, 12, -43, 17, -47.5); c.quadraticCurveTo(23, -53.5, 30, -53.5 + nod)
    c.lineTo(32.6, -58 + nod); c.lineTo(33.4, -52.8 + nod); c.lineTo(38.6, -42.6 + nod); c.quadraticCurveTo(39.6, -38.4 + nod, 36, -38.6 + nod); c.quadraticCurveTo(33.5, -41.6 + nod, 30.5, -43 + nod)
    c.quadraticCurveTo(28.4, -42 + nod, 27.4, -43.6 + nod); c.quadraticCurveTo(24, -38, 22.6, -33); c.quadraticCurveTo(23.4, -26.5, 18, -24); c.quadraticCurveTo(6, -20.6, -8, -24); c.quadraticCurveTo(-14, -21, -20, -23); c.bezierCurveTo(-22, -28, -23.5, -36, -19, -40)
    c.fill(); c.stroke()
    // near legs, open at the top so they flow into the body
    limb(c, -17, -24.5, ...swing(0, [-0.16, 0.12]), 5); limb(c, 14.5, -24, ...swing(1.8, [0, 0]), 3.6)
    // mane: a spiky ridge down the neck
    c.beginPath(); c.moveTo(29, -53.2 + nod); c.lineTo(22, -54.6); c.lineTo(23, -52.6); c.lineTo(17, -51.2); c.lineTo(18.4, -49.6); c.lineTo(12.6, -47.4); c.lineTo(14, -46); c.lineTo(8.6, -43.4); c.quadraticCurveTo(18, -44, 29.4, -51.4 + nod); c.fill(); c.stroke()
    // shoulder, flank, jaw, eye
    c.lineWidth = 1.1; c.beginPath(); c.moveTo(17, -40); c.quadraticCurveTo(21, -36.5, 22, -33); c.moveTo(-10, -31); c.quadraticCurveTo(-9, -27, -11.4, -24.4)
    c.moveTo(28.4, -49 + nod); c.quadraticCurveTo(26.6, -45.6 + nod, 28.6, -44 + nod); c.stroke()
    c.fillStyle = INK; c.beginPath(); c.arc(32.4, -48.6 + nod, 0.9, 0, 7); c.fill()
    // saddle cloth
    c.beginPath(); c.moveTo(-6, -41.4); c.quadraticCurveTo(0, -37.4, 6, -41); c.strokeStyle = RED; c.lineWidth = 2.4; c.stroke()
  })
}
function cow(c: C, x: number, d: number, k: number, s: Scene, seed: number, walking: boolean) {
  const nod = walking ? Math.sin(s.t * 6) : Math.max(0, Math.sin(s.ambient * 0.5 + seed)) * 7, tail = Math.sin(s.ambient * 2 + seed) * 4
  animal(c, x, 0, d, k, () => {
    c.beginPath(); c.moveTo(-23, -28); c.quadraticCurveTo(-29, -20, -27 + tail, -9); c.stroke()
    legs(c, [-18, -13, 13, 18], 13, walking ? s.t * 6 : 0)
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
  const { left: L, barn: B, right: R } = FARM, M = (B + R) / 2
  // barn, open at the front so the cattle can wander in
  c.beginPath(); for (const [x, y] of [[B, 1], [B, 72], [B + 26, 104], [M, 128], [R - 26, 104], [R, 72], [R, 1]]) c.lineTo(x, G - y)
  c.fillStyle = PAPER; c.fill()
  for (let x = B + 21; x < R; x += 21) line(c, [x, 0, x, 70], 'rgba(93,80,60,.2)', 1)
  line(c, [B - 9, 66, B + 26, 106, M, 131, R - 26, 106, R + 9, 66], PROP, 2.2); line(c, [B, 72, R, 72]); line(c, [B, 0, B, 72], PROP, 2); line(c, [R, 0, R, 72], PROP, 2)
  rect(c, M - 46, 82, 92, 21, PAPER); line(c, [M - 36, 103, M - 36, 113]); line(c, [M + 36, 103, M + 36, 113])
  c.font = `600 14px ${FONT}`; c.textAlign = 'center'; c.fillStyle = INK; c.fillText("RJS's Farm", M, G - 88)
  line(c, [M, 72, M, 60], PROP, 1); rect(c, M - 3, 51, 6, 9)
  // straw and a manger
  for (let i = 0; i < 14; i++) line(c, [R - 56 + i * 3.6, 0, R - 58 + i * 3.6 + noise(i) * 5, 10 + noise(i + 5) * 9], LEAF, 1.2)
  line(c, [B + 14, 13, B + 18, 4, B + 50, 4, B + 54, 13, B + 14, 13]); line(c, [B + 20, 4, B + 17, 0]); line(c, [B + 48, 4, B + 51, 0])
  // fence, up to the barn door
  for (let x = L; x < B; x += 30.6) line(c, [x, 0, x, 25], PROP, 1.8)
  line(c, [L, 20, B, 20]); line(c, [L, 11, B, 11])
  s.cows.forEach((k, i) => cow(c, k.x, k.d, i === 2 ? 0.62 : 1, s, i * 2, k.walking))
  for (const a of s.actors) if (a.act === 'milk') {
    const x = a.x + a.d * 29
    bottle(c, x, 0, Math.min(1, (s.t - a.at) / HOLD_SECS)); if (Math.sin(s.t * 13) > -0.2) line(c, [x, 9, x, 13], INK, 1)
  }
}

function pond(c: C, s: Scene) {
  const { left: L, right: R } = POND
  c.beginPath(); c.moveTo(L, G); c.bezierCurveTo(L + 10, G + 52, R - 10, G + 52, R, G); c.closePath(); c.fillStyle = '#a9b3a0'; c.fill(); c.strokeStyle = PROP; c.lineWidth = 1.4; c.stroke()
  for (const f of s.fish) { c.globalAlpha = 1 - f.shy; fishAt(c, f.x, f.y, f.d, 0.85, PROP); c.globalAlpha = 1 }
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
  if (e >= 0) { fishAt(c, 1713, 29, 1, 0.95, INK, e > 3.4); wisp(c, 1706, 34, s.t, 34); wisp(c, 1719, 34, s.t + 1.4, 28) }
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
  const run = s.cat.running, eating = !run && s.t - s.cat.fed < 3.2, happy = !eating && s.t - s.cat.purr < 2.5, wag = Math.sin(s.ambient * (happy ? 5 : 1.6)) * 1.6
  c.save(); c.translate(x, G - y); c.scale(d, 1); c.strokeStyle = INK; c.lineWidth = 1.5; c.fillStyle = PAPER
  const path = (f: () => void, fill = false) => { c.beginPath(); f(); if (fill) c.fill(); c.stroke() }
  const bell = (bx: number, by: number) => { c.fillStyle = PAPER; c.lineWidth = 1.1; path(() => c.arc(bx, by, 1.7, 0, 7), true); c.fillStyle = INK; c.fillRect(bx - 0.4, by + 0.2, 0.8, 1.2) }
  if (run || eating) {
    // on all fours, side on
    const k = run ? Math.sin(s.t * 22) * 5 : 0, hx = 11, hy = eating ? -7 + Math.sin(s.t * 12) : -14
    path(() => { c.moveTo(-8, -7); c.lineTo(-9 - k, 0); c.moveTo(-6, -7); c.lineTo(-6 + k, 0); c.moveTo(6, -7); c.lineTo(7 + k, 0); c.moveTo(8, -7); c.lineTo(9 - k, 0) })
    path(() => { c.moveTo(-9, -10); c.quadraticCurveTo(-15, -11, -17, -18 + wag); c.quadraticCurveTo(-18, -22 + wag, -15, -22 + wag) })
    path(() => { c.moveTo(-10, -8); c.quadraticCurveTo(-10, -13, -3, -12.4); c.quadraticCurveTo(4, -12, hx - 4, hy - 3); c.lineTo(hx, hy + 4); c.quadraticCurveTo(8, -5, 2, -5.6); c.quadraticCurveTo(-7, -4, -10, -8) }, true)
    path(() => { c.moveTo(hx - 4, hy - 2); c.lineTo(hx - 3, hy - 7.5); c.lineTo(hx, hy - 4.6); c.lineTo(hx + 1.6, hy - 6.8); c.lineTo(hx + 2.4, hy - 3.6); c.lineTo(hx + 5.6, hy); c.quadraticCurveTo(hx + 4.4, hy + 3.4, hx + 0.6, hy + 3); c.quadraticCurveTo(hx - 3.4, hy + 2.6, hx - 4, hy - 2) }, true)
    c.fillStyle = INK; c.beginPath(); c.arc(hx + 2.2, hy - 0.9, 0.8, 0, 7); c.fill()
    c.strokeStyle = RED; path(() => { c.moveTo(hx - 4.6, hy - 1); c.quadraticCurveTo(hx - 3, hy + 3, hx + 0.4, hy + 3.8) }); c.strokeStyle = INK; bell(hx, hy + 5.2)
  } else {
    // sitting upright in profile, tail curled round the front
    c.translate(0, -4.4)
    path(() => {
      c.moveTo(1, -22); c.quadraticCurveTo(1, -24, 2, -25); c.lineTo(3.6, -29.4); c.quadraticCurveTo(5.2, -28, 5.4, -25.8); c.lineTo(6.6, -28.2); c.lineTo(7.2, -25)
      c.quadraticCurveTo(8.4, -23.6, 10, -22.6); c.quadraticCurveTo(9.8, -20.6, 8, -20.2); c.quadraticCurveTo(5.8, -20, 6.2, -18); c.quadraticCurveTo(8, -14.5, 6, -9.5)
      c.lineTo(5.8, -2); c.quadraticCurveTo(8, -1.6, 7.6, 0); c.lineTo(3.4, 0); c.lineTo(-5, 0); c.quadraticCurveTo(-8.6, -3, -7.4, -8); c.quadraticCurveTo(-6.4, -13.4, -1, -16); c.quadraticCurveTo(1.4, -17.6, 1, -22)
    }, true)
    c.lineWidth = 1.2
    path(() => { c.moveTo(-3.4, -8.6); c.bezierCurveTo(1.6, -10, 2.8, -4, -0.6, -1.4); c.lineTo(3, -1) }) // haunch
    path(() => { c.moveTo(1.4, -11.5); c.quadraticCurveTo(2.6, -8, 3.4, -1) })                              // near foreleg
    c.lineWidth = 1.5
    path(() => { c.moveTo(-6.4, -4); c.bezierCurveTo(-12, -1, -8, 2.6, -2, 2.2); c.quadraticCurveTo(3, 2, 4 + wag, 0.6 - Math.abs(wag)); c.quadraticCurveTo(6 + wag, -1 - Math.abs(wag), 6.4 + wag, 1.4); c.quadraticCurveTo(5, 4.6, -1, 4.6); c.bezierCurveTo(-9, 5, -13.4, 1, -7.4, -5) }, true)
    c.lineWidth = 1.1; path(() => { c.moveTo(6, -23.4); c.quadraticCurveTo(7, -22.6, 8, -23.4) })
    c.strokeStyle = RED; c.lineWidth = 1.8; path(() => { c.moveTo(0.6, -19); c.quadraticCurveTo(3, -17.2, 6.2, -17.4) }); c.strokeStyle = INK; bell(5.8, -14.8)
  }
  c.restore()
  if (eating) fishAt(c, x + d * 19, 3, -d, 0.75, INK)
  if (happy) for (let i = 0; i < 2; i++) {
    const p = (s.t * 0.8 + i / 2) % 1, px = x + Math.sin(p * 5 + i * 2) * 6, py = G - y - 37 - p * 18
    c.globalAlpha = 1 - p; c.fillStyle = RED; c.beginPath(); c.moveTo(px, py + 3); c.bezierCurveTo(px - 6, py - 2, px - 2.4, py - 5, px, py - 2); c.bezierCurveTo(px + 2.4, py - 5, px + 6, py - 2, px, py + 3); c.fill(); c.globalAlpha = 1
  }
}

/** Where a held ball or cat sits. */
export const handOf = (a: Actor, riding = false) => ({ x: a.x + a.d * 10, y: a.y + 25 + (riding ? SADDLE : 0) })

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
  const base = floor + a.y + (riding ? SADDLE : 0) + (seated ? -1 : 0) + Math.abs(walk) * 1.2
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
  else if (act === 'fridge') one = [6, 24, 12, 27]
  else if (act === 'read') { one = [6, 21, 11, 22]; two = [5, 20, 10, 21] }
  else if (act === 'milk') { const k = Math.sin(s.t * 13) * 2; one = [8, 21, 22, 16 + k]; two = [8, 19, 20, 16 - k] }
  else if (act === 'fish') { one = [6, 23, 11, 25 + (s.bite && a.me ? Math.sin(s.t * 30) : 0)]; two = [5, 20, 9, 23] }
  else if (act === 'pingL' || act === 'pingR') { const me = act === 'pingL' ? 'L' : 'R', k = Math.max(0, 1 - (s.t - s.rally.at) * 5) * (s.rally.to && s.rally.to !== me ? 1 : 0); one = [6, 23, 9 + k * 4, 25 + k * 5] }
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
    const reel = a.me ? s.reel : -1, up = Math.max(0, reel), X = a.x + a.d * 10, tip = X + a.d * (34 - up * 12), top = 52 + up * 14
    const dip = s.bite && a.me ? 3 + Math.sin(s.t * 26) * 2 : Math.sin(s.ambient * 2)
    // the hook, or your catch swinging in to your hand
    const hx = mix(a.x + a.d * HOOK.x, X + a.d * 6, ease(up)), hy = mix(HOOK.y, 24, ease(up * 1.15)) + Math.sin(up * Math.PI) * 8
    line(c, [X, 25, tip, top], INK, 1.6)
    c.beginPath(); c.moveTo(tip, G - top); c.quadraticCurveTo(mix(tip, hx, 0.8) + a.d * 3, G - (top + hy) / 2, hx, G - hy); c.strokeStyle = PROP; c.lineWidth = 0.9; c.stroke()
    if (reel < 0) { ring(c, hx + a.d * 0.4, -1 - dip, 2.4, INK, RED, 1.1); ring(c, hx, hy, 0.9, INK, INK, 0.5) }
    else {
      c.save(); c.translate(hx, G - hy + 7); c.rotate(-Math.PI / 2 + Math.sin(s.t * 30) * 0.25); fishAt(c, 0, G, 1, 0.9, INK); c.restore()
      if (up < 0.35) for (let i = 0; i < 6; i++) { const k = up / 0.35, sx = a.x + a.d * HOOK.x + (i - 2.5) * 6 * k; ring(c, sx, 2 + Math.sin(k * Math.PI) * (8 + noise(i) * 10), 1, PROP) }
    }
    if (s.bite && a.me) { c.font = `700 18px ${FONT}`; c.textAlign = 'center'; c.fillStyle = RED; c.fillText('!', hx, G - 12) }
  }
  if (act === 'read') { const X = a.x + a.d * 11, Y = floor + 23; line(c, [X - 4, Y + 5, X, Y, X + 5, Y + 4], INK, 1.6); line(c, [X, Y, X, Y + 1], INK, 1.6) }
  if (act === 'pingL' || act === 'pingR') ring(c, a.x + a.d * (one[2] + 3), base + one[3] + 2, 3, INK, RED, 1.2)
  if (a.item && act !== 'grill' && act !== 'fish' && !(act === 'coffee' && e > 1.5)) itemAt(c, a.item, a.x + a.d * (one[2] + 2), base + one[3], a.d)
  const held = act === 'garden' || act === 'milk' || act === 'grill'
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
function bubble(c: C, text: string, at: number, e: number, top: number) {
  c.font = `500 13px ${FONT}`
  const lines = wrap(c, text, 170), w = Math.max(...lines.map((l) => c.measureText(l).width)) + 18, h = lines.length * 16 + 10
  const x = at - w / 2, y = Math.max(4, G - top - 50 - h)
  c.save(); c.globalAlpha = Math.max(0, Math.min(1, e * 8, (SAY_SECS - e) * 4))
  c.beginPath(); c.roundRect(x, y, w, h, 7); c.fillStyle = '#f3ecdc'; c.fill(); c.strokeStyle = INK; c.lineWidth = 1.3; c.stroke()
  c.beginPath(); c.moveTo(at - 4, y + h - 0.8); c.lineTo(at, y + h + 5); c.lineTo(at + 4, y + h - 0.8); c.fill(); c.stroke()
  c.fillStyle = INK; c.textAlign = 'center'; lines.forEach((l, i) => c.fillText(l, at, y + 17 + i * 16))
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
  for (let i = Math.floor(left / 74) - 1; i <= right / 74 + 1; i++) { const x = i * 74 + noise(i + 60) * 34; if (x < -230 || x > 2700) tree(c, x, 74 + noise(i) * 44) }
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
  named('Meena', s.cows[2].x, 0)
  if (!s.cat.by) { const y = s.cat.climb ? s.cat.climb * UP : s.cat.f * UP; catAt(c, s.cat.x, y, s.cat.d, s); if (!s.cat.climb) named('Kitty', s.cat.x, s.cat.f) }
  people.filter((a) => a.act !== 'shower').forEach(drawn)
  if (!s.ball.by) ballAt(c, s.ball.x, s.ball.f * UP + s.ball.y)
  if (s.aim) s.aim.forEach(([x, y]) => { c.beginPath(); c.arc(x, G - y, 1.6, 0, 7); c.fillStyle = RED; c.fill() })
  const topOf = (a: Actor) => floorOf(a, s.t) + a.y + (s.horse.by === a.id ? SADDLE : 0)
  people.forEach((a) => { label(c, a, s.t); if (a.say) bubble(c, a.say, a.x, s.t - a.sayAt, topOf(a)) })
  if (s.t - s.mooAt < SAY_SECS) bubble(c, 'Moo...', s.cows[2].x, s.t - s.mooAt, -18)
  const me = people.find((a) => a.me)!
  const mooing = s.t - s.mooAt < SAY_SECS && !me.f && Math.abs(me.x - s.cows[2].x) < 60
  if (s.hint && !me.say && !mooing) {
    c.font = `500 12px ${FONT}`; c.textAlign = 'center'
    const tw = c.measureText(s.hint).width, y = G - topOf(me) - (me.act === 'shower' ? 84 : !s.horse.by && !me.f && Math.abs(me.x - s.horse.x) < 50 ? 72 : 58)
    c.fillStyle = 'rgba(228,217,193,.88)'; c.fillRect(me.x - tw / 2 - 4, y - 11, tw + 8, 16); c.fillStyle = INK; c.fillText(s.hint, me.x, y + 1)
  }
  c.restore()
}
