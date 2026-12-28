// All the drawing for the house scene. World units: x runs along the ground, y is down, G is ground level.
import type { Act } from './net'

export const H = 430
export const G = 340
export const MIN_X = 130
export const MAX_X = 2720

export type Spot = { act: Act; x: number; d: -1 | 1; label: string; short: string; secs: number }
/** secs = Infinity: keeps going until you walk away. */
export const SPOTS: Spot[] = [
  { act: 'ball', x: 540, d: -1, label: 'Shoot a hoop', short: 'Basketball', secs: 2.4 },
  { act: 'birds', x: 745, d: 1, label: 'Feed the birds', short: 'Birds', secs: 5.5 },
  { act: 'slip', x: 925, d: 1, label: 'Drop a slip', short: 'Slip box', secs: 0.5 },
  { act: 'coffee', x: 1135, d: 1, label: 'Brew coffee', short: 'Coffee', secs: 4.5 },
  { act: 'laptop', x: 1412, d: 1, label: 'Use the laptop', short: 'Laptop', secs: Infinity },
  { act: 'shower', x: 1762, d: 1, label: 'Take a shower', short: 'Shower', secs: Infinity },
  { act: 'garden', x: 2000, d: 1, label: 'Water the garden', short: 'Garden', secs: 4.5 },
  { act: 'cat', x: 2368, d: 1, label: 'Pet the cat', short: 'Cat', secs: 4.5 },
  { act: 'bench', x: 2560, d: 1, label: 'Sit on the bench', short: 'Bench', secs: Infinity },
]
export const spotOf = (act: Act) => SPOTS.find((s) => s.act === act)!

export type Actor = {
  id: string; me: boolean
  x: number; y: number; vy: number
  v: -1 | 0 | 1; d: -1 | 1
  err: number            // distance still to blend in after a network correction
  act: Act | null; at: number; ok: boolean
  mug: number            // carrying coffee until this time
  say: string; sayAt: number
  seen: number
  shirt: string; skin: string; hair: string
}
export type Scene = { t: number; ambient: number; actors: Actor[]; hoops: number; growth: number }

export const SAY_SECS = 3.5
const INK = '#1c1a17', PAPER = '#efe7d6', WOOD = '#a47c50', WOOD_D = '#7d5b38'
const RED = '#bc3b38', GREEN = '#4f7a4c', GREEN_D = '#3a5f3b', BLUE = '#5f7fa3', TILE = '#c9d6d3'
const FONT = "'Schibsted Grotesk', system-ui, sans-serif"

type C = CanvasRenderingContext2D

function box(c: C, x: number, y: number, w: number, h: number, fill: string, r = 0, lw = 2) {
  c.beginPath(); c.roundRect(x, y, w, h, r); c.fillStyle = fill; c.fill()
  if (lw) { c.strokeStyle = INK; c.lineWidth = lw; c.stroke() }
}
function line(c: C, pts: number[], color = INK, lw = 2) {
  c.beginPath(); c.moveTo(pts[0], pts[1])
  for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1])
  c.strokeStyle = color; c.lineWidth = lw; c.stroke()
}
function dot(c: C, x: number, y: number, r: number, fill: string, lw = 0) {
  c.beginPath(); c.arc(x, y, r, 0, 7); c.fillStyle = fill; c.fill()
  if (lw) { c.strokeStyle = INK; c.lineWidth = lw; c.stroke() }
}
function poly(c: C, pts: number[], fill: string, lw = 2) {
  c.beginPath(); c.moveTo(pts[0], pts[1])
  for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1])
  c.closePath(); c.fillStyle = fill; c.fill()
  if (lw) { c.strokeStyle = INK; c.lineWidth = lw; c.stroke() }
}
/** Puffs that rise and fade: steam and chimney smoke. */
function puffs(c: C, x: number, y: number, t: number, n: number, rise: number, size: number, color = '255,252,244') {
  for (let i = 0; i < n; i++) {
    const p = (t * 0.45 + i / n) % 1
    dot(c, x + Math.sin(p * 6 + i * 2) * size * 0.8, y - p * rise, size * (0.5 + p), `rgba(${color},${0.6 * (1 - p)})`)
  }
}
const mix = (a: number, b: number, p: number) => a + (b - a) * Math.min(1, Math.max(0, p))
const ease = (p: number) => { const q = Math.min(1, Math.max(0, p)); return q * q * (3 - 2 * q) }
const noise = (i: number) => { const s = Math.sin(i * 127.1) * 43758.5453; return s - Math.floor(s) }

