import DOMPurify from 'dompurify'
import { Marked } from 'marked'
import { highlight } from '../highlight'
import { assetUrl } from './posts'

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const ext = (href: string) => href.split(/[?#]/)[0].split('.').pop()?.toLowerCase() ?? ''
const fileName = (href: string) => decodeURIComponent(href.split(/[?#]/)[0].split('/').pop() ?? href)
const headingId = (text: string) => text.toLowerCase().replace(/<[^>]+>/g, '').replace(/[^\w\s-]/g, '').trim().replace(/\s+/g, '-')

const caption = (text: string, href: string, title?: string | null) => {
  const label = esc(title || text || fileName(href))
  return `<figcaption>${label} · <a href="${esc(href)}" target="_blank" rel="noopener">open</a> · <a href="${esc(href)}" download>download</a></figcaption>`
}

const youtubeId = (url: string) =>
  url.match(/^https?:\/\/(?:www\.|m\.)?(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/)|youtu\.be\/)([\w-]{11})/)?.[1]

// ![caption](file) embeds whatever the file is: image, PDF, CSV table, video, audio or a YouTube link.
function embed(url: string, title: string | null | undefined, text: string) {
  const yt = youtubeId(url)
  if (yt)
    return `<figure class="embed embed-video"><iframe src="https://www.youtube-nocookie.com/embed/${yt}" title="${esc(text || 'YouTube video')}" loading="lazy" allowfullscreen></iframe>${text || title ? `<figcaption>${esc(title || text)}</figcaption>` : ''}</figure>`
  const e = ext(url)
  if (e === 'pdf')
    return `<figure class="embed embed-pdf"><iframe src="${esc(url)}#view=FitH" title="${esc(text || fileName(url))}" loading="lazy"></iframe>${caption(text, url, title)}</figure>`
  if (e === 'csv' || e === 'tsv')
    return `<figure class="embed embed-csv"><div class="csv-table" data-csv="${esc(url)}">loading ${esc(fileName(url))} …</div>${caption(text, url, title)}</figure>`
  if (['mp4', 'webm', 'mov', 'ogv'].includes(e))
    return `<figure class="embed"><video src="${esc(url)}" controls preload="metadata"></video>${text || title ? `<figcaption>${esc(title || text)}</figcaption>` : ''}</figure>`
  if (['mp3', 'wav', 'ogg', 'm4a', 'flac'].includes(e))
    return `<figure class="embed"><audio src="${esc(url)}" controls preload="metadata"></audio>${caption(text, url, title)}</figure>`
  const img = `<img src="${esc(url)}" alt="${esc(text)}" loading="lazy">`
  return title ? `<figure class="embed">${img}<figcaption>${esc(title)}</figcaption></figure>` : img
}

export function renderMarkdown(md: string, slug: string, assets?: string): string {
  const marked = new Marked({
    gfm: true,
    breaks: false,
    renderer: {
      image({ href, title, text }) { return embed(assetUrl(slug, href, assets), title, text) },
      link({ href, title, tokens }) {
        const url = assetUrl(slug, href, assets)
        const external = /^https?:/i.test(url)
        const t = title ? ` title="${esc(title)}"` : ''
        return `<a href="${esc(url)}"${t}${external ? ' target="_blank" rel="noopener"' : ''}>${this.parser.parseInline(tokens)}</a>`
      },
      heading({ tokens, depth }) {
        const html = this.parser.parseInline(tokens)
        const id = headingId(html)
        return `<h${depth} id="${id}"><a class="h-anchor" href="#${id}" aria-hidden="true" tabindex="-1">#</a>${html}</h${depth}>\n`
      },
      code({ text, lang }) {
        const l = (lang ?? '').split(/\s/)[0]
        return `<div class="code-block">${l ? `<span class="code-lang">${esc(l)}</span>` : ''}<pre><code>${highlight(text, l)}</code></pre></div>`
      },
      table(token) {
        const head = token.header.map((c) => `<th${c.align ? ` style="text-align:${c.align}"` : ''}>${this.parser.parseInline(c.tokens)}</th>`).join('')
        const rows = token.rows.map((r) => `<tr>${r.map((c) => `<td${c.align ? ` style="text-align:${c.align}"` : ''}>${this.parser.parseInline(c.tokens)}</td>`).join('')}</tr>`).join('')
        return `<div class="table-wrap"><table><thead><tr>${head}</tr></thead><tbody>${rows}</tbody></table></div>`
      },
    },
  })
  const html = marked.parse(md, { async: false })
  return DOMPurify.sanitize(html, {
    ADD_TAGS: ['iframe'],
    ADD_ATTR: ['target', 'loading', 'controls', 'preload', 'download', 'allowfullscreen'],
  })
}

// Small CSV parser: quotes, escaped quotes, newlines inside quotes.
export function parseCsv(text: string, sep = ','): string[][] {
  const rows: string[][] = []
  let row: string[] = [], cell = '', inQ = false
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (inQ) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++ }
      else if (c === '"') inQ = false
      else cell += c
    } else if (c === '"') inQ = true
    else if (c === sep) { row.push(cell); cell = '' }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++
      row.push(cell); rows.push(row); row = []; cell = ''
    } else cell += c
  }
  if (cell || row.length) { row.push(cell); rows.push(row) }
  return rows.filter((r) => r.some((c) => c.trim()))
}
