// A small syntax highlighter: comments, strings, numbers and keywords. Returns safe HTML.
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

const C_LIKE = 'if else for while do switch case break continue return class struct enum public private protected static const new delete this true false null void int long float double char bool auto using namespace template typename try catch throw import from export default function let var async await extends implements interface type typeof instanceof in of fn mut pub impl use match nullptr string vector final package override'
const WORDS: Record<string, string> = {
  python: 'def class return if elif else for while in not and or is None True False import from as with try except finally raise lambda yield async await pass break continue global nonlocal match case self',
  sql: 'select from where insert into values update set delete create replace function returns trigger language as declare begin end if then elsif else raise exception not found exists and or order by limit for loop return on conflict do security definer null is case when join group distinct table primary key references constraint check default interval date',
  bash: 'if then else fi for in do done while case esac function return export local echo cd sudo git npm docker',
}
const ALIAS: Record<string, string> = { py: 'python', plpgsql: 'sql', postgresql: 'sql', pgsql: 'sql', sh: 'bash', shell: 'bash', zsh: 'bash' }

export function highlight(code: string, lang = ''): string {
  const l = ALIAS[lang.toLowerCase()] ?? lang.toLowerCase()
  if (!l || ['text', 'txt', 'plain', 'markdown', 'md'].includes(l)) return esc(code)
  const words = new Set((WORDS[l] ?? C_LIKE).split(' '))
  const hash = ['python', 'bash', 'yaml', 'yml', 'toml', 'dockerfile', 'r'].includes(l)
  const comment = hash ? '#[^\\n]*' : l === 'sql' ? '--[^\\n]*|/\\*[\\s\\S]*?\\*/' : '//[^\\n]*|/\\*[\\s\\S]*?\\*/'
  const string = (l === 'python' ? '"""[\\s\\S]*?"""|\'\'\'[\\s\\S]*?\'\'\'|' : '') + '"(?:\\\\.|[^"\\\\\\n])*"|\'(?:\\\\.|[^\'\\\\\\n])*\'|`(?:\\\\.|[^`\\\\])*`'
  const re = new RegExp(`(${comment})|(${string})|(\\b\\d[\\w.]*)|([A-Za-z_]\\w*)`, 'g')
  let out = '', at = 0
  for (const m of code.matchAll(re)) {
    out += esc(code.slice(at, m.index))
    at = m.index + m[0].length
    const word = l === 'sql' ? m[0].toLowerCase() : m[0]
    const kind = m[1] ? 'c' : m[2] ? 's' : m[3] ? 'n' : words.has(word) ? 'k' : code[at] === '(' ? 'f' : ''
    out += kind ? `<span class="hl-${kind}">${esc(m[0])}</span>` : esc(m[0])
  }
  return out + esc(code.slice(at))
}
