import { useEffect, useRef, useState, type FormEvent } from 'react'
import { backend, profile } from '../data'
import { isLive } from '../world/net'

async function drop(name: string, message: string) {
  const res = await fetch(`${backend.url}/rest/v1/slips`, {
    method: 'POST',
    headers: { apikey: backend.key, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
    body: JSON.stringify({ name, message }),
  })
  if (!res.ok) {
    const e = await res.json().catch(() => null)
    throw new Error(e?.code === 'P0001' ? e.message : "The slip didn't go through. Try again, or email me instead.")
  }
}

/** A paper slip you write on, which then drops into the box. Only I can read what's inside. */
export function SlipBox({ open, onClose }: { open: boolean; onClose(): void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [name, setName] = useState('')
  const [message, setMessage] = useState('')
  const [trap, setTrap] = useState('')
  const [state, setState] = useState<'writing' | 'sending' | 'sent'>('writing')
  const [error, setError] = useState('')

  useEffect(() => {
    const d = dialog.current!
    if (open && !d.open) d.showModal()
    if (!open && d.open) d.close()
  }, [open])

  const closed = () => {
    if (state === 'sent') { setState('writing'); setMessage('') }
    setError('')
    onClose()
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const from = name.trim(), body = message.trim()
    if (!from || !body) return setError(from ? 'The slip is blank. Write something first.' : 'Add your name so I know who wrote.')
    setError('')
    if (!isLive) {
      window.location.href = `mailto:${profile.email}?subject=${encodeURIComponent(`A slip from ${from}`)}&body=${encodeURIComponent(body)}`
      return
    }
    setState('sending')
    try {
      if (!trap) await drop(from, body) // only bots fill the hidden field
      setState('sent')
    } catch (err) {
      setState('writing')
      setError(err instanceof TypeError ? "Couldn't reach the slip box. Check your connection and try again." : (err as Error).message)
    }
  }

  return (
    <dialog ref={dialog} className={`slipbox ${state}`} onClose={closed} onClick={(e) => { if (e.target === dialog.current) dialog.current?.close() }} aria-label="Slip box">
      <div className="slipbox-in">
        <div className="slip-window">
          <form className="slip" onSubmit={submit} noValidate inert={state === 'sent'}>
            <label>From <input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} autoComplete="name" placeholder="your name" /></label>
            <textarea value={message} onChange={(e) => setMessage(e.target.value)} maxLength={1000} rows={5} aria-label="Message" placeholder="Write me anything. Leave an email if you'd like a reply." />
            <input className="slip-trap" tabIndex={-1} autoComplete="off" aria-hidden="true" value={trap} onChange={(e) => setTrap(e.target.value)} />
            <button className="btn" disabled={state === 'sending'}>{!isLive ? 'Open in my email app' : state === 'sending' ? 'Dropping…' : 'Drop it in'}</button>
          </form>
        </div>
        <div className="slip-front">
          <span className="slip-slot" />
          <p role="status">{error || (state === 'sent' ? `Got it, ${name.trim()}. Thank you.` : 'Only Fardin opens this box.')}</p>
          {state === 'sent' && <button className="btn btn-ghost" onClick={() => { setState('writing'); setMessage('') }}>Write another</button>}
        </div>
        <button className="slipbox-x" onClick={() => dialog.current?.close()} aria-label="Close">✕</button>
      </div>
    </dialog>
  )
}