/** Seconds since the longest-running actor started this activity, or -1. */
const since = (s: Scene, act: Act) => s.actors.reduce((m, a) => (a.act === act ? Math.max(m, s.t - a.at) : m), -1)

function tree(c: C, x: number, h: number, k: number) {
  line(c, [x, G, x, G - h * 0.55], WOOD_D, 9)
  line(c, [x, G - h * 0.4, x + 16, G - h * 0.58], WOOD_D, 5)
  const col = k % 2 ? '#7c8a55' : '#6b7d4c'
  dot(c, x - 20, G - h * 0.62, 27, col, 2); dot(c, x + 24, G - h * 0.64, 25, col, 2); dot(c, x, G - h * 0.82, 33, col, 2)
  c.fillStyle = col; c.fillRect(x - 20, G - h * 0.78, 40, h * 0.2)
}

function backdrop(c: C, cam: number, w: number, t: number) {
  const sky = c.createLinearGradient(0, 0, 0, G)
  sky.addColorStop(0, '#cbd3c4'); sky.addColorStop(1, '#eadfc4')
  c.fillStyle = sky; c.fillRect(0, 0, w, H)
  dot(c, w * 0.78 - cam * 0.03 + 40, 74, 25, '#e6b25c')
  for (let i = 0; i < 6; i++) {
    const span = w + 500
    const x = ((((i * 430 + t * 5 - cam * 0.12) % span) + span) % span) - 200
    const y = 46 + noise(i + 3) * 60
    c.fillStyle = 'rgba(255,250,238,.75)'
    c.beginPath(); c.ellipse(x, y, 46, 12, 0, 0, 7); c.ellipse(x + 26, y - 9, 26, 13, 0, 0, 7); c.fill()
  }
  for (const [par, base, amp, col] of [[0.25, 236, 26, '#b9bd98'], [0.5, 282, 18, '#a3aa7e']] as const) {
    c.beginPath(); c.moveTo(0, G)
    for (let x = 0; x <= w + 16; x += 16) {
      const wx = x + cam * par
      c.lineTo(x, base + Math.sin(wx / 170) * amp + Math.sin(wx / 71) * amp * 0.35)
    }
    c.lineTo(w + 16, G); c.closePath(); c.fillStyle = col; c.fill()
  }
}

function ground(c: C, left: number, right: number) {
  c.fillStyle = '#98a06a'; c.fillRect(left, G, right - left, 14)
  c.fillStyle = '#b99f74'; c.fillRect(left, G + 14, right - left, H - G - 14)
  line(c, [left, G, right, G], INK, 2)
  for (let i = Math.floor(left / 38); i <= right / 38; i++) {
    const x = i * 38 + noise(i) * 26
    dot(c, x, G + 30 + noise(i + 9) * 46, 1.5 + noise(i + 5) * 2, 'rgba(28,26,23,.22)')
    const house = x > 990 && x < 1910, court = x > 230 && x < 640
    if (!house && !court) line(c, [x - 4, G - 6, x, G, x + 3, G - 8], GREEN_D, 1.6)
  }
}

