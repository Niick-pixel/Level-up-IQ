// 2.0 motion: reduced motion and hidden windows stop JavaScript animations too.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createMotion } from '../src/shared/motion-core.js';

function setup() {
  const env = { calm: false, hidden: false, started: [] };
  const animate = (t, o) => { const a = { t, o, completed: 0, complete() { this.completed++; o.onComplete?.(this); } }; env.started.push(a); return a; };
  return { env, m: createMotion({ animate, calm: () => env.calm, hidden: () => env.hidden }) };
}

test('motion: nothing animates with reduced motion or a hidden window, and the end state is applied', () => {
  for (const reason of ['calm', 'hidden']) {
    const { env, m } = setup();
    env[reason] = true;
    let ended = 0;
    assert.equal(m.run('x', { opacity: 1 }, () => { ended++; }), null);
    assert.equal(ended, 1);
    assert.equal(env.started.length, 0);
  }
});

test('motion: leaving a page finishes everything that is running', () => {
  const { env, m } = setup();
  let done = 0;
  m.run('a', { onComplete: () => { done++; } });
  m.run('b', {});
  assert.equal(m.count(), 2);
  m.stopAll();
  assert.equal(m.count(), 0);
  assert.equal(done, 1);
  assert.ok(env.started.every((a) => a.completed === 1));
});

test('motion: anime.js is only reached through ui/motion.js', () => {
  const root = path.join(import.meta.dirname, '..', 'src');
  const users = fs.readdirSync(root, { recursive: true }).map(String).filter((f) => f.endsWith('.js') && /vendor\/anime\/|from ['"]animejs/.test(fs.readFileSync(path.join(root, f), 'utf8')) && !f.endsWith('protocol.js'));
  assert.deepEqual(users.map((f) => f.split(path.sep).join('/')), ['renderer/ui/motion.js']);
});
