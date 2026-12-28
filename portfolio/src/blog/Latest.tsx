import { fmtDate, posts } from './posts'

/** The newest posts, on the home page. Hidden until something is published. */
export default function Latest() {
  if (posts.length === 0) return null
  return (
    <section id="writing" className="section">
      <div className="sec-head"><h2>Writing</h2></div>
      <ul className="latest">
        {posts.slice(0, 4).map((p) => (
          <li key={p.slug}>
            <a href={`#/blog/${p.slug}`}>
              <time dateTime={p.date}>{fmtDate(p.date)}</time>
              <span><b>{p.title}</b>{p.draft && <em className="draft-badge">draft</em>}{p.summary && <span>{p.summary}</span>}</span>
            </a>
          </li>
        ))}
      </ul>
      <a className="more" href="#/blog">All posts</a>
    </section>
  )
}