function court(c: C, s: Scene) {
  c.fillStyle = '#b86f4c'; c.fillRect(236, G, 400, 9)
  line(c, [540, G + 1, 540, G + 9], PAPER, 3)
  // pole, board, rim
  line(c, [262, G, 262, 176, 292, 176], INK, 6)
  box(c, 290, 138, 8, 66, PAPER, 1)
  line(c, [298, 192, 336, 192], RED, 4)
  for (let i = 0; i < 4; i++) line(c, [302 + i * 11, 193, 307 + i * 7.5, 217], 'rgba(28,26,23,.6)', 1.3)
  // score
  box(c, 226, 224, 58, 34, INK, 4, 0)
  c.fillStyle = '#e7b04f'; c.font = `700 20px 'JetBrains Mono', monospace`; c.textAlign = 'center'
  c.fillText(String(s.hoops).padStart(2, '0'), 255, 248)
}

function ball(c: C, x: number, y: number, r: number) {
  c.save(); c.translate(x, y); c.rotate(r)
  dot(c, 0, 0, 9, '#cf7638', 1.8)
  line(c, [-9, 0, 9, 0], INK, 1.2); line(c, [0, -9, 0, 9], INK, 1.2)
  c.restore()
}
function balls(c: C, s: Scene) {
  const shots = s.actors.filter((a) => a.act === 'ball')
  if (!shots.length) return ball(c, 500, G - 9, 0.4)
  for (const a of shots) {
    const e = s.t - a.at, hx = a.x - 15, hy = G - 88
    const tx = a.ok ? 319 : 338, ty = 188
    if (e < 0.45) ball(c, hx, G - 50 - 38 * ease(e / 0.45), 0)
    else if (e < 1.35) { const p = (e - 0.45) / 0.9; ball(c, mix(hx, tx, p), mix(hy, ty, p) - Math.sin(p * Math.PI) * 92, -p * 9) }
    else {
      const p = e - 1.35, fall = ty + 420 * p * p, floor = G - 9
      const tFall = Math.sqrt((floor - ty) / 420), after = p - tFall
      const y = after < 0 ? fall : floor - Math.abs(Math.sin(after * 8)) * 26 * Math.max(0, 1 - after * 2.4)
      ball(c, a.ok ? mix(tx, 350, after) : tx + p * 150, y, p * 6)
    }
  }
}

function birds(c: C, s: Scene) {
  // the tree they live in
  tree(c, 865, 190, 1)
  line(c, [865, 222, 806, 210], WOOD_D, 4)
  const e = since(s, 'birds')
  const feeder = s.actors.find((a) => a.act === 'birds')
  if (e > 0.5 && e < 5) for (let i = 0; i < 9; i++) {
    const p = Math.min(1, (e - 0.5) * 2 - i * 0.05)
    if (p > 0 && e < 2.6 + i * 0.25) dot(c, mix((feeder?.x ?? 745) + 18, 772 + i * 8, p), mix(G - 46, G - 2, p) - Math.sin(p * Math.PI) * 18, 1.7, '#e7b04f', 0.7)
  }
  const cols = [RED, BLUE, '#d29a3c']
  for (let i = 0; i < 3; i++) {
    const px = 812 + i * 17, py = 204 + i * 3, gx = 782 + i * 24, gy = G - 6
    const down = e < 0 ? 0 : ease((e - 0.8 - i * 0.15) / 0.8) * (1 - ease((e - 4.5) / 0.8))
    const flying = down > 0.01 && down < 0.99
    const x = mix(px, gx, down), y = mix(py, gy, down) - Math.sin(down * Math.PI) * 14
    const peck = down >= 0.99 ? Math.max(0, Math.sin(s.t * 9 + i * 2)) * 4 : 0
    c.save(); c.translate(x, y); c.scale(i % 2 ? 1 : -1, 1)
    if (!flying) line(c, [0, 0, 0, 5], INK, 1.3)
    c.beginPath(); c.ellipse(0, -4, 8, 5.5, -0.2, 0, 7); c.fillStyle = cols[i]; c.fill(); c.strokeStyle = INK; c.lineWidth = 1.5; c.stroke()
    dot(c, 7, -9 + peck, 4, cols[i], 1.5); poly(c, [10, -10 + peck, 15, -8 + peck, 10, -7 + peck], '#e7b04f', 1)
    dot(c, 8, -10 + peck, 0.9, INK)
    if (flying) poly(c, [-3, -6, 3, -6, -4, -6 + Math.sin(s.t * 38 + i) * 13], cols[i], 1.4)
    else line(c, [-7, -4, -13, -6], INK, 2)
    c.restore()
  }
}

