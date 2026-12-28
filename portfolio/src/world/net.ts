// How visitors in the house see each other. Everything here is fire-and-forget:
// messages go to whoever is connected right now and are never stored, so someone
// who arrives later can't read earlier chat.
import { backend } from '../data'

export const SAY_MAX = 60
export const ACTS = ['ball', 'birds', 'slip', 'coffee', 'laptop', 'shower', 'garden', 'cat', 'bench'] as const
export type Act = (typeof ACTS)[number]

export type State = { k: 's'; id: string; x: number; v: -1 | 0 | 1; d: -1 | 1; act: Act | null; ok: boolean }
export type Msg =
  | State
  | { k: 'hi' | 'bye' | 'jump'; id: string }
  | { k: 'say'; id: string; text: string }

export const clip = (s: string) => [...s.replace(/\s+/g, ' ').trim()].slice(0, SAY_MAX).join('')

/** Anyone can send anything on a public channel, so rebuild each message from checked fields. */
export function clean(raw: unknown): Msg | null {
  if (!raw || typeof raw !== 'object') return null
  const m = raw as Record<string, unknown>
  if (typeof m.id !== 'string' || !m.id || m.id.length > 40) return null
  const id = m.id
  if (m.k === 'hi' || m.k === 'bye' || m.k === 'jump') return { k: m.k, id }
  if (m.k === 'say') {
    const text = typeof m.text === 'string' ? clip(m.text.slice(0, 400)) : ''
    return text ? { k: 'say', id, text } : null
  }
  if (m.k === 's' && typeof m.x === 'number' && Number.isFinite(m.x)) {
    return {
      k: 's', id, x: m.x,
      v: m.v === 1 ? 1 : m.v === -1 ? -1 : 0,
      d: m.d === -1 ? -1 : 1,
      act: ACTS.includes(m.act as Act) ? (m.act as Act) : null,
      ok: m.ok === true,
    }
  }
  return null
}

export type Net = { send(m: Msg): void; close(): void }
type Handlers = { onMsg(m: Msg): void; onReady(): void; onLost(): void }

export const isLive = Boolean(backend.url && backend.key)

/** Supabase Realtime when configured; otherwise other tabs of this browser (handy for testing). */
export function connect({ onMsg, onReady, onLost }: Handlers): Net {
  const receive = (raw: unknown) => { const m = clean(raw); if (m) onMsg(m) }

  if (!isLive) {
    const bc = new BroadcastChannel('fardin-house')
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
    const channel = client.channel('house', { config: { broadcast: { self: false } } })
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
