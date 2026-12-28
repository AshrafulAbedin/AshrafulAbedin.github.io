import { lazy, Suspense, useEffect, useState } from 'react'
import { Contact, Footer, Hero, Nav, Projects, Stack } from './components/Sections'
import { Code } from './components/Code'
import { Chill } from './components/Chill'

// The blog (Markdown renderer + posts) loads only when someone opens it.
const BlogIndex = lazy(() => import('./blog/Blog').then((m) => ({ default: m.BlogIndex })))
const BlogPost = lazy(() => import('./blog/Blog').then((m) => ({ default: m.BlogPost })))

// If it can't load, the home page does without it.
const Latest = lazy(() => import('./blog/Latest').catch(() => ({ default: () => null })))

// Saves to disk under `npm run dev`. On the live site it asks for a GitHub token and commits.
const Editor = lazy(() => import('./blog/Editor'))

const TITLE = document.title

// Routes live in the hash (#/blog, #/blog/<slug>, #/write) so GitHub Pages needs no
// server config. Any other hash (#projects, #contact) is a section on the home page.
function useHash() {
  const [hash, setHash] = useState(() => window.location.hash)
  useEffect(() => {
    const on = () => setHash(window.location.hash)
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])
  return hash
}

function Home({ hash }: { hash: string }) {
  useEffect(() => {
    document.title = TITLE
    const id = hash.slice(1)
    if (id) requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView())
    // only when arriving on the home page from another route
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  return (
    <>
      <Hero />
      <Projects />
      <Code />
      <Suspense fallback={null}><Latest /></Suspense>
      <Stack />
      <Contact />
      <Chill />
    </>
  )
}

export default function App() {
  const hash = useHash()
  const route = hash.startsWith('#/') ? hash.slice(2).split('/').map(decodeURIComponent) : []
  const page = route[0] ?? ''

  useEffect(() => { if (page) window.scrollTo(0, 0) }, [hash, page])

  let content
  if (page === 'blog' && route[1]) content = <BlogPost slug={route[1]} />
  else if (page === 'blog') content = <BlogIndex />
  else if (page === 'write') content = <Editor />
  else content = <Home hash={page ? '' : hash} />

  const wide = page === 'write'
  return (
    <>
      <div className="bg-grid" aria-hidden="true" />
      <Nav />
      <main className={wide ? 'wide' : ''}>
        <Suspense fallback={<p className="section dim mono">loading …</p>}>{content}</Suspense>
      </main>
      {!wide && <Footer />}
    </>
  )
}