function slipBox(c: C, s: Scene) {
  line(c, [955, G, 955, G - 44], WOOD_D, 7)
  box(c, 934, G - 78, 42, 36, RED, 5)
  line(c, [942, G - 66, 968, G - 66], INK, 4)
  c.fillStyle = PAPER; c.font = `700 9px ${FONT}`; c.textAlign = 'center'; c.fillText('SLIPS', 955, G - 50)
  const y = Math.sin(s.ambient * 2) * 1.5
  c.save(); c.translate(955, G - 76 + y); c.rotate(-0.08); box(c, -8, -10, 16, 13, PAPER, 1, 1.4); line(c, [-4, -6, 4, -6], INK, 1); c.restore()
}

function house(c: C, s: Scene) {
  const L = 1010, R = 1890, T = 158
  puffs(c, 1238, 38, s.ambient, 5, 46, 8, '120,108,90')
  box(c, 1222, 44, 32, 62, '#a65846', 1); box(c, 1217, 40, 42, 9, '#8c4638', 1)
  // rooms: kitchen, study, bathroom
  c.fillStyle = '#ead9b4'; c.fillRect(L, T, 300, G - T)
  c.fillStyle = '#bccab4'; c.fillRect(1310, T, 290, G - T)
  c.fillStyle = TILE; c.fillRect(1600, T, R - 1600, G - T)
  for (let x = 1600; x < R; x += 28) line(c, [x, T, x, G], 'rgba(28,26,23,.1)', 1)
  for (let y = T; y < G; y += 26) line(c, [1600, y, R, y], 'rgba(28,26,23,.1)', 1)
  c.fillStyle = WOOD; c.fillRect(L, G, R - L, 11); line(c, [L, G, R, G]); line(c, [L, G + 11, R, G + 11])
  // room dividers stop above head height so people walk through
  for (const x of [1310, 1600]) box(c, x - 5, T, 10, 66, PAPER)
  poly(c, [L - 44, T + 4, 1106, 70, 1794, 70, R + 44, T + 4], '#a65846')
  for (let i = 1; i < 4; i++) line(c, [1106 - i * 34, 70 + i * 21.5, 1794 + i * 34, 70 + i * 21.5], 'rgba(28,26,23,.28)', 1.5)
  box(c, L - 6, T, 12, 66, WOOD); box(c, R - 6, T, 12, 66, WOOD)

  // kitchen
  box(c, 1050, 196, 46, 44, '#bcd0cf'); line(c, [1073, 196, 1073, 240]); line(c, [1050, 218, 1096, 218])
  box(c, 1118, 188, 116, 7, WOOD); [0, 1, 2, 3].forEach((i) => box(c, 1126 + i * 26, 172, 14, 16, [RED, PAPER, GREEN, '#d29a3c'][i], 2))
  box(c, 1046, G - 48, 204, 48, '#d8c096'); box(c, 1040, G - 54, 216, 8, WOOD_D)
  for (let i = 0; i < 4; i++) { box(c, 1052 + i * 50, G - 40, 42, 34, '#e4d0a6', 2, 1.5); dot(c, 1088 + i * 50, G - 24, 2, INK) }
  const brew = since(s, 'coffee')
  box(c, 1158, G - 98, 36, 44, '#3b3832', 4); box(c, 1164, G - 76, 24, 20, '#191714', 1, 0)
  dot(c, 1187, G - 89, 2.6, brew >= 0 ? '#7fd06b' : RED)
  if (brew < 3.4) box(c, 1170, G - 65, 12, 10, PAPER, 2, 1.5)
  if (brew > 0.7 && brew < 3) line(c, [1176, G - 76, 1176, G - 63], '#7a4a26', 2.5)
  if (brew > 1) puffs(c, 1176, G - 98, s.t, 5, 34, 5)
  // study
  box(c, 1338, 186, 54, 40, PAPER); poly(c, [1342, 222, 1358, 202, 1368, 212, 1376, 204, 1388, 222], GREEN, 0)
  box(c, 1508, 176, 72, G - 176, WOOD_D)
  for (let r = 0; r < 4; r++) {
    box(c, 1513, 182 + r * 39, 62, 33, '#5b4129', 0, 1)
    for (let i = 0; i < 7; i++) { const h = 20 + noise(r * 9 + i) * 10; c.fillStyle = [RED, BLUE, PAPER, GREEN, '#d29a3c'][Math.floor(noise(r * 7 + i * 3) * 5)]; c.fillRect(1516 + i * 8, 215 + r * 39 - h, 6.5, h) }
  }
  c.fillStyle = '#a65846'; c.beginPath(); c.ellipse(1420, G + 2, 78, 4, 0, 0, 7); c.fill()
  line(c, [1397, G - 66, 1400, G - 30, 1424, G - 30], WOOD_D, 5); line(c, [1402, G - 30, 1400, G], WOOD_D, 4); line(c, [1422, G - 30, 1424, G], WOOD_D, 4)
  box(c, 1432, G - 48, 74, 6, WOOD); line(c, [1438, G - 42, 1438, G], INK, 3); line(c, [1500, G - 42, 1500, G], INK, 3)
  const on = since(s, 'laptop')
  line(c, [1446, G - 50, 1470, G - 50], INK, 3.5)
  poly(c, [1470, G - 51, 1480, G - 77, 1484, G - 77, 1474, G - 51], on >= 0 ? '#dff0c4' : '#3b3832', 1.8)
  if (on >= 0) {
    c.fillStyle = 'rgba(223,240,196,.28)'; c.beginPath(); c.moveTo(1475, G - 76); c.lineTo(1424, G - 82); c.lineTo(1436, G - 50); c.lineTo(1469, G - 52); c.fill()
    // what's on the screen, floating above it
    box(c, 1424, 238, 74, 42, '#171512', 4)
    for (let i = 0; i < 4; i++) { const w = 14 + noise(i + Math.floor(on * 1.6)) * 40; c.fillStyle = ['#9fcf88', '#ec9f5b', '#b9ad95', '#8fb3d9'][i]; c.fillRect(1430 + (i % 2) * 6, 245 + i * 8, Math.min(w, 58), 3) }
  }
  // bathroom
  box(c, 1628, 190, 44, 54, '#dbe8ea', 20); line(c, [1638, 226, 1656, 202], 'rgba(255,255,255,.9)', 3)
  box(c, 1624, G - 54, 52, 12, PAPER, 5); box(c, 1644, G - 42, 12, 42, PAPER); line(c, [1650, G - 54, 1650, G - 66, 1660, G - 66], INK, 3)
  box(c, 1710, 184, 106, G - 184, '#a9bfc0'); box(c, 1706, G - 9, 114, 9, PAPER, 2)
  line(c, [1806, G - 30, 1806, 204, 1768, 204], INK, 3); poly(c, [1758, 212, 1778, 212, 1773, 203, 1763, 203], '#3b3832', 1.5)
  line(c, [1846, 236, 1880, 236], INK, 3); box(c, 1851, 236, 24, 42, RED, 2)
}

