// "Copy for Claude": a prompt built from the wheel and the goals only. It takes nothing else as input,
// so medicine, mood and the rest can't end up in it.
export const AREAS = [['body', 'Body'], ['mind', 'Mind'], ['work', 'Work'], ['money', 'Money'], ['love', 'Love'], ['family', 'Family'], ['fun', 'Fun'], ['growth', 'Growth']];

export function claudePrompt({ year, word, wheel, before, goals }) {
  const scored = AREAS.filter(([id]) => wheel?.[id] != null);
  const low = scored.length ? scored.reduce((a, b) => (wheel[b[0]] < wheel[a[0]] ? b : a)) : null;
  const lines = [`I'm planning my year ${year} and would like your help thinking it through.`];
  if (word) lines.push(`My word for the year is "${word}".`);
  if (scored.length) {
    lines.push('', 'How satisfied I am with each part of my life, from 0 to 10:');
    for (const [id, name] of scored) lines.push(`- ${name}: ${wheel[id]}${before?.[id] != null && before[id] !== wheel[id] ? ` (was ${before[id]})` : ''}`);
  }
  if (goals?.length) {
    lines.push('', 'My goals:');
    for (const g of goals) lines.push(`- ${g.title}${g.done_at ? ' (done)' : g.next_action ? `. Next step: ${g.next_action}` : '. No next step yet'}`);
  }
  lines.push('', `Please ask me up to three questions first${low ? `, starting with ${low[1].toLowerCase()}, my lowest area` : ''}. Then suggest one small next step for each goal, and tell me honestly if I'm trying to do too much at once.`);
  return lines.join('\n');
}
