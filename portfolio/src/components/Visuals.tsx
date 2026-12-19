import { useEffect, useMemo, useState } from 'react'

/** QuickPlot: an actual plotted curve, y = sin(x)·e^(−x/4), with its derivative and roots. */
export function PlotVisual() {
  const W = 420, H = 200, X0 = 0, X1 = 4 * Math.PI
  const sx = (x: number) => 20 + ((x - X0) / (X1 - X0)) * (W - 40)
  const sy = (y: number) => H / 2 - y * (H / 2 - 18)
  const { f, df } = useMemo(() => {
    const pts = (fn: (x: number) => number) =>
      Array.from({ length: 240 }, (_, i) => { const x = X0 + (i / 239) * (X1 - X0); return `${i ? 'L' : 'M'}${sx(x).toFixed(1)},${sy(fn(x)).toFixed(1)}` }).join('')
    return {
      f: pts((x) => Math.sin(x) * Math.exp(-x / 4)),
      df: pts((x) => Math.exp(-x / 4) * (Math.cos(x) - Math.sin(x) / 4)),
    }
  }, [])
  const roots = [Math.PI, 2 * Math.PI, 3 * Math.PI]
  return (
    <svg className="plot" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Plot of sin(x) times e to the minus x over 4">
      {Array.from({ length: 11 }, (_, i) => <line key={`v${i}`} x1={20 + i * 38} x2={20 + i * 38} y1={8} y2={H - 8} className="g" />)}
      {Array.from({ length: 5 }, (_, i) => <line key={`h${i}`} y1={20 + i * 40} y2={20 + i * 40} x1={20} x2={W - 20} className="g" />)}
      <line x1={20} x2={W - 20} y1={H / 2} y2={H / 2} className="axis" />
      <path d={df} className="df" />
      <path d={f} className="f" pathLength={1} />
      {roots.map((r) => <circle key={r} cx={sx(r)} cy={sy(0)} r={3.5} className="root" />)}
    </svg>
  )
}

const SENTENCE = 'the quick brown fox jumps over the lazy dog'
const TYPO_AT = 17

/** TypeDrift: a looping typing session with live WPM / accuracy. */
export function TypingVisual() {
  const [i, setI] = useState(SENTENCE.length)
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    setI(0)
    let n = 0
    const t = window.setInterval(() => { n = n >= SENTENCE.length + 14 ? 0 : n + 1; setI(Math.min(n, SENTENCE.length)) }, 95)
    return () => clearInterval(t)
  }, [])
  const done = Math.min(i, SENTENCE.length)
  const wpm = done ? Math.round(68 + (done / SENTENCE.length) * 21) : 0
  const acc = done > TYPO_AT ? 97 : 100
  return (
    <div className="typing">
      <div className="typing-stats"><span>WPM <b>{wpm}</b></span><span>ACC <b>{acc}%</b></span><span>{String(Math.floor(done / 3)).padStart(2, '0')}s</span></div>
      <div className="typing-text">
        {SENTENCE.split('').map((c, k) => (
          <span key={k} className={k < done ? (k === TYPO_AT ? 'bad' : 'ok') : k === done ? 'cur' : ''}>{c}</span>
        ))}
      </div>
      <div className="typing-bar"><i style={{ width: `${(done / SENTENCE.length) * 100}%` }} /></div>
    </div>
  )
}

export const visuals: Record<string, () => React.JSX.Element> = { quickplot: PlotVisual, typedrift: TypingVisual }
