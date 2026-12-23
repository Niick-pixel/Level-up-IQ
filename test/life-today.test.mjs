// 2.0 Today: the date hero counts days correctly around leap years and clock changes.
import test from 'node:test';
import assert from 'node:assert/strict';
import { dateFacts } from '../src/shared/date-facts.js';

test('today: days left in the year', () => {
  assert.equal(dateFacts(new Date(2026, 11, 31, 23, 59)).left, 0);
  assert.equal(dateFacts(new Date(2026, 0, 1)).left, 364);
  assert.equal(dateFacts(new Date(2028, 0, 1)).left, 365); // leap year
  assert.equal(dateFacts(new Date(2028, 11, 31)).share, 1);
  for (const h of [0, 1, 2, 3, 12, 23]) assert.equal(dateFacts(new Date(2026, 2, 29, h, 30)).left, 277); // a clock change in Europe
});

test('today: names and greeting', () => {
  const f = dateFacts(new Date(2026, 11, 22, 9));
  assert.deepEqual([f.day, f.weekday, f.month, f.hello], [22, 'Tuesday', 'December', 'Good morning.']);
  assert.equal(dateFacts(new Date(2026, 11, 22, 3)).hello, 'Still up?');
  assert.equal(dateFacts(new Date(2026, 11, 22, 19)).hello, 'Good evening.');
});
