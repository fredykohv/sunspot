import test from 'node:test';
import assert from 'node:assert/strict';
import { amsterdamNow, clock, localDay, shadowVector, sunAt, zoneLabel } from '../src/solar.js';

function near(actual, expected, tolerance = 1e-9) {
  assert.ok(Math.abs(actual - expected) < tolerance, `${actual} not near ${expected}`);
}

test('10 m block: morning shadow west, noon north, late afternoon east', () => {
  for (const [azimuth, altitude, x, y] of [[90, 45, -10, 0], [180, 45, 0, -10], [270, 30, 17.320508, 0]]) {
    const vector = shadowVector({ altitude, azimuth });
    near(vector.x * 10, x, 0.00001);
    near(vector.y * 10, y, 0.00001);
  }
});

test('Amsterdam solar position matches USNO tables (degrees east of north)', () => {
  for (const [date, hour, altitude, azimuth] of [
    ['2026-06-21', 9, 30.1, 89.9],
    ['2026-06-21', 17, 42.8, 251.8],
    ['2026-12-21', 12, 13.8, 170.9],
  ]) {
    const day = localDay(date);
    const sun = sunAt(day.at(day.elapsed(hour, 0)));
    near(sun.altitude, altitude, 0.1);
    near(sun.azimuth, azimuth, 0.1);
  }
});

test('night has no direct light or projected shadows', () => {
  assert.equal(shadowVector(sunAt(localDay('2026-06-21').at(0))), null);
  assert.equal(shadowVector({ altitude: 0, azimuth: 90 }), null);
});

test('Amsterdam skips the spring gap and distinguishes both autumn 02:30 instants', () => {
  const spring = localDay('2026-03-29');
  assert.equal(spring.minutes, 1380);
  assert.equal(spring.at(120).hour, 3);
  assert.equal(spring.at(spring.elapsed(2, 30)).hour, 3);
  const autumn = localDay('2026-10-25');
  assert.equal(autumn.minutes, 1500);
  assert.equal(autumn.at(150).hour, 2);
  assert.equal(autumn.at(210).hour, 2);
  assert.equal(autumn.at(150).offset, '+02:00');
  assert.equal(autumn.at(210).offset, '+01:00');
});

test('Now rounds down on the Amsterdam date, including across midnight', () => {
  assert.deepEqual(amsterdamNow(Date.parse('2026-06-21T21:59:59.999Z')), { date: '2026-06-21', elapsed: 1435 });
  assert.deepEqual(amsterdamNow(Date.parse('2026-06-21T22:04:59.999Z')), { date: '2026-06-22', elapsed: 0 });
  assert.deepEqual(amsterdamNow(Date.parse('2026-06-21T22:05:00Z')), { date: '2026-06-22', elapsed: 5 });
});

test('Now follows the spring jump and keeps both occurrences of the autumn hour', () => {
  for (const [instant, elapsed, local] of [
    ['2026-03-29T00:59:59Z', 115, '01:55 CET'],
    ['2026-03-29T01:00:00Z', 120, '03:00 CEST'],
    ['2026-10-25T00:34:00Z', 150, '02:30 CEST'],
    ['2026-10-25T01:34:00Z', 210, '02:30 CET'],
  ]) {
    const now = amsterdamNow(Date.parse(instant));
    assert.equal(now.elapsed, elapsed);
    const time = localDay(now.date).at(now.elapsed);
    assert.equal(`${clock(time)} ${zoneLabel(time)}`, local);
  }
});
