import { useEffect, useState } from 'react'
import { journey, profile, projects, skills, socials, spokenLanguages, } from '../data'
import { langColor, timeAgo, useGitHub, useTypewriter, type Repo } from '../hooks'
import { Icon } from './Icon'
import { Terminal } from './Terminal'
import { Deck } from './Deck'

const ROLES = profile.roles

// scroll to a section on the home page without depending on the hash changing
const jump = (id: string) => (e: { preventDefault(): void }) => {
  e.preventDefault()
  document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' })
  history.replaceState(null, '', `#${id}`)
}

export function Nav() {
  const [scrolled, setScrolled] = useState(false)
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 12)
    on(); window.addEventListener('scroll', on, { passive: true })
    return () => window.removeEventListener('scroll', on)
  }, [])
  return (
    <header className={`nav ${scrolled ? 'scrolled' : ''}`}>
      <a href="#top" className="logo">~/fardin<span className="caret">_</span></a>
      <nav>
        <a href="#projects">projects</a>
        <a href="#github">github</a>
        <a href="#stack">stack</a>
        <a href="#contact">contact</a>
        <a href="#/blog" className="nav-keep">blog</a>
        {import.meta.env.DEV && <a href="#/write" className="amber">write</a>}
        <a className="btn btn-sm" href={profile.resume} target="_blank" rel="noreferrer"><Icon name="file" size={15} /> resume</a>
      </nav>
    </header>
  )
}

export function Hero() {
  const role = useTypewriter(ROLES)
  return (
    <section className="hero" id="top">
      <div className="hero-copy">
        <span className="pill"><span className="pulse" /> {profile.openTo} · {profile.location}</span>
        <h1>
          <span className="hello">Hi, I'm</span>
          {profile.name.replace('Md. ', '')}<span className="amber">.</span>
        </h1>
        <p className="role mono"><span className="green">$</span> {role}<span className="caret">▍</span></p>
        <div id="about" className="bio">{profile.bio.map((b) => <p key={b}>{b}</p>)}</div>
        <div className="cta">
          <a className="btn" href="#projects" onClick={jump('projects')}>see my work →</a>
          <a className="btn btn-ghost" href="#contact" onClick={jump('contact')}><Icon name="mail" size={16} /> get in touch</a>
        </div>
        <div className="socials-row">
          {socials.map((s) => (
            <a key={s.label} href={s.href} target="_blank" rel="noreferrer" aria-label={s.label} title={s.label}><Icon name={s.icon} size={18} /></a>
          ))}
        </div>
      </div>
      <Terminal />
    </section>
  )
}

function SectionHead({ cmd, title, sub }: { cmd: string; title: string; sub?: string }) {
  return (
    <div className="sec-head reveal">
      <p className="mono cmd"><span className="green">❯</span> {cmd}</p>
      <h2><span className="mark">{title}</span></h2>
      {sub && <p className="sub">{sub}</p>}
    </div>
  )
}

export function Projects() {
  return (
    <section id="projects" className="section">
      <SectionHead cmd="ls ~/projects | swipe" title="Selected work" sub="Things I've built end-to-end, and what's on the workbench right now. Swipe right on the ones you like." />
      <Deck items={projects} />
    </section>
  )
}

const featuredRepoNames = new Set(projects.map((p) => p.repo?.split('/').pop()?.toLowerCase()).filter(Boolean))