/** Drawn over the person: water, steam and the half-height curtain. */
function showerFront(c: C, s: Scene) {
  const on = since(s, 'shower')
  if (on >= 0) {
    for (let i = 0; i < 16; i++) {
      const p = (s.t * 1.7 + noise(i)) % 1, x = 1754 + noise(i + 40) * 28
      line(c, [x, 214 + p * 66, x, 222 + p * 66], 'rgba(238,250,255,.9)', 1.8)
    }
    puffs(c, 1762, 260, s.t, 8, 74, 12)
  }
  const w = on < 0 ? 20 : mix(20, 108, ease(on * 2.2))
  line(c, [1704, G - 61, 1822, G - 61], INK, 3)
  box(c, 1709, G - 60, w, 54, '#e7d3a6', 2)
  for (let x = 1709 + w / 7; x < 1708 + w; x += w / 7) line(c, [x, G - 58, x, G - 8], 'rgba(28,26,23,.22)', 1.5)
}

function garden(c: C, s: Scene) {
  box(c, 2018, G - 9, 220, 13, '#6d4c30', 3)
  for (let i = 0; i < 6; i++) {
    const x = 2038 + i * 36, h = 16 + s.growth * (26 + noise(i) * 26), sway = Math.sin(s.ambient * 1.6 + i) * 2
    line(c, [x, G - 8, x + sway, G - 8 - h], GREEN_D, 3)
    for (const [p, dir] of [[0.4, 1], [0.65, -1]]) {
      c.beginPath(); c.ellipse(x + dir * 7, G - 8 - h * p, 7, 3.6, -dir * 0.5, 0, 7); c.fillStyle = GREEN; c.fill()
    }
    if (s.growth > 0.4) {
      const r = 4 + s.growth * 4, col = [RED, '#e0a63d', PAPER][i % 3]
      for (let k = 0; k < 5; k++) dot(c, x + sway + Math.cos(k * 1.257) * r, G - 8 - h + Math.sin(k * 1.257) * r, r * 0.62, col, 1)
      dot(c, x + sway, G - 8 - h, r * 0.55, '#7a4a26')
    }
  }
}

