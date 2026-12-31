/** Markdown minimal et sûr (titres, listes, citations, gras) : aucun HTML saisi n'est interprété. */
export function Prose({ text }: { text: string }) {
  const inline = (s: string) => s.split(/(\*\*[^*]+\*\*)/).map((x, i) => (x.startsWith('**') && x.endsWith('**') ? <strong key={i}>{x.slice(2, -2)}</strong> : x))
  return <div className="prose">{text.replace(/\r/g, '').split(/\n{2,}/).flatMap((b, i) => {
    const out = []
    let block = b.trim()
    const h = /^##? (.+)\n?/.exec(block)
    if (h) { out.push(<h2 key={`h${i}`}>{h[1]}</h2>); block = block.slice(h[0].length).trim() }
    if (!block) return out
    if (block.startsWith('- ')) out.push(<ul key={i}>{block.split('\n').map((l, j) => <li key={j}>{inline(l.replace(/^- /, ''))}</li>)}</ul>)
    else if (block.startsWith('> ')) out.push(<blockquote key={i}>{inline(block.replace(/^> ?/gm, ''))}</blockquote>)
    else out.push(<p key={i}>{inline(block)}</p>)
    return out
  })}</div>
}
