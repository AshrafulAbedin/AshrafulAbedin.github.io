import { useState } from 'react'
import { highlight } from '../highlight'
import { snippets } from '../snippets'

/** Real excerpts from public repos, copied as they are. */
export function Code() {
  const [i, setI] = useState(0)
  const s = snippets[i]
  return (
    <section id="code" className="section">
      <div className="sec-head">
        <h2>Read the code</h2>
        <p className="sub">Three excerpts, copied straight from the repos.</p>
      </div>
      <div className="reader">
        <div className="reader-files" role="tablist" aria-label="Files">
          {snippets.map((f, n) => (
            <button key={f.path} role="tab" id={`file-${n}`} aria-selected={n === i} aria-controls="reader-code" onClick={() => setI(n)}>
              <b>{f.path.split('/').pop()}</b><span>{f.project}</span>
            </button>
          ))}
        </div>
        <div className="reader-main" role="tabpanel" id="reader-code" aria-labelledby={`file-${i}`}>
          <p className="reader-note">{s.note}</p>
          <pre className="reader-code" tabIndex={0} key={s.path}><code dangerouslySetInnerHTML={{ __html: highlight(s.code, s.lang) }} /></pre>
          <a className="reader-link mono" href={s.href} target="_blank" rel="noreferrer">{s.path} ↗</a>
        </div>
      </div>
    </section>
  )
}