function cat(c: C, s: Scene) {
  const e = since(s, 'cat'), happy = e >= 0.4, x = 2400
  const tail = Math.sin(s.ambient * (happy ? 5 : 1.6)) * 7
  c.beginPath(); c.moveTo(x + 17, G - 6); c.quadraticCurveTo(x + 38, G - 8, x + 33 + tail, G - 34); c.strokeStyle = INK; c.lineWidth = 8; c.stroke(); c.strokeStyle = '#d08a45'; c.lineWidth = 4.5; c.stroke()
  c.beginPath(); c.ellipse(x + 5, G - 14, 19, 14, 0, 0, 7); c.fillStyle = '#d08a45'; c.fill(); c.strokeStyle = INK; c.lineWidth = 2; c.stroke()
  const hy = G - 31 + (happy ? Math.sin(s.t * 5) * 1.5 : 0)
  poly(c, [x - 19, hy - 5, x - 17, hy - 18, x - 7, hy - 10], '#d08a45'); poly(c, [x + 5, hy - 5, x + 3, hy - 18, x - 7, hy - 10], '#d08a45')
  dot(c, x - 7, hy, 12, '#d08a45', 2)
  if (happy) { for (const ex of [-12, -3]) { c.beginPath(); c.arc(x + ex, hy, 2.6, Math.PI, 0); c.strokeStyle = INK; c.lineWidth = 1.6; c.stroke() } }
  else { dot(c, x - 12, hy - 1, 1.6, INK); dot(c, x - 3, hy - 1, 1.6, INK) }
  poly(c, [x - 9, hy + 3, x - 5, hy + 3, x - 7, hy + 5], RED, 0)
  line(c, [x - 13, G - 1, x - 3, G - 1], INK, 3)
  if (happy) for (let i = 0; i < 3; i++) {
    const p = (s.t * 0.7 + i / 3) % 1, hx = x - 8 + Math.sin(p * 5 + i) * 10, y = hy - 20 - p * 40
    c.globalAlpha = 1 - p; c.fillStyle = RED; c.beginPath(); c.moveTo(hx, y + 5); c.bezierCurveTo(hx - 10, y - 3, hx - 4, y - 9, hx, y - 3); c.bezierCurveTo(hx + 4, y - 9, hx + 10, y - 3, hx, y + 5); c.fill(); c.globalAlpha = 1
  }
}

function bench(c: C) {
  for (const x of [2532, 2588]) line(c, [x, G, x, G - 58], INK, 4)
  for (const y of [G - 58, G - 46]) box(c, 2524, y, 72, 7, WOOD, 2, 1.6)
  box(c, 2520, G - 32, 80, 7, WOOD, 2, 1.6)
}

