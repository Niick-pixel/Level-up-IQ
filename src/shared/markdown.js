// A small Markdown reader. It returns plain data, never HTML, so nothing in a note can run.
const INLINE = /(`[^`\n]+`)|(\*\*[^*\n]+\*\*)|(\*[^*\n]+\*|(?<![\p{L}\p{N}_])_[^_\n]+_(?![\p{L}\p{N}_]))|(~~[^~\n]+~~)|\[([^\]\n]+)\]\((https:\/\/[^\s)]+)\)|(https:\/\/[^\s<>)]+[^\s<>).,;:!?])|((?<=^|[\s(])#\p{L}[\p{L}\p{N}_-]{0,40})/gu;

export function inline(text) {
  const out = []; let at = 0;
  for (const m of text.matchAll(INLINE)) {
    if (m.index > at) out.push(text.slice(at, m.index));
    if (m[1]) out.push({ t: 'code', text: m[1].slice(1, -1) });
    else if (m[2]) out.push({ t: 'strong', kids: inline(m[2].slice(2, -2)) });
    else if (m[3]) out.push({ t: 'em', kids: inline(m[3].slice(1, -1)) });
    else if (m[4]) out.push({ t: 'del', kids: inline(m[4].slice(2, -2)) });
    else if (m[5]) out.push({ t: 'link', text: m[5], href: m[6] });
    else if (m[7]) out.push({ t: 'link', text: m[7], href: m[7] });
    else out.push({ t: 'tag', text: m[8].slice(1).toLowerCase() });
    at = m.index + m[0].length;
  }
  if (at < text.length) out.push(text.slice(at));
  return out;
}

/** Blocks: h (level), p, code, quote, hr, item (depth, n for numbered, check true/false/null, line number). */
export function blocks(source) {
  const lines = source.split('\n'); const out = []; let para = [];
  const flush = () => { if (para.length) { out.push({ t: 'p', lines: para }); para = []; } };
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i]; let m;
    if (/^\s*```/.test(l)) { flush(); const code = []; while (++i < lines.length && !/^\s*```/.test(lines[i])) code.push(lines[i]); out.push({ t: 'code', text: code.join('\n') }); } else if (!l.trim()) flush();
    else if ((m = /^(#{1,4})\s+(.+)$/.exec(l))) { flush(); out.push({ t: 'h', level: m[1].length, text: m[2] }); } else if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(l)) { flush(); out.push({ t: 'hr' }); } else if ((m = /^(\s*)(?:[-*+]|(\d{1,4})[.)])\s+(?:\[([ xX])\]\s+)?(.*)$/.exec(l))) { flush(); out.push({ t: 'item', depth: Math.min(5, Math.floor(m[1].replace(/\t/g, '  ').length / 2)), n: m[2] ? Number(m[2]) : null, check: m[3] === undefined ? null : m[3] !== ' ', text: m[4], line: i }); } else if ((m = /^>\s?(.*)$/.exec(l))) { flush(); const last = out.at(-1); if (last?.t === 'quote' && last.end === i - 1) { last.lines.push(m[1]); last.end = i; } else out.push({ t: 'quote', lines: [m[1]], end: i }); } else para.push(l);
  }
  flush();
  return out;
}

/** Ticks or unticks the checklist line, leaving everything else as typed. */
export function toggleLine(source, line) {
  const lines = source.split('\n');
  if (lines[line] !== undefined) lines[line] = lines[line].replace(/\[([ xX])\]/, (_, c) => (c === ' ' ? '[x]' : '[ ]'));
  return lines.join('\n');
}

/** What Enter does inside a list: continue it, or end it when the item is empty. Null: a normal Enter. */
export function continueList(text, at) {
  const from = text.lastIndexOf('\n', at - 1) + 1; const line = text.slice(from, at);
  const m = /^(\s*)([-*+]|(\d{1,4})([.)]))\s+(\[[ xX]\]\s+)?(.*)$/.exec(line);
  if (!m) return null;
  if (!m[6].trim()) return { text: text.slice(0, from) + text.slice(at), at: from };
  const add = `\n${m[1]}${m[3] ? `${Number(m[3]) + 1}${m[4]}` : m[2]} ${m[5] ? '[ ] ' : ''}`;
  return { text: text.slice(0, at) + add + text.slice(at), at: at + add.length };
}
