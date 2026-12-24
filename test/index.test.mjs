import test from 'node:test';
import assert from 'node:assert/strict';
import { defineAdmissionPolicy as policy } from '../dist/index.js';
const r = {
  now: 100,
  ticket: { from: 100, until: 200 },
  history: [],
  area: 'A',
};
const evalWith = (opts = {}, input = {}) =>
  policy(opts).evaluate({ ...r, ...input });
const history = [
  { type: 'in', at: 50 },
  { type: 'out', at: 75 },
];
test('end is exclusive', () => {
  assert.ok(evalWith().allowed);
  assert.equal(evalWith({}, { now: 200 }).reason, 'EXPIRED');
});
test('grace periods', () => {
  assert.ok(evalWith({ earlyMs: 1 }, { now: 99 }).allowed);
  assert.ok(evalWith({ lateMs: 1 }, { now: 200 }).allowed);
});
test('entry guard', () =>
  assert.equal(
    evalWith({}, { history: history.slice(0, 1) }).reason,
    'ALREADY_INSIDE',
  ));
test('missing capacity reading', () =>
  assert.equal(evalWith({ capacity: 2 }).reason, 'UNKNOWN_CAPACITY'));
test('whole party admission', () => {
  assert.ok(evalWith({ capacity: 4 }, { occupancy: 2, partySize: 2 }).allowed);
  assert.equal(
    evalWith({ capacity: 3 }, { occupancy: 2, partySize: 2 }).reason,
    'FULL',
  );
});
test('multiple reasons', () =>
  assert.deepEqual(
    evalWith(
      { allowReentry: false, requiresCompanion: true, requiredChecks: ['id'] },
      { history },
    ).reasons,
    ['NO_REENTRY', 'COMPANION', 'MISSING_CHECK'],
  ));
test('local midnight resets only daily counters', () => {
  const t = Date.parse('2026-12-24T15:00:00Z'),
    input = {
      history: [
        { type: 'in', at: t - 2 },
        { type: 'out', at: t - 1 },
      ],
      now: t,
      ticket: { from: t - 100, until: t + 100 },
    };
  assert.ok(
    evalWith({ maxEntriesPerDay: 1, timeZone: 'Asia/Tokyo' }, input).allowed,
  );
  assert.equal(evalWith({ maxEntriesPerDay: 1 }, input).reason, 'DAILY_LIMIT');
});
test('calendar and ticket restrictions', () =>
  assert.deepEqual(
    evalWith(
      { closedDates: ['1970-01-01'] },
      { ticket: { ...r.ticket, areas: ['B'], revoked: true } },
    ).reasons,
    ['REVOKED', 'AREA', 'CLOSED'],
  ));
test('malformed history', () =>
  assert.equal(
    evalWith({}, { history: history.slice(1) }).reason,
    'INVALID_HISTORY',
  ));
test('nonexistent holiday', () =>
  assert.throws(() => policy({ closedDates: ['2025-02-29'] })));
test('negative count', () =>
  assert.throws(() => evalWith({ capacity: 5 }, { occupancy: -1 })));
test('custom rules cannot erase other denials', () => {
  const x = evalWith(
    { capacity: 0, rules: { a: () => true, quietHours: () => false } },
    { occupancy: 0 },
  );
  assert.deepEqual(x.failedRules, ['quietHours']);
  assert.deepEqual(x.reasons, ['FULL', 'CUSTOM_RULE']);
});
test('unknown return never passes', () =>
  assert.equal(evalWith({ rules: { x: () => undefined } }).allowed, false));
