import { test } from 'node:test';
import assert from 'node:assert/strict';
import { localDate, localMonth } from './dates.ts';

process.env.TZ = 'America/Lima';

test('the last evening of a month belongs to that month, not to the next one in UTC', () => {
  const evening = new Date('2026-02-01T01:30:00Z'); // 31 January, 8:30 pm in Lima
  assert.equal(localMonth(evening), '2026-01');
  assert.equal(localDate(evening), '2026-01-31');
});

test('month and day have two digits', () => {
  const noon = new Date('2026-03-05T17:00:00Z');
  assert.equal(localMonth(noon), '2026-03');
  assert.equal(localDate(noon), '2026-03-05');
});
