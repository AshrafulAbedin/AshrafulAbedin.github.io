import { useEffect, useRef, useState } from 'react'
import { townSquare } from '../data'

type Mounted = { destroy(): void }
type Mount = (root: HTMLElement, options: Record<string, unknown>) => Mounted

function addStylesheet(href: string) {
  if (!href || document.querySelector(`link[href="${href}"]`)) return
  const link = document.createElement('link')
  link.rel = 'stylesheet'
  link.href = href
  document.head.appendChild(link)
}

/** The TownSquare scene. Loads its script only when someone scrolls near it. */
export function TownSquare() {
  const { serverOrigin, siteKey, siteCss } = townSquare
  const root = useRef<HTMLDivElement>(null)
  const [near, setNear] = useState(false)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    const el = root.current
    if (!el || !siteKey) return
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setNear(true); io.disconnect() } }, { rootMargin: '600px' })
    io.observe(el)
    return () => io.disconnect()
  }, [siteKey])

  useEffect(() => {
    if (!near || !root.current) return
    let instance: Mounted | null = null
    let cancelled = false
    addStylesheet(`${serverOrigin}/widget.css`)
    addStylesheet(siteCss)
    import(/* @vite-ignore */ `${serverOrigin}/townsquare.mjs`)
      .then((m: { mountTownSquare: Mount }) => {
        if (cancelled || !root.current) return
        instance = m.mountTownSquare(root.current, { serverOrigin, siteKey, theme: 'light' })
      })
      .catch(() => setFailed(true))
    return () => { cancelled = true; instance?.destroy() }
  }, [near, serverOrigin, siteKey, siteCss])

  if (!siteKey) {
    if (!import.meta.env.DEV) return null
    return (
      <section className="section town">
        <p className="mono cmd"><span className="green">❯</span> ./town-square</p>
        <div className="card town-setup mono">
          <b>TownSquare isn't connected yet</b> <span className="dim">(only you can see this, in dev)</span>
          <p>Register at townsquare.cauenapier.com, then paste the <code>siteKey</code> from the snippet into <code>townSquare</code> in <code>src/data.ts</code>.</p>
        </div>
      </section>
    )
  }

  return (
    <section id="square" className="section town">
      <div className="sec-head reveal">
        <p className="mono cmd"><span className="green">❯</span> ./town-square --say hi</p>
        <h2><span className="mark">Who's here?</span></h2>
        <p className="sub">Everyone on this page right now. Walk with the arrow keys or tap the ground, press <kbd>T</kbd> to chat, <kbd>J</kbd> to jump.</p>
      </div>
      <div className="town-frame">
        <div id="townsquare-root" ref={root} />
        {failed && <p className="dim mono town-fail">The square couldn't load right now. Try again later.</p>}
      </div>
    </section>
  )
}
