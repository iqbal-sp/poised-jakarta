// Unit tests for the pure helpers (no Worker runtime needed):  cd admin && npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { jakartaToday, addDays, weekday, mondayOf, daysBetween } from '../src/dates.js';
import { isValidDate, str, int, oneOf, HttpError, TIME } from '../src/http.js';

test('Jakarta date flips at 17:00 UTC', () => {
  assert.equal(jakartaToday(new Date('2026-12-13T16:59:00Z')), '2026-12-13');
  assert.equal(jakartaToday(new Date('2026-12-13T17:00:00Z')), '2026-12-14');
});

test('weekday is 1 = Monday … 7 = Sunday', () => {
  assert.equal(weekday('2026-12-14'), 1);
  assert.equal(weekday('2026-12-20'), 7);
  assert.equal(mondayOf('2026-12-20'), '2026-12-14');
  assert.equal(mondayOf('2026-12-14'), '2026-12-14');
});

test('date maths crosses months and years', () => {
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.deepEqual(daysBetween('2026-12-30', '2027-01-02'), ['2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02']);
});

test('validation helpers', () => {
  assert.ok(isValidDate('2026-02-28'));
  assert.ok(!isValidDate('2026-02-30'));
  assert.ok(TIME.test('19:30') && !TIME.test('24:00') && !TIME.test('9:30'));
  assert.equal(str('  Sarah  ', 'Nama', { min: 1 }), 'Sarah');
  assert.throws(() => str('', 'Nama', { min: 1 }), HttpError);
  assert.equal(int('11', 'Kuota', { min: 1, max: 50 }), 11);
  assert.throws(() => int(0, 'Kuota', { min: 1, max: 50 }), HttpError);
  assert.throws(() => oneOf('paid', 'Status', ['lunas']), HttpError);
});

import { shape } from '../src/packages.js';
test('a cancelled session gives its package credit back', () => {
  const p = { id: 1, credits: 5, valid_days: 35, cleared_used: 0, cleared_first: null, status: 'active', expires_on: null, paid_on: '2026-12-01' };
  const use = (date, extra = {}) => ({ status: 'lunas', credit_back: 0, date, session_status: 'scheduled', ...extra });
  assert.equal(shape(p, [use('2026-12-10'), use('2026-12-12')], '2026-12-15').left, 3);
  assert.equal(shape(p, [use('2026-12-10'), use('2026-12-12', { session_status: 'cancelled' })], '2026-12-15').left, 4);
});
