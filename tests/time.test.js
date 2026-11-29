import test from 'node:test';
import assert from 'node:assert/strict';
import { warsawKey, seriesKey, seriesGroups } from '../src/core/time.js';

test('warsawKey liczy datę warszawską latem i zimą', () => {
  assert.equal(warsawKey(new Date('2026-10-24T22:30:00Z')), '2026-10-25');
  assert.equal(warsawKey(new Date('2026-11-24T23:30:00Z')), '2026-11-25');
});

test('seriesKey łączy pt–pn oraz wt–czw', () => {
  for (const d of ['27', '28', '29', '30']) assert.equal(seriesKey(`2026-11-${d}T12:00:00Z`), '2026-11-27');
  for (const d of ['01', '02', '03']) assert.equal(seriesKey(`2026-12-${d}T18:00:00Z`), '2026-12-01');
});

test('seriesGroups zachowuje kolejność chronologiczną', () => {
  const g = seriesGroups([{ start: '2026-12-02T18:00Z' }, { start: '2026-11-28T12:00Z' }]);
  assert.deepEqual(g.map(x => [x.key, x.matches.length]), [['2026-11-27', 1], ['2026-12-01', 1]]);
});
