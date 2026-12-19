import { useEffect, useState } from 'react'

const reduceMotion = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** Types, pauses, deletes, moves on to the next phrase. */
export function useTypewriter(phrases: string[], speed = 70) {
  const [text, setText] = useState(reduceMotion() ? phrases[0] : '')
  useEffect(() => {
    if (reduceMotion()) return
    let i = 0, j = 0, deleting = false, t: number
    const tick = () => {
      const p = phrases[i]
      j += deleting ? -1 : 1
      setText(p.slice(0, j))
      let delay = deleting ? speed / 2 : speed
      if (!deleting && j === p.length) { deleting = true; delay = 1800 }
      else if (deleting && j === 0) { deleting = false; i = (i + 1) % phrases.length; delay = 350 }
      t = window.setTimeout(tick, delay)
    }
    t = window.setTimeout(tick, 600)
    return () => clearTimeout(t)
  }, [phrases, speed])
  return text
}

export type Repo = {
  name: string
  description: string | null
  html_url: string
  homepage: string | null
  language: string | null
  stargazers_count: number
  forks_count: number
  pushed_at: string
  fork: boolean
  topics?: string[]
}
export type GhUser = { public_repos: number; followers: number; following: number; created_at: string }
export type GhState =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ok'; user: GhUser; repos: Repo[] }

/** Live data from the public GitHub API, cached for the browser session. */
export function useGitHub(user: string): GhState {
  const [state, setState] = useState<GhState>({ status: 'loading' })
  useEffect(() => {
    const key = `gh:${user}`
    try {
      const cached = sessionStorage.getItem(key)
      if (cached) { setState({ status: 'ok', ...JSON.parse(cached) }); return }
    } catch { /* storage unavailable */ }

    const ctrl = new AbortController()
    const get = (path: string) =>
      fetch(`https://api.github.com${path}`, { signal: ctrl.signal }).then((r) => {
        if (!r.ok) throw new Error(String(r.status))
        return r.json()
      })
    Promise.all([get(`/users/${user}`), get(`/users/${user}/repos?per_page=100&sort=pushed`)])
      .then(([u, repos]: [GhUser, Repo[]]) => {
        const data = { user: u, repos }
        try { sessionStorage.setItem(key, JSON.stringify(data)) } catch { /* ignore */ }
        setState({ status: 'ok', ...data })
      })
      .catch((e) => { if (e.name !== 'AbortError') setState({ status: 'error' }) })
    return () => ctrl.abort()
  }, [user])
  return state
}

export function timeAgo(iso: string) {
  const s = (Date.now() - new Date(iso).getTime()) / 1000
  const units: [number, string][] = [[31536000, 'y'], [2592000, 'mo'], [604800, 'w'], [86400, 'd'], [3600, 'h'], [60, 'm']]
  for (const [sec, u] of units) if (s >= sec) return `${Math.floor(s / sec)}${u} ago`
  return 'just now'
}

/** Fade sections in as they scroll into view. */
export function useReveal() {
  useEffect(() => {
    const els = document.querySelectorAll<HTMLElement>('.reveal')
    if (reduceMotion() || !('IntersectionObserver' in window)) { els.forEach((e) => e.classList.add('in')); return }
    const io = new IntersectionObserver(
      (entries) => entries.forEach((en) => { if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target) } }),
      { threshold: 0.12 },
    )
    els.forEach((e) => io.observe(e))
    return () => io.disconnect()
  }, [])
}

export const langColor: Record<string, string> = {
  'C++': '#f34b7d', C: '#8b8b8b', Python: '#3572A5', Java: '#b07219', TypeScript: '#3178c6', JavaScript: '#f1e05a',
  'C#': '#178600', Dart: '#00B4AB', HTML: '#e34c26', CSS: '#663399', 'Jupyter Notebook': '#DA5B0B', Kotlin: '#A97BFF', Shell: '#89e051',
}