function person(c: C, a: Actor, s: Scene) {
  const e = s.t - a.at
  const act = a.act
  const seated = act === 'laptop' || act === 'bench'
  const low = act === 'cat' ? 12 * ease(e * 3) : 0
  const step = a.v && !a.y ? Math.sin(s.t * 13) : 0
  const bob = a.v && !a.y ? Math.abs(Math.cos(s.t * 13)) * 2 : 0
  if (!act) { c.fillStyle = 'rgba(28,26,23,.18)'; c.beginPath(); c.ellipse(a.x, G + 3, 13, 3, 0, 0, 7); c.fill() }
  c.save()
  c.translate(a.x, G - a.y); c.scale(a.d, 1)
  c.lineCap = 'round'; c.lineJoin = 'round'
  const lift = (seated ? -4 : low) - bob
  const limb = (pts: number[], col: string, w: number) => { line(c, pts, INK, w + 3); line(c, pts, col, w) }
  // legs
  if (seated) limb([0, -31, 15, -30, 16, -3], '#3f4a5c', 6)
  else if (low) { limb([-2, -26 + low, -9, -8, -5, -2], '#3f4a5c', 6); limb([2, -26 + low, 11, -11, 6, -2], '#3f4a5c', 6) }
  else if (a.y) { limb([-2, -28, -8, -12, -13, -7], '#3f4a5c', 6); limb([2, -28, 8, -14, 6, -4], '#3f4a5c', 6) }
  else { limb([-2, -28, -4 - step * 10, -2], '#3f4a5c', 6); limb([2, -28, 4 + step * 10, -2], '#3f4a5c', 6) }
  c.translate(0, lift)
  // arms: [elbow, hand] per activity
  let front = [6 - step * 8, -36, 7 - step * 11, -27], back = [-6 + step * 8, -36, -7 + step * 11, -27]
  const drinking = s.t < a.mug && !act
  if (act === 'laptop') { const k = Math.sin(s.t * 22) * 1.5; front = [12, -38, 36, -46 + k]; back = [12, -38, 31, -46 - k] }
  else if (act === 'ball') { const up = ease(e / 0.45); front = [9, mix(-40, -62, up), 14, mix(-42, -80, up)]; back = front }
  else if (act === 'birds') { const p = Math.sin(Math.min(1, e / 0.7) * Math.PI); front = [12, -44 - p * 8, 22, -40 - p * 22] }
  else if (act === 'coffee') front = [12, -44, e > 3.3 ? 24 : 32, e > 3.3 ? -46 : -54]
  else if (act === 'garden') front = [12, -44, 23, -44]
  else if (act === 'cat') front = [12, -38, 23 + Math.sin(s.t * 6) * 4, -37]
  else if (act === 'slip') front = [12, -48, 24, -58]
  else if (act === 'bench') front = [8, -38, 14, -32]
  if (drinking) { const sip = a.v ? 0 : ease(Math.sin(s.t * 0.9) * 4 - 2.6); front = [12, -42, mix(16, 10, sip), mix(-42, -57, sip)] }
  limb([-1, -49, ...back], a.shirt, 4.5)
  box(c, -9.5, -55, 19, 30, a.shirt, 7)
  // head
  dot(c, 0, -66, 11.5, a.skin, 2)
  c.beginPath(); c.arc(0, -67, 11.5, Math.PI * 0.93, Math.PI * 1.9); c.quadraticCurveTo(2, -69, -4, -70); c.closePath(); c.fillStyle = a.hair; c.fill(); c.lineWidth = 1.6; c.strokeStyle = INK; c.stroke()
  if (act === 'shower') { for (let i = 0; i < 5; i++) dot(c, -8 + i * 4, -77 + Math.abs(i - 2) * 1.6, 4.4, '#fffdf6', 1); line(c, [2, -65, 5, -65], INK, 1.5); line(c, [7, -65, 9, -65], INK, 1.5) }
  else if (Math.sin(s.ambient * 1.1 + a.x) > 0.985) line(c, [3, -66, 7, -66], INK, 1.5)
  else { dot(c, 4, -66, 1.5, INK); dot(c, 9, -66, 1.3, INK) }
  if (act !== 'shower') { limb([2, -49, front[0], front[1], front[2], front[3]], a.shirt, 4.5); dot(c, front[2], front[3], 3.4, a.skin, 1.4) }
  if (drinking || (act === 'coffee' && e > 3.4)) {
    box(c, front[2], front[3] - 7, 10, 10, PAPER, 2, 1.5); puffs(c, front[2] + 5, front[3] - 9, s.t, 3, 13, 2)
  }
  if (act === 'garden') {
    const tilt = ease((e - 0.3) * 2) * (1 - ease((e - 3.9) * 2)) * 0.5
    c.save(); c.translate(front[2], front[3]); c.rotate(tilt)
    box(c, 2, -4, 20, 17, BLUE, 3); line(c, [22, 8, 36, -4], INK, 4.5); line(c, [22, 8, 36, -4], BLUE, 2); c.beginPath(); c.arc(8, -4, 7, Math.PI, 0); c.strokeStyle = INK; c.lineWidth = 2.5; c.stroke()
    c.restore()
    if (tilt > 0.3) for (let i = 0; i < 14; i++) { const p = (s.t * 1.8 + noise(i)) % 1; dot(c, front[2] + 38 + p * (18 + noise(i + 7) * 100), front[3] + 14 + p * p * 28 - Math.sin(p * 3) * 12, 1.9, '#6f9cc4') }
  }
  c.restore()
  if (a.me) { const y = G - a.y - 92 + lift + Math.sin(s.ambient * 3) * 1.5; if (!a.say) poly(c, [a.x - 5, y, a.x + 5, y, a.x, y + 6], RED, 1.5) }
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
  if (!a.say) return
  const e = t - a.sayAt
  c.font = `500 14px ${FONT}`
  const lines = wrap(c, a.say, 190)
  const w = Math.max(...lines.map((l) => c.measureText(l).width)) + 22, h = lines.length * 18 + 13
  const x = a.x - w / 2, y = Math.max(6, G - a.y - 94 - h)
  c.save(); c.globalAlpha = Math.min(1, e * 8, (SAY_SECS - e) * 4)
  box(c, x, y, w, h, PAPER, 9)
  poly(c, [a.x - 6, y + h - 1, a.x + 6, y + h - 1, a.x, y + h + 8], PAPER, 0)
  line(c, [a.x - 6, y + h, a.x, y + h + 8, a.x + 6, y + h], INK, 2)
  c.fillStyle = INK; c.textAlign = 'center'
  lines.forEach((l, i) => c.fillText(l, a.x, y + 20 + i * 18))
  c.restore()
}

/** w is the visible width in world units. The camera sits on `cam`, so that actor stays mid-screen. */
export function drawScene(c: C, s: Scene, cam: number, w: number) {
  const left = cam - w / 2, right = cam + w / 2
  backdrop(c, left, w, s.ambient)
  c.save(); c.translate(-left, 0)
  ground(c, left, right)
  // woods carry on past both ends, so the camera can stay centred at the edges
  for (let i = Math.floor(left / 120) - 1; i <= right / 120 + 1; i++) {
    const x = i * 120 + noise(i + 60) * 60
    if (x < 130 || x > 2690) tree(c, x, 150 + noise(i) * 60, i)
  }
  tree(c, 680, 150, 0); tree(c, 2300, 175, 1)
  court(c, s); birds(c, s); slipBox(c, s); house(c, s); garden(c, s); bench(c); cat(c, s)
  const people = [...s.actors].sort((a, b) => Number(a.me) - Number(b.me))
  people.filter((a) => a.act === 'shower').forEach((a) => person(c, a, s))
  showerFront(c, s)
  people.filter((a) => a.act !== 'shower').forEach((a) => person(c, a, s))
  balls(c, s)
  people.forEach((a) => bubble(c, a, s.t))
  c.restore()
}
