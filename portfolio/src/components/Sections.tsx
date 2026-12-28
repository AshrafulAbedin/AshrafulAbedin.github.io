import { useEffect, useState } from 'react'
import { journey, profile, projects, skills, socials, spokenLanguages } from '../data'
import { savedToken } from '../blog/store'
import { Icon } from './Icon'
import { Terminal } from './Terminal'
import { Deck } from './Deck'
import { SlipBox } from './SlipBox'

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
  // only shown to me: in dev, or in a browser where I've connected GitHub
  const canWrite = import.meta.env.DEV || Boolean(savedToken())
  return (
    <header className={`nav ${scrolled ? 'scrolled' : ''}`}>
      <a href="#top" className="logo">~/fardin</a>
      <nav>
        <a href="#projects">projects</a>
        <a href="#code">code</a>
        <a href="#stack">tools</a>
        <a href="#/blog" className="nav-keep">blog</a>
        <a href="#contact">contact</a>
        <a href="#chill" className="nav-keep">chill</a>
        {canWrite && <a href="#/write" className="amber nav-keep">write</a>}
        <a className="btn btn-sm" href={profile.resume} target="_blank" rel="noreferrer"><Icon name="file" size={15} /> resume</a>
      </nav>
    </header>
  )
}

export function Hero() {
  return (
    <section className="hero" id="top">
      <div className="hero-copy">
        <h1>{profile.name.replace('Md. ', '')}</h1>
        <p className="role">{profile.role}</p>
        <div id="about" className="bio">{profile.bio.map((b) => <p key={b}>{b}</p>)}<p>{profile.location}. {profile.openTo}.</p></div>
        <div className="cta">
          <a className="btn" href="#projects" onClick={jump('projects')}>See my projects</a>
          <a className="btn btn-ghost" href="#contact" onClick={jump('contact')}>Contact me</a>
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

function SectionHead({ title, sub }: { title: string; sub?: string }) {
  return (
    <div className="sec-head">
      <h2>{title}</h2>
      {sub && <p className="sub">{sub}</p>}
    </div>
  )
}

export function Projects() {
  return (
    <section id="projects" className="section">
      <SectionHead title="Projects" sub="Finished work first, then what I'm building now. Swipe right on the ones you like." />
      <Deck items={projects} />
    </section>
  )
}

export function Stack() {
  return (
    <section id="stack" className="section">
      <SectionHead title="Tools" />
      <div className="card stack-ls">
        <div className="ls-head mono dim"><span>drwxr-xr-x</span><span>fardin</span><span>{skills.reduce((a, g) => a + g.items.length, 0)} items</span></div>
        {skills.map((g) => (
          <div key={g.group} className="ls-row">
            <span className="mono green ls-name">{g.group.replace(/ & /g, '-').replace(/\s/g, '-')}/</span>
            <div className="tags">{g.items.map((i) => <span key={i}>{i}</span>)}</div>
          </div>
        ))}
      </div>
      <div className="journey">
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
  const [slip, setSlip] = useState(false)
  const copy = async () => {
    try { await navigator.clipboard.writeText(profile.email); setCopied(true); setTimeout(() => setCopied(false), 1800) }
    catch { window.location.href = `mailto:${profile.email}` }
  }
  return (
    <section id="contact" className="section contact">
      <h2>Contact</h2>
      <p className="sub">I'm looking for remote internships and junior roles in AI/ML and software engineering. Email me, or leave a note in the slip box.</p>
      <div className="email-row">
        <a className="btn" href={`mailto:${profile.email}`}><Icon name="mail" size={16} /> {profile.email}</a>
        <button className="btn btn-ghost" onClick={copy}>{copied ? 'Copied' : 'Copy'}</button>
        <button className="btn btn-ghost" onClick={() => setSlip(true)}>Drop a slip</button>
      </div>
      <div className="contact-links">
        {socials.map((s) => (
          <a key={s.label} href={s.href} target="_blank" rel="noreferrer" className="card">
            <Icon name={s.icon} size={20} />
            <span><b>{s.label}</b><em className="mono">{s.handle}</em></span>
          </a>
        ))}
      </div>
      <SlipBox open={slip} onClose={() => setSlip(false)} />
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
