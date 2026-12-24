// Notes: Markdown text, tags written as #tag, one note a day, links to plans and goals.
const crypto = require('crypto');
const { isDate } = require('../../shared/recurrence.js');

const str = (v, n) => (typeof v === 'string' ? v.slice(0, n) : '');
const KINDS = ['plan', 'goal', 'project'];

/** The #tags in a text, small letters, without what's inside code. */
function tagsOf(text) {
  const plain = text.replace(/```[\s\S]*?(```|$)/g, ' ').replace(/`[^`\n]*`/g, ' ');
  return [...new Set([...plain.matchAll(/(?:^|[\s(])#(\p{L}[\p{L}\p{N}_-]{0,40})/gu)].map((m) => m[1].toLowerCase()))].slice(0, 30);
}
/** What you typed → a safe full-text query: every word must appear, the last ones may be unfinished. */
const ftsQuery = (q) => (q.match(/[\p{L}\p{N}]+/gu) || []).slice(0, 12).map((w) => `"${w}"*`).join(' ');
const preview = (body) => body.replace(/^#+ |[*_`>]|^\s*[-*] (\[[ xX]\] )?/gm, '').replace(/\s+/g, ' ').trim().slice(0, 140);

class Notes {
  constructor(life, { now = Date.now } = {}) { Object.assign(this, { life, now, cache: new Map() }); }

  #q(sql) { let s = this.cache.get(sql); if (!s) this.cache.set(sql, s = this.life.db.prepare(sql)); return s; }

  #row(r) { return { id: r.id, title: r.title, preview: preview(r.body), pinned: Boolean(r.pinned), daily: r.daily_date, updatedAt: r.updated_at, tags: this.#q('SELECT tag FROM note_tags WHERE note_id = ? ORDER BY tag').all(r.id).map((t) => t.tag) }; }

  short(r) { return { title: r.title, preview: preview(r.body) }; }

  list({ q = '', tag = '' } = {}) {
    const match = ftsQuery(str(q, 200));
    if (str(q, 200).trim() && !match) return [];
    const rows = match ? this.#q('SELECT n.* FROM notes_fts f JOIN notes n ON n.id = f.note_id WHERE notes_fts MATCH ? ORDER BY n.pinned DESC, bm25(notes_fts, 0, 5, 1) LIMIT 300').all(match) : this.#q('SELECT * FROM notes ORDER BY pinned DESC, updated_at DESC LIMIT 1000').all();
    return rows.map((r) => this.#row(r)).filter((n) => !tag || n.tags.includes(tag));
  }

  tags() { return this.#q('SELECT tag, count(*) n FROM note_tags GROUP BY tag ORDER BY n DESC, tag LIMIT 60').all().map((r) => ({ ...r })); }

  get(id) {
    const r = this.#q('SELECT * FROM notes WHERE id = ?').get(id);
    if (!r) return null;
    const links = this.#q('SELECT kind, ref_id FROM note_links WHERE note_id = ?').all(id).map((l) => {
      const x = l.kind === 'goal' ? this.#q('SELECT title, year FROM goals WHERE id = ?').get(l.ref_id) : l.kind === 'project' ? this.#q('SELECT title FROM projects WHERE id = ? AND deleted_at IS NULL').get(l.ref_id) : this.#q('SELECT title, start_date AS date FROM plans WHERE id = ? AND deleted_at IS NULL').get(l.ref_id);
      return x && { kind: l.kind, id: l.ref_id, title: x.title, href: l.kind === 'goal' ? `#/life/year?y=${x.year}` : l.kind === 'project' ? `#/life/projects/${l.ref_id}` : `#/life/plan?view=week&from=${x.date}` };
    }).filter(Boolean);
    return { ...this.#row(r), body: r.body, links };
  }

  create({ title = '', body = '', link = null } = {}) {
    const id = crypto.randomUUID(); const t = this.now();
    this.#q('INSERT INTO notes (id, title, body, created_at, updated_at) VALUES (?, ?, ?, ?, ?)').run(id, str(title, 200), str(body, 500000), t, t);
    this.#tag(id, `${title}\n${body}`);
    if (link) this.link(id, link.kind, link.id);
    return id;
  }

  #tag(id, text) { this.#q('DELETE FROM note_tags WHERE note_id = ?').run(id); for (const t of tagsOf(text)) this.#q('INSERT INTO note_tags VALUES (?, ?)').run(id, t); }

  save(id, { title, body }) {
    const old = this.#q('SELECT title, body FROM notes WHERE id = ?').get(id);
    if (!old) throw new Error('That note isn’t here any more.');
    if (str(body, 600000).length > 500000) throw new Error('This note is too long to save. Split it in two.');
    const t = typeof title === 'string' ? title.slice(0, 200) : old.title; const b = typeof body === 'string' ? body : old.body;
    if (t === old.title && b === old.body) return;
    this.life.tx(() => { this.#q('UPDATE notes SET title = ?, body = ?, updated_at = ? WHERE id = ?').run(t, b, this.now(), id); this.#tag(id, `${t}\n${b}`); });
  }

  pin(id, yes) { this.#q('UPDATE notes SET pinned = ? WHERE id = ?').run(yes ? 1 : 0, id); }

  /** The note of a day, made the first time you open it. */
  daily(day, title) {
    if (!isDate(day)) throw new Error('That isn’t a date.');
    const r = this.#q('SELECT id FROM notes WHERE daily_date = ?').get(day);
    if (r) return r.id;
    const id = this.create({ title }); this.#q('UPDATE notes SET daily_date = ? WHERE id = ?').run(day, id);
    return id;
  }

  /** Returns everything, so "Undo" can put it back. */
  remove(id) {
    const row = this.#q('SELECT * FROM notes WHERE id = ?').get(id);
    if (!row) return null;
    const links = this.#q('SELECT kind, ref_id FROM note_links WHERE note_id = ?').all(id).map((l) => ({ ...l }));
    this.#q('DELETE FROM notes WHERE id = ?').run(id);
    return { ...row, links };
  }

  restore(n) {
    this.life.tx(() => {
      const free = isDate(n.daily_date) && !this.#q('SELECT 1 FROM notes WHERE daily_date = ?').get(n.daily_date);
      this.#q('INSERT OR IGNORE INTO notes VALUES (?, ?, ?, ?, ?, ?, ?)').run(str(n.id, 60), str(n.title, 200), str(n.body, 500000), n.pinned ? 1 : 0, free ? n.daily_date : null, Number(n.created_at) || this.now(), Number(n.updated_at) || this.now());
      this.#tag(str(n.id, 60), `${str(n.title, 200)}\n${str(n.body, 500000)}`);
      for (const l of Array.isArray(n.links) ? n.links : []) this.link(n.id, l.kind, l.ref_id);
    });
  }

  link(id, kind, ref) { if (!KINDS.includes(kind)) throw new Error('A note can be linked to a plan, a goal or a project.'); this.#q('INSERT OR IGNORE INTO note_links VALUES (?, ?, ?)').run(id, kind, str(ref, 60)); }

  unlink(id, kind, ref) { this.#q('DELETE FROM note_links WHERE note_id = ? AND kind = ? AND ref_id = ?').run(id, kind, ref); }

  about(kind, ref) { return this.#q('SELECT n.* FROM note_links l JOIN notes n ON n.id = l.note_id WHERE l.kind = ? AND l.ref_id = ? ORDER BY n.updated_at DESC').all(kind, ref).map((r) => this.#row(r)); }
}
module.exports = { Notes, tagsOf, ftsQuery };
