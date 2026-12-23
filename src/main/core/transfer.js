// "Export everything" and "Import": one readable JSON file, the same on every PC.
// Saved API keys are never in it. They only open on the Windows account that saved them.
const fs = require('fs');
const path = require('path');
const { isData, KEYS, DB } = require('./backup');

const FORMAT = 'mind-gym-export';
const SKIP = new Set([KEYS, 'doses.jsonl']); // doses travel inside the Life part

/** @param {{ exportLife?: () => object }} life  supplied by main.js: core doesn't know about Life */
function buildExport(dir, { exportLife, version, now = new Date() }) {
  const gym = {};
  for (const name of fs.readdirSync(dir)) {
    if (!isData(name) || SKIP.has(name)) continue;
    const text = fs.readFileSync(path.join(dir, name), 'utf8');
    gym[name] = name.endsWith('.jsonl') ? text.split('\n').filter((l) => l.trim()).map((l) => JSON.parse(l)) : JSON.parse(text);
  }
  return { format: FORMAT, formatVersion: 1, app: version, exportedAt: now.toISOString(), gym, life: exportLife ? exportLife() : null };
}

/** Checks a file and says what's in it. Throws a readable reason if it can't be used. */
function readExport(text) {
  let x;
  try { x = JSON.parse(text); } catch { throw new Error('This isn’t a Mind Gym export: it can’t be read as JSON.'); }
  if (x?.format !== FORMAT) throw new Error('This isn’t a Mind Gym export.');
  if (x.formatVersion !== 1) throw new Error('This export comes from a newer version of Mind Gym. Update the app first.');
  const gym = x.gym && typeof x.gym === 'object' ? x.gym : {};
  for (const [name, value] of Object.entries(gym)) {
    // names become file names, so only plain ones that the app itself writes
    if (!isData(name) || SKIP.has(name) || (name.endsWith('.jsonl') && !Array.isArray(value))) throw new Error(`This export has a part that Mind Gym doesn’t accept: ${String(name).slice(0, 40)}.`);
  }
  const count = (t) => x.life?.tables?.[t]?.length || 0;
  return {
    data: { gym, life: x.life || null },
    summary: {
      exportedAt: x.exportedAt, app: x.app,
      rounds: gym['history.jsonl']?.length || 0, cards: Array.isArray(gym['cards.json']) ? gym['cards.json'].length : Object.keys(gym['cards.json']?.cards || gym['cards.json'] || {}).length,
      medicines: count('medicines'), doses: count('dose_events'), plans: count('plans'), habits: count('habits'), notes: count('notes'),
    },
  };
}

/** Stages an export to replace the current data at the next start. */
function stageImport(backups, data, { importLife }) {
  backups.stage((to) => {
    for (const [name, value] of Object.entries(data.gym)) {
      fs.writeFileSync(path.join(to, name), name.endsWith('.jsonl') ? value.map((v) => `${JSON.stringify(v)}\n`).join('') : JSON.stringify(value, null, 2));
    }
    if (data.life) importLife(data.life, path.join(to, DB));
  });
}

module.exports = { buildExport, readExport, stageImport, FORMAT };
