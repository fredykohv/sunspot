import test from 'node:test';
import assert from 'node:assert/strict';
import { readShareHash, shareHash } from '../src/share.js';
import { localDay } from '../src/solar.js';

const bounds = { width: 600, height: 460 };
const dates = { min: '2000-01-01', max: '2099-12-31' };
const read = (hash) => readShareHash(hash, bounds, dates);
const view = {
  date: '2026-06-21', elapsed: 1020, centerX: -10, centerY: -15, zoom: 3,
  spot: { x: -10, y: -15 }, visitMinutes: 30,
};

test('v1 links default to a 30-minute visit with or without a pin', () => {
  assert.deepEqual(read('#v1/2026-06-21/1020/-10/-15/3/-10/-15'), view);
  assert.deepEqual(read('#v1/2026-06-21/1020/-10/-15/3'), { ...view, spot: null });
});

test('shared views keep visit duration and exact local coordinates, or no selection', () => {
  for (const visitMinutes of [15, 30, 60]) {
    for (const spot of [null, { x: 0, y: 0 }, { x: -9.99999999999999, y: 1e-12 }]) {
      const state = { ...view, centerY: 15.123456, zoom: 2.8645, spot, visitMinutes };
      assert.deepEqual(read(shareHash(state)), state);
    }
  }
});

test('reject missing, unsupported or noncanonical visit durations with the whole view', () => {
  for (const pin of ['', '/-10/-15']) {
    const hash = `#v2/2026-06-21/1190/-10/-15/3${pin}`;
    for (const suffix of ['', '/', '/0', '/-15', '/20', '/015', '/30.0', '/60min', '/60/15']) {
      assert.equal(read(hash + suffix), null, hash + suffix);
    }
  }
});

test('elapsed minutes preserve spring midnight bounds and both autumn 02:30 instants', () => {
  for (const [date, elapsed, time, offset] of [
    ['2026-03-29', 0, '00:00', '+01:00'],
    ['2026-03-29', 120, '03:00', '+02:00'],
    ['2026-03-29', 1375, '23:55', '+02:00'],
    ['2026-10-25', 150, '02:30', '+02:00'],
    ['2026-10-25', 210, '02:30', '+01:00'],
    ['2026-10-25', 1495, '23:55', '+01:00'],
  ]) {
    const restored = read(shareHash({ ...view, date, elapsed }));
    const local = localDay(restored.date).at(restored.elapsed);
    assert.equal(local.toPlainTime().toString({ smallestUnit: 'minute' }), time);
    assert.equal(local.offset, offset);
  }
});

test('reject invalid links as a whole rather than displaying a different estimate', () => {
  for (const hash of [
    '', '#v3/2026-06-21/0/0/0/1/30', '#v1/2026-06-21/0/0/0/1/3', '#v1/2026-06-21/0/0/0/1/3/4/5',
    '#v1/2026-06-21//0/0/1', '#v1/2026-06-21/0/0/0/1/1x/2', '#v1/2026-06-21/0/0/0/1/0/%',
  ]) assert.equal(read(hash), null, hash);
  for (const invalid of [
    { date: '1999-12-31' }, { date: '2100-01-01' }, { date: '2026-02-29' },
    { date: '2026-03-29', elapsed: 1380 }, { date: '2026-10-25', elapsed: 1500 },
    { elapsed: -5 }, { elapsed: 1 }, { elapsed: 1440 }, { centerX: 301 }, { centerY: -231 },
    { zoom: 0.9 }, { zoom: 8.1 }, { zoom: NaN }, { spot: { x: Infinity, y: 0 } },
    { spot: { x: 1, y: 231 } }, { spot: { x: -301, y: 1 } },
  ]) assert.equal(read(shareHash({ ...view, ...invalid })), null, shareHash({ ...view, ...invalid }));
});
