// The focus map: one tree a year. The first node is the year, its children are the idea bubbles.
// The page holds the tree while you edit and saves it whole, which makes undo exact.
const crypto = require('crypto');

const MAX = 2000;
const LINKS = ['list', 'habit', 'goal', 'task'];

/** One root, every parent exists, no loops. Returns the clean rows or throws. */
function checkTree(nodes) {
  if (!Array.isArray(nodes) || !nodes.length) throw new Error('A map can’t be empty.');
  if (nodes.length > MAX) throw new Error(`A map holds up to ${MAX} ideas.`);
  const rows = nodes.map((n) => ({ id: String(n.id || '').slice(0, 60), parent: n.parent ? String(n.parent).slice(0, 60) : null, text: typeof n.text === 'string' ? n.text.slice(0, 500) : '', folded: n.folded ? 1 : 0, linkKind: LINKS.includes(n.linkKind) ? n.linkKind : null, linkId: LINKS.includes(n.linkKind) ? String(n.linkId || '').slice(0, 60) : null }));
  const by = new Map(rows.map((r) => [r.id, r]));
  if (by.size !== rows.length || by.has('')) throw new Error('This map is damaged and wasn’t saved.');
  if (rows.filter((r) => !r.parent).length !== 1) throw new Error('This map is damaged and wasn’t saved.');
  const fine = new Set();
  for (const r of rows) {
    const path = [];
    for (let x = r; x && !fine.has(x.id); x = by.get(x.parent)) {
      if (path.includes(x.id) || (x.parent && !by.has(x.parent))) throw new Error('This map is damaged and wasn’t saved.');
      path.push(x.id);
    }
    path.forEach((id) => fine.add(id));
  }
  return rows;
}

class Maps {
  constructor(life, { now = Date.now } = {}) { Object.assign(this, { life, now }); }

  #q(sql) { return this.life.db.prepare(sql); }

  forYear(year) {
    let m = this.#q('SELECT id FROM maps WHERE year = ? ORDER BY created_at LIMIT 1').get(year);
    if (!m) {
      m = { id: crypto.randomUUID() };
      this.life.tx(() => { this.#q('INSERT INTO maps (id, year, title, created_at) VALUES (?, ?, ?, ?)').run(m.id, year, String(year), this.now()); this.#q('INSERT INTO map_nodes (id, map_id, text, position) VALUES (?, ?, ?, 0)').run(crypto.randomUUID(), m.id, String(year)); });
    }
    return { id: m.id, year, project: null, nodes: this.#nodes(m.id), years: this.#q('SELECT DISTINCT year FROM maps WHERE year IS NOT NULL ORDER BY year').all().map((r) => r.year) };
  }

  /** A project's own map, made the first time you open it. Its middle always carries the project's name. */
  forProject(project) {
    const p = this.#q('SELECT id, title FROM projects WHERE id = ? AND deleted_at IS NULL').get(project); if (!p) throw new Error('That project isn’t here any more.');
    let m = this.#q('SELECT map_id AS id FROM project_maps WHERE project_id = ?').get(project);
    if (!m) {
      m = { id: crypto.randomUUID() };
      this.life.tx(() => { this.#q('INSERT INTO maps (id, year, title, created_at) VALUES (?, NULL, ?, ?)').run(m.id, p.title, this.now()); this.#q('INSERT INTO project_maps VALUES (?, ?)').run(project, m.id); this.#q('INSERT INTO map_nodes (id, map_id, text, position) VALUES (?, ?, ?, 0)').run(crypto.randomUUID(), m.id, p.title); });
    }
    return { id: m.id, year: null, project: { ...p }, nodes: this.#nodes(m.id).map((n) => (n.parent ? n : { ...n, text: p.title })), years: [] };
  }

  #nodes(id) {
    const done = { task: 'SELECT done_at d FROM project_tasks WHERE id = ?', list: 'SELECT done_at d FROM list_items WHERE id = ?', goal: 'SELECT done_at d FROM goals WHERE id = ?', habit: 'SELECT NULL d FROM habits WHERE id = ? AND archived_at IS NULL' };
    return this.#q('SELECT * FROM map_nodes WHERE map_id = ? ORDER BY position').all(id).map((r) => {
      const x = r.link_kind && this.#q(done[r.link_kind]).get(r.link_id); // what it became may be gone since
      return { id: r.id, parent: r.parent_id, text: r.text, folded: Boolean(r.folded), linkKind: x ? r.link_kind : null, linkId: x ? r.link_id : null, linkDone: Boolean(x?.d) };
    });
  }

  save(id, nodes) {
    const rows = checkTree(nodes);
    if (!this.#q('SELECT 1 FROM maps WHERE id = ?').get(id)) throw new Error('That map isn’t here any more.');
    this.life.tx(() => {
      this.#q('DELETE FROM map_nodes WHERE map_id = ?').run(id);
      const add = this.#q('INSERT INTO map_nodes VALUES (?, ?, ?, ?, ?, ?, ?, ?)');
      rows.forEach((r, i) => add.run(r.id, id, r.parent, r.text, i, r.folded, r.linkKind, r.linkId));
    });
  }
}
module.exports = { Maps, checkTree };
