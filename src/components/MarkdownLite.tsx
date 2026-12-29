import React from 'react';

function Inline({ text }: { text: string }) {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g).filter((x) => x !== '');
  return <>{parts.map((p, i) => p.startsWith('**') && p.endsWith('**') ? <strong key={i}>{p.slice(2, -2)}</strong> : p.startsWith('`') && p.endsWith('`') ? <code key={i}>{p.slice(1, -1)}</code> : <React.Fragment key={i}>{p}</React.Fragment>)}</>;
}

export function MarkdownLite({ text }: { text: string }) {
  const lines = text.replace(/\r/g, '').split('\n');
  const out: React.ReactNode[] = []; let i = 0; let k = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (line.trim().startsWith('```')) {
      const buf: string[] = []; i++;
      while (i < lines.length && !lines[i].trim().startsWith('```')) { buf.push(lines[i]); i++; }
      if (i < lines.length) i++;
      out.push(<pre className="md-code" key={k++}><code>{buf.join('\n')}</code></pre>); continue;
    }
    if (/^#{1,4}\s/.test(line)) {
      const m = line.match(/^(#{1,4})\s+(.*)$/)!; const level = Math.min(m[1].length + 1, 5);
      const H = ('h' + level) as 'h2' | 'h3' | 'h4' | 'h5'; out.push(<H key={k++}><Inline text={m[2]} /></H>); i++; continue;
    }
    if (line.trim() === '---') { out.push(<hr key={k++} />); i++; continue; }
    if (line.trim().startsWith('|')) {
      const rows: string[] = []; while (i < lines.length && lines[i].trim().startsWith('|')) { rows.push(lines[i]); i++; }
      const cells = rows.map((r) => r.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim()));
      out.push(<div key={k++} className="md-table-wrap"><table className="md-table"><thead><tr>{cells[0].map((c, j) => <th key={j}><Inline text={c} /></th>)}</tr></thead><tbody>{cells.slice(2).map((r, j) => <tr key={j}>{r.map((c, q) => <td key={q}><Inline text={c} /></td>)}</tr>)}</tbody></table></div>); continue;
    }
    if (/^\s*[-*]\s+/.test(line)) {
      const arr: string[] = []; while (i < lines.length && /^\s*[-*]\s+/.test(lines[i])) { arr.push(lines[i].replace(/^\s*[-*]\s+/, '')); i++; }
      out.push(<ul key={k++} className="md-list">{arr.map((x, j) => <li key={j}><Inline text={x} /></li>)}</ul>); continue;
    }
    if (!line.trim()) { i++; continue; }
    const buf: string[] = []; while (i < lines.length && lines[i].trim() && !/^#{1,4}\s|^\s*[-*]\s|^\s*\|/.test(lines[i]) && !lines[i].trim().startsWith('```') && lines[i].trim() !== '---') { buf.push(lines[i]); i++; }
    out.push(<p key={k++}><Inline text={buf.join(' ')} /></p>);
  }
  return <div className="md-body">{out}</div>;
}
