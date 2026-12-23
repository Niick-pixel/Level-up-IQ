// The JSON files Mind Gym keeps in its app-data folder.
//
// Rules: a write is atomic and on disk before the old file goes away. A damaged file is never
// overwritten: it is kept as "name.corrupt-<date>", the newest good backup takes its place, and
// the problem is reported so the app can tell you. A missing file is just a first run.
const fs = require('fs');
const path = require('path');

const issues = [];
let findBackup = () => null; // (name, isGood) → { text, date } of the newest good copy
let onIssue = () => {};
const frozen = new Set(); // files we couldn't read: saving would destroy what's in them

/** core/backup.js plugs itself in here at start-up, before anything is read. */
function configureRecovery(opts = {}) {
  findBackup = opts.findBackup || (() => null);
  onIssue = opts.onIssue || (() => {});
  issues.length = 0;
  frozen.clear();
}

function report(issue) {
  if (issues.some((i) => i.file === issue.file && i.kind === issue.kind)) return; // once is enough
  issues.push({ at: Date.now(), ...issue });
  console.error('storage:', JSON.stringify(issue));
  onIssue(issue);
}

const stamp = () => new Date().toISOString().slice(0, 19).replace(/:/g, '-');

/** Keeps a damaged file under another name. Returns that name. */
function keepCorrupt(file) {
  const base = `${file}.corrupt-${stamp()}`;
  let to = base;
  for (let i = 2; fs.existsSync(to); i++) to = `${base}-${i}`;
  fs.copyFileSync(file, to);
  return path.basename(to);
}

/** Text of a file, or null when it doesn't exist. Antivirus and backup tools can hold a file briefly. */
function readText(file) {
  for (let i = 0; ; i++) {
    try {
      return fs.readFileSync(file, 'utf8');
    } catch (err) {
      if (err.code === 'ENOENT') return null;
      if (i === 4) throw err;
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 40);
    }
  }
}

function writeAtomic(file, text) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = file + '.tmp';
  const fd = fs.openSync(tmp, 'w', 0o600);
  try {
    fs.writeFileSync(fd, text);
    fs.fsyncSync(fd); // without this a power cut can leave a file full of zeros
  } finally {
    fs.closeSync(fd);
  }
  fs.renameSync(tmp, file);
}

const parseOk = (text) => { try { JSON.parse(text); return true; } catch { return false; } };

function readJson(file, fallback) {
  if (!file) return structuredClone(fallback);
  const name = path.basename(file);
  let text;
  try {
    text = readText(file);
  } catch (err) {
    frozen.add(file);
    const b = findBackup(name, parseOk);
    report({ kind: 'unreadable', file: name, detail: err.code, restoredFrom: b?.date || null });
    return b ? JSON.parse(b.text) : structuredClone(fallback);
  }
  if (text === null) return structuredClone(fallback);
  if (parseOk(text)) return JSON.parse(text);

  const b = findBackup(name, parseOk);
  try {
    const keptAs = keepCorrupt(file);
    if (b) writeAtomic(file, b.text); else fs.rmSync(file);
    report({ kind: 'corrupt', file: name, keptAs, restoredFrom: b?.date || null });
  } catch (err) {
    frozen.add(file); // couldn't set the damaged file aside, so don't write over it
    report({ kind: 'corrupt', file: name, keptAs: null, detail: err.code, restoredFrom: b?.date || null });
  }
  return b ? JSON.parse(b.text) : structuredClone(fallback);
}

function writeJson(file, data) {
  if (!file) return; // in-memory mode (tests)
  if (frozen.has(file)) return;
  try {
    writeAtomic(file, JSON.stringify(data, null, 2));
  } catch (err) {
    report({ kind: 'write-failed', file: path.basename(file), detail: err.code || err.message });
  }
}

/** Append-only log, one JSON object per line. `sync` waits until it is really on disk. */
function appendJsonl(file, obj, { sync = false } = {}) {
  if (!file) return;
  if (frozen.has(file)) return;
  try {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    const fd = fs.openSync(file, 'a+');
    try {
      // a line torn by a crash must not swallow the next one
      const { size } = fs.fstatSync(fd);
      const last = Buffer.alloc(1);
      if (size) fs.readSync(fd, last, 0, 1, size - 1);
      fs.writeFileSync(fd, `${size && last[0] !== 10 ? '\n' : ''}${JSON.stringify(obj)}\n`);
      if (sync) fs.fsyncSync(fd);
    } finally {
      fs.closeSync(fd);
    }
  } catch (err) {
    report({ kind: 'write-failed', file: path.basename(file), detail: err.code || err.message });
  }
}

const splitLines = (text) => {
  const good = []; const bad = [];
  for (const line of text.split('\n')) if (line.trim()) (parseOk(line) ? good : bad).push(line);
  return { good, bad };
};

function readJsonl(file) {
  if (!file) return [];
  const name = path.basename(file);
  let text;
  try {
    text = readText(file);
  } catch (err) {
    frozen.add(file);
    const b = findBackup(name, () => true);
    report({ kind: 'unreadable', file: name, detail: err.code, restoredFrom: b?.date || null });
    return b ? splitLines(b.text).good.map((l) => JSON.parse(l)) : [];
  }
  if (text === null) return [];
  const { good, bad } = splitLines(text);
  if (!bad.length) return good.map((l) => JSON.parse(l));

  // Damaged lines. Put back what the last backup has and this file lost. If the file no longer
  // starts like the backup, it was cleared on purpose since then, so nothing is brought back.
  const b = findBackup(name, (t) => { const s = splitLines(t); return s.good.length > 0; });
  const old = b ? splitLines(b.text).good : [];
  const useBackup = old.length > 0 && (!good.length || old.includes(good[0]));
  let lines = good;
  if (useBackup) {
    const have = new Map();
    for (const l of old) have.set(l, (have.get(l) || 0) + 1);
    const newer = good.filter((l) => { const n = have.get(l) || 0; if (n) have.set(l, n - 1); return !n; });
    lines = [...old, ...newer];
  }
  try {
    const keptAs = keepCorrupt(file);
    writeAtomic(file, lines.map((l) => `${l}\n`).join(''));
    // one torn last line is what a crash leaves behind; it isn't worth a warning by itself
    const torn = bad.length === 1 && lines.length === good.length && !bad[0].includes('\0') && text.trimEnd().endsWith(bad[0].trimEnd());
    if (!torn) report({ kind: 'corrupt', file: name, keptAs, lost: bad.length, restoredFrom: useBackup ? b.date : null });
  } catch (err) {
    frozen.add(file);
    report({ kind: 'corrupt', file: name, keptAs: null, detail: err.code, lost: bad.length, restoredFrom: useBackup ? b.date : null });
  }
  return lines.map((l) => JSON.parse(l));
}

module.exports = { readJson, writeJson, appendJsonl, readJsonl, configureRecovery, report, keepCorrupt, writeAtomic, storageIssues: () => issues.map((i) => ({ ...i })) };
