import test from 'node:test';
import assert from 'node:assert/strict';
import data from '../public/nieuwmarkt.json' with { type: 'json' };
import { daylightSamples, localDay } from '../src/solar.js';
import { prepareBlock, sunlightAt } from '../src/shadows.js';

const blocks = data.blocks.map(prepareBlock);

test('a diagonal shadow covers only the swept part of its bounds', () => {
  const block = prepareBlock({ h: 2, rings: [[[0, 0], [1, 0], [1, 1], [0, 1]]] });
  const daylight = [{ elapsed: 600, vector: { x: -2, y: 2 } }];
  assert.deepEqual(sunlightAt([block], { x: -3, y: 3.5 }, daylight), { minutes: 0, intervals: [] });
  assert.deepEqual(sunlightAt([block], { x: -3, y: 1 }, daylight), {
    minutes: 5, intervals: [{ start: 600, end: 605 }],
  });
});

test('Nieuwmarkt: count each lit step once and keep a five-minute shadow gap', () => {
  const daylight = daylightSamples(localDay('2026-06-21'));
  assert.deepEqual(sunlightAt(blocks, { x: -10, y: -15 }, daylight), {
    minutes: 740,
    intervals: [{ start: 475, end: 495 }, { start: 510, end: 1215 }, { start: 1220, end: 1235 }],
  });
});

test('ground beside De Waag can stay shaded all winter day', () => {
  const daylight = daylightSamples(localDay('2026-12-21'));
  assert.deepEqual(sunlightAt(blocks, { x: -36, y: -46 }, daylight), { minutes: 0, intervals: [] });
});

test('unobstructed daylight follows Amsterdam clock changes and excludes night', () => {
  for (const [date, start, end, minutes] of [
    ['2026-03-29', [7, 25], [20, 10], 765],
    ['2026-10-25', [7, 30], [17, 25], 595],
  ]) {
    const day = localDay(date);
    assert.deepEqual(sunlightAt([], { x: 0, y: 0 }, daylightSamples(day)), {
      minutes, intervals: [{ start: day.elapsed(...start), end: day.elapsed(...end) }],
    });
  }
});
