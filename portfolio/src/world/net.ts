// How visitors in the house see each other. Everything here is fire-and-forget:
// messages go to whoever is connected right now and are never stored, so someone
// who arrives later can't read earlier chat.
import { backend } from '../data'

export const SAY_MAX = 60
export const NAME_MAX = 18
export const FLOWERS_MAX = 12
export const ACTS = [
  'birds', 'slip', 'coffee', 'laptop', 'shower', 'garden', 'bench',
  'up', 'down', 'sleep', 'read', 'pingL', 'pingR', 'fish', 'grill', 'milk', 'eat', 'drink', 'fridge',
] as const
export type Act = (typeof ACTS)[number]
/** Things you can carry in one hand. */
export const ITEMS = ['fish', 'cooked', 'milk'] as const
export type Item = (typeof ITEMS)[number]
/** 0 = ground floor and outside, 1 = upstairs. */
export type Floor = 0 | 1

export type State = { k: 's'; id: string; name: string; x: number; f: Floor; v: -1 | 0 | 1; d: -1 | 1; act: Act | null; item: Item | null }
/** The ball, the cat and the horse are shared. Whoever touches one last sends its state with a higher `n`. */
export type BallState = { x: number; f: Floor; y: number; vx: number; vy: number; by: string | null; n: number; src: string }
export type CatState = { x: number; f: Floor; by: string | null; to: string | null; n: number; src: string }
export type HorseState = { x: number; by: string | null; n: number; src: string }
export type Drop = { key: string; kind: Item; x: number; f: Floor }
/** Table tennis: who the ball is flying to. solo: the other side is the practice partner, not a visitor. */
export type Rally = { to: 'L' | 'R' | null; solo: boolean; count: number }
export type Msg =
  | State
  | { k: 'hi' | 'bye' | 'jump' | 'pet' | 'feed' | 'moo'; id: string }
  | { k: 'say'; id: string; text: string }
  | { k: 'garden'; id: string; flowers: number }
  | ({ k: 'ball'; id: string } & BallState)
  | ({ k: 'cat'; id: string } & CatState)
  | ({ k: 'horse'; id: string } & HorseState)
  | ({ k: 'drop'; id: string } & Drop)
  | { k: 'take'; id: string; key: string }
  | ({ k: 'pong'; id: string } & Rally)

export const clip = (s: string, max = SAY_MAX) => [...s.replace(/\s+/g, ' ').trim()].slice(0, max).join('')

const num = (v: unknown, lo: number, hi: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : null)
const ident = (v: unknown) => (typeof v === 'string' && v && v.length <= 40 ? v : null)

/** Anyone can send anything on a public channel, so rebuild each message from checked fields. */
export function clean(raw: unknown): Msg | null {
  if (!raw || typeof raw !== 'object') return null
  const m = raw as Record<string, unknown>
  const id = ident(m.id)
  if (!id) return null
  if (m.k === 'hi' || m.k === 'bye' || m.k === 'jump' || m.k === 'pet' || m.k === 'feed' || m.k === 'moo') return { k: m.k, id }
  if (m.k === 'say') {
    const text = typeof m.text === 'string' ? clip(m.text.slice(0, 400)) : ''
    return text ? { k: 'say', id, text } : null
  }
  if (m.k === 'garden') {
    const flowers = num(m.flowers, 0, FLOWERS_MAX)
    return flowers === null ? null : { k: 'garden', id, flowers: Math.floor(flowers) }
  }
  if (m.k === 'take') { const key = ident(m.key); return key ? { k: 'take', id, key } : null }
  if (m.k === 'pong') return { k: 'pong', id, to: m.to === 'L' || m.to === 'R' ? m.to : null, solo: m.solo === true, count: Math.floor(num(m.count, 0, 999) ?? 0) }
  const f: Floor = m.f === 1 ? 1 : 0
  const x = num(m.x, -1e4, 1e4)
  if (x === null) return null
  if (m.k === 's') {
    return {
      k: 's', id, x, f,
      item: ITEMS.includes(m.item as Item) ? (m.item as Item) : null,
      name: typeof m.name === 'string' ? clip(m.name.slice(0, 200), NAME_MAX) : '',
      v: m.v === 1 ? 1 : m.v === -1 ? -1 : 0,
      d: m.d === -1 ? -1 : 1,
      act: ACTS.includes(m.act as Act) ? (m.act as Act) : null,
    }
  }
  if (m.k === 'drop') { const key = ident(m.key); return key && ITEMS.includes(m.kind as Item) ? { k: 'drop', id, key, kind: m.kind as Item, x, f } : null }
  const n = num(m.n, 0, 1e9), src = ident(m.src)
  if (n === null || !src) return null
  if (m.k === 'ball') {
    const y = num(m.y, 0, 400), vx = num(m.vx, -700, 700), vy = num(m.vy, -700, 700)
    return y === null || vx === null || vy === null ? null : { k: 'ball', id, x, f, y, vx, vy, by: ident(m.by), n: Math.floor(n), src }
  }
  if (m.k === 'cat') return { k: 'cat', id, x, f, by: ident(m.by), to: ident(m.to), n: Math.floor(n), src }
  if (m.k === 'horse') return { k: 'horse', id, x, by: ident(m.by), n: Math.floor(n), src }
  return null
}

export type Net = { send(m: Msg): void; close(): void }
type Handlers = { onMsg(m: Msg): void; onReady(): void; onLost(): void }

export const isLive = Boolean(backend.url && backend.key)

/** Supabase Realtime when configured; otherwise other tabs of this browser (handy for testing). */
export function connect({ onMsg, onReady, onLost }: Handlers): Net {
  const receive = (raw: unknown) => { const m = clean(raw); if (m) onMsg(m) }

  if (!isLive) {
    const bc = new BroadcastChannel('fardin-chill')
    bc.onmessage = (e) => receive(e.data)
    const t = window.setTimeout(onReady)
    return { send: (m) => bc.postMessage(m), close: () => { clearTimeout(t); bc.close() } }
  }

  let closed = false
  let joined = false
  let send: Net['send'] = () => {}
  let close = () => {}
  import('@supabase/realtime-js').then(({ RealtimeClient }) => {
    if (closed) return
    const client = new RealtimeClient(`${backend.url.replace(/^http/, 'ws')}/realtime/v1`, { params: { apikey: backend.key } })
    const channel = client.channel('chill-3', { config: { broadcast: { self: false } } })
    channel
      .on('broadcast', { event: 'm' }, ({ payload }) => receive(payload))
      .subscribe((status) => {
        if (closed) return
        joined = status === 'SUBSCRIBED'
        if (joined) onReady()
        else onLost()
      })
    send = (m) => { if (joined) void channel.send({ type: 'broadcast', event: 'm', payload: m }) }
    close = () => { void channel.unsubscribe(); void client.disconnect() }
  }).catch(() => { if (!closed) onLost() })
  return { send: (m) => send(m), close: () => { closed = true; close() } }
}