export function GitHubFeed() {
  const gh = useGitHub(profile.githubUser)
  const url = `https://github.com/${profile.githubUser}`

  let repos: Repo[] = []
  let langs: [string, number][] = []
  if (gh.status === 'ok') {
    const own = gh.repos.filter((r) => !r.fork && r.name.toLowerCase() !== profile.githubUser.toLowerCase() && !r.name.toLowerCase().endsWith('.github.io'))
    repos = own.filter((r) => !featuredRepoNames.has(r.name.toLowerCase())).slice(0, 6)
    const count: Record<string, number> = {}
    own.forEach((r) => { if (r.language) count[r.language] = (count[r.language] ?? 0) + 1 })
    langs = Object.entries(count).sort((a, b) => b[1] - a[1]).slice(0, 6)
  }
  const total = langs.reduce((a, [, n]) => a + n, 0)

  return (
    <section id="github" className="section">
      <SectionHead cmd="git log --author=fardin --live" title="Live from GitHub" sub="Pulled from the GitHub API every time you visit — always current." />
      {gh.status === 'loading' && <div className="card gh-empty mono dim">fetching repos<span className="caret">▍</span></div>}
      {gh.status === 'error' && (
        <div className="card gh-empty">
          <p className="mono dim">GitHub's API didn't answer (rate limit or offline).</p>
          <a className="btn btn-ghost" href={url} target="_blank" rel="noreferrer"><Icon name="github" size={16} /> browse repos on GitHub</a>
        </div>
      )}
      {gh.status === 'ok' && (
        <>
          <div className="gh-stats">
            <div className="stat"><b>{gh.user.public_repos}</b><span>public repos</span></div>
            <div className="stat"><b>{gh.user.followers}</b><span>followers</span></div>
            <div className="stat"><b>{new Date().getFullYear() - new Date(gh.user.created_at).getFullYear()}y</b><span>on GitHub</span></div>
            <div className="stat langs">
              <div className="langbar">{langs.map(([l, n]) => <i key={l} style={{ flex: n, background: langColor[l] ?? '#a8946a' }} title={l} />)}</div>
              <div className="langlist">{langs.map(([l, n]) => <span key={l}><i style={{ background: langColor[l] ?? '#a8946a' }} />{l} <em>{Math.round((n / total) * 100)}%</em></span>)}</div>
            </div>
          </div>
          <div className="repo-grid">
            {repos.map((r) => (
              <a key={r.name} className="card repo" href={r.html_url} target="_blank" rel="noreferrer">
                <div className="repo-top"><Icon name="github" size={15} /><b>{r.name}</b><Icon name="external" size={14} /></div>
                <p>{r.description ?? <span className="dim">No description yet.</span>}</p>
                <div className="repo-meta mono">
                  {r.language && <span><i style={{ background: langColor[r.language] ?? '#a8946a' }} />{r.language}</span>}
                  {r.stargazers_count > 0 && <span>★ {r.stargazers_count}</span>}
                  <span className="dim">updated {timeAgo(r.pushed_at)}</span>
                </div>
              </a>
            ))}
          </div>
          <a className="more mono" href={`${url}?tab=repositories`} target="_blank" rel="noreferrer">see all repositories →</a>
        </>
      )}
    </section>
  )
}

export function Stack() {
  return (
    <section id="stack" className="section">
      <SectionHead cmd="ls ~/stack" title="Toolbox" sub="What I reach for — from contest C++ to notebooks to production backends." />
      <div className="card stack-ls reveal">
        <div className="ls-head mono dim"><span>drwxr-xr-x</span><span>fardin</span><span>{skills.reduce((a, g) => a + g.items.length, 0)} items</span></div>
        {skills.map((g) => (
          <div key={g.group} className="ls-row">
            <span className="mono green ls-name">{g.group.replace(/ & /g, '-').replace(/\s/g, '-')}/</span>
            <div className="tags">{g.items.map((i) => <span key={i}>{i}</span>)}</div>
          </div>
        ))}
      </div>
      <div className="journey reveal">
        {journey.map((j) => (
          <div key={j.title} className="j-item">
            <span className="mono j-when">{j.when}</span>
            <div><b>{j.title}</b><p>{j.place}</p>{j.note && <p className="dim">{j.note}</p>}</div>
          </div>
        ))}
        <div className="j-item">
          <span className="mono j-when">languages</span>
          <div><p>{spokenLanguages}</p></div>
        </div>
      </div>
    </section>
  )
}

export function Contact() {
  const [copied, setCopied] = useState(false)
  const copy = async () => {
    try { await navigator.clipboard.writeText(profile.email); setCopied(true); setTimeout(() => setCopied(false), 1800) }
    catch { window.location.href = `mailto:${profile.email}` }
  }
  return (
    <section id="contact" className="section contact reveal">
      <p className="mono cmd"><span className="green">❯</span> ssh contact@fardin</p>
      <h2>Let's build something.</h2>
      <p className="sub">Open to remote internships and junior roles in AI/ML and software engineering. Response time: O(1).</p>
      <div className="email-row">
        <a className="btn" href={`mailto:${profile.email}`}><Icon name="mail" size={16} /> {profile.email}</a>
        <button className="btn btn-ghost" onClick={copy}>{copied ? '✓ copied' : 'copy'}</button>
      </div>
      <div className="contact-links">
        {socials.map((s) => (
          <a key={s.label} href={s.href} target="_blank" rel="noreferrer" className="card">
            <Icon name={s.icon} size={20} />
            <span><b>{s.label}</b><em className="mono">{s.handle}</em></span>
          </a>
        ))}
      </div>
    </section>
  )
}

export function Footer() {
  return (
    <footer className="footer mono">
      <span>© 2027 {profile.name}</span>
    </footer>
  )
}
