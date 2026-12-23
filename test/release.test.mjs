// What a release promises: the changelog's newest entry is this version, and the README's files exist.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { parseChangelog } from '../src/renderer/views/whats-new.js';

const read = (f) => fs.readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');

test('the changelog starts with this version', () => {
  assert.ok(parseChangelog(read('CHANGELOG.md'))[0].title.startsWith(`${JSON.parse(read('package.json')).version}: `));
});

test('every file and script the README names exists', () => {
  const md = read('README.md'); const scripts = JSON.parse(read('package.json')).scripts;
  for (const [, p] of md.matchAll(/`((?:src|scripts|docs|data|assets|test|\.github)\/[\w./-]+)`/g)) assert.ok(fs.existsSync(new URL(`../${p}`, import.meta.url)), p);
  for (const [, s] of md.matchAll(/npm run ([\w:]+)/g)) assert.ok(scripts[s], s);
});
