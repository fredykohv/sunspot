import test from 'node:test';
import assert from 'node:assert/strict';
import data from '../public/nieuwmarkt.json' with { type: 'json' };
import { daylightSamples, localDay, remainingSunMinutes, spotStatus, sunAt, sunnyVisitStarts, visitStatus } from '../src/solar.js';
import { prepareBlock, sunlightAt } from '../src/shadows.js';
import { timeScale } from '../src/timeline.js';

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

test('remaining sun at the shared pin excludes past sunlight and gaps between intervals', () => {
  const daylight = daylightSamples(localDay('2026-06-21'));
  const { intervals, minutes } = sunlightAt(blocks, { x: -10, y: -15 }, daylight);
  for (const [elapsed, remaining] of [
    [0, minutes], [475, minutes], [495, 720], [510, 720], [1020, 210],
    [1210, 20], [1215, 15], [1220, 15], [1230, 5], [1235, 0], [1435, 0],
  ]) {
    assert.equal(remainingSunMinutes(intervals, elapsed), remaining, `at minute ${elapsed}`);
  }
});

test('remaining sun uses elapsed minutes at Amsterdam noon on clock-change days', () => {
  for (const [date, remaining] of [['2026-03-29', 415], ['2026-10-25', 260]]) {
    const day = localDay(date);
    const { intervals } = sunlightAt(blocks, { x: -10, y: -15 }, daylightSamples(day));
    assert.equal(remainingSunMinutes(intervals, day.elapsed(12, 0)), remaining);
  }
});

test('a sunny visit must fit in one interval at or after the selected time', () => {
  const day = localDay('2026-06-21');
  const { intervals } = sunlightAt(blocks, { x: -10, y: -15 }, daylightSamples(day));
  for (const [elapsed, short, standard, long] of [
    [0, 475, 510, 510], [475, 475, 510, 510], [480, 480, 510, 510],
    [485, 510, 510, 510], [495, 510, 510, 510], [510, 510, 510, 510],
    [1155, 1155, 1155, 1155], [1160, 1160, 1160, undefined],
    [1185, 1185, 1185, undefined], [1190, 1190, undefined, undefined],
    [1200, 1200, undefined, undefined], [1205, 1220, undefined, undefined],
    [1215, 1220, undefined, undefined], [1220, 1220, undefined, undefined],
    [1225, undefined, undefined, undefined], [1435, undefined, undefined, undefined],
  ]) {
    for (const [minutes, start] of [[15, short], [30, standard], [60, long]]) {
      assert.equal(sunnyVisitStarts(intervals, elapsed, minutes).first, start, `${minutes} min at minute ${elapsed}`);
    }
  }
  assert.equal(remainingSunMinutes(intervals, 1190), 40);
  assert.deepEqual(sunnyVisitStarts([], 0, 15), { first: undefined, latest: undefined });
});

test('latest start skips short intervals, accepts exact fits and expires after the last fit', () => {
  const day = localDay('2026-06-21');
  const { intervals } = sunlightAt(blocks, { x: -10, y: -15 }, daylightSamples(day));
  for (const [minutes, latest, label] of [[15, 1220, '20:20'], [30, 1185, '19:45'], [60, 1155, '19:15']]) {
    const visit = visitStatus(day, intervals, 1020, minutes);
    assert.equal(visit.latestStart, `Latest start: ${label} CEST`);
    assert.equal(visit.latestTarget, latest);
    const atLatest = visitStatus(day, intervals, latest, minutes);
    assert.equal(atLatest.latestStart, visit.latestStart);
    assert.equal(atLatest.latestTarget, undefined);
    assert.deepEqual(sunnyVisitStarts(intervals, latest, minutes), { first: latest, latest });
    assert.deepEqual(sunnyVisitStarts(intervals, latest + 5, minutes), { first: undefined, latest: undefined });
  }
});

test('visit ranges end after the chosen duration and jump only to a later start', () => {
  const day = localDay('2026-06-21');
  const { intervals } = sunlightAt(blocks, { x: -10, y: -15 }, daylightSamples(day));
  for (const [elapsed, minutes, expected] of [
    [475, 15, { text: 'Sunny visit: 07:55–08:10 CEST', latestStart: 'Latest start: 20:20 CEST', latestTarget: 1220 }],
    [475, 30, { text: 'Go to 08:30–09:00 CEST', target: 510, latestStart: 'Latest start: 19:45 CEST', latestTarget: 1185 }],
    [475, 60, { text: 'Go to 08:30–09:30 CEST', target: 510, latestStart: 'Latest start: 19:15 CEST', latestTarget: 1155 }],
    [510, 60, { text: 'Sunny visit: 08:30–09:30 CEST', latestStart: 'Latest start: 19:15 CEST', latestTarget: 1155 }],
    [1185, 30, { text: 'Sunny visit: 19:45–20:15 CEST', latestStart: 'Latest start: 19:45 CEST' }],
    [1185, 60, { text: '30 min instead: 19:45–20:15 CEST' }],
    [1190, 15, { text: 'Sunny visit: 19:50–20:05 CEST', latestStart: 'Latest start: 20:20 CEST', latestTarget: 1220 }],
    [1190, 30, { text: '15 min instead: 19:50–20:05 CEST' }],
    [1190, 60, { text: '15 min instead: 19:50–20:05 CEST' }],
    [1205, 60, { text: '15 min instead: 20:20–20:35 CEST' }],
    [1215, 15, { text: 'Go to 20:20–20:35 CEST', target: 1220, latestStart: 'Latest start: 20:20 CEST', latestTarget: 1220 }],
    [1225, 60, { text: 'No 60 min stretch of sun left' }],
    [1225, 15, { text: 'No 15 min stretch of sun left' }],
  ]) {
    assert.deepEqual(visitStatus(day, intervals, elapsed, minutes), expected);
  }
});

test('a later half-hour beats an immediate quarter-hour when an hour cannot fit', () => {
  const day = localDay('2026-12-21');
  const intervals = [{ start: 600, end: 615 }, { start: 620, end: 650 }, { start: 655, end: 700 }];
  assert.deepEqual(visitStatus(day, intervals, 600, 60), { text: '30 min instead: 10:20–10:50 CET' });
  assert.deepEqual(visitStatus(day, intervals, 600, 30), {
    text: 'Go to 10:20–10:50 CET', target: 620, latestStart: 'Latest start: 11:10 CET', latestTarget: 670,
  });
});

test('the half-hour starts and ends in elapsed minutes on short and long Amsterdam days', () => {
  for (const [date, first, latest, range, label] of [
    ['2026-03-29', 580, 1045, '10:40–11:10 CEST', '18:25 CEST'],
    ['2026-10-25', 650, 1010, '09:50–10:20 CET', '15:50 CET'],
  ]) {
    const day = localDay(date);
    const { intervals } = sunlightAt(blocks, { x: -10, y: -15 }, daylightSamples(day));
    assert.deepEqual(visitStatus(day, intervals, 0, 30), {
      text: `Go to ${range}`, target: first, latestStart: `Latest start: ${label}`, latestTarget: latest,
    });
    assert.deepEqual(sunnyVisitStarts(intervals, latest), { first: latest, latest });
    assert.equal(sunnyVisitStarts(intervals, latest + 5).latest, undefined);
  }
});

test('a range across a clock change labels both offsets for the same elapsed duration', () => {
  for (const [date, start, range, label] of [
    ['2026-03-29', 115, '01:55 CET–03:10 CEST', '01:55 CET'],
    ['2026-10-25', 175, '02:55 CEST–02:10 CET', '02:55 CEST'],
  ]) {
    const intervals = [{ start, end: start + 15 }];
    assert.deepEqual(visitStatus(localDay(date), intervals, start, 15), {
      text: `Sunny visit: ${range}`, latestStart: `Latest start: ${label}`,
    });
  }
});

test('the spot band preserves the five-minute gap and distinguishes shade from no ground selection', () => {
  const day = localDay('2026-06-21');
  const { intervals } = sunlightAt(blocks, { x: -10, y: -15 }, daylightSamples(day));
  const scale = timeScale(day);
  const bars = scale.spotSegments(intervals);
  assert.equal(bars.length, 3);
  const gap = bars[2].left - (bars[1].left + bars[1].width);
  assert.ok(Math.abs(gap * 1435 / 100 - 5) < 1e-9);
  assert.deepEqual(scale.spotSegments([]), []);
  assert.equal(scale.spotSegments(undefined), undefined);
});

test('spot band edges align with elapsed slider minutes on both clock-change days', () => {
  for (const [date, last, start, end] of [
    ['2026-03-29', 1375, 580, 1075],
    ['2026-10-25', 1495, 650, 1040],
  ]) {
    const day = localDay(date);
    const { intervals } = sunlightAt(blocks, { x: -10, y: -15 }, daylightSamples(day));
    const scale = timeScale(day);
    const [bar] = scale.spotSegments(intervals);
    assert.equal(scale.percent(last), 100);
    assert.ok(Math.abs(bar.left * last / 100 - start) < 1e-9);
    assert.ok(Math.abs((bar.left + bar.width) * last / 100 - end) < 1e-9);
    assert.equal(spotStatus(day, intervals, start - 5, false).activeIndex, -1);
    assert.equal(spotStatus(day, intervals, start, false).activeIndex, 0);
    assert.equal(spotStatus(day, intervals, end, false).activeIndex, -1);
  }
});

test('the shared spot changes at the start and exclusive end of each sun interval', () => {
  const day = localDay('2026-06-21');
  const { intervals } = sunlightAt(blocks, { x: -10, y: -15 }, daylightSamples(day));
  for (const [elapsed, text, activeIndex, nextChange] of [
    [0, 'Night · Sun at 07:55 CEST', -1, 475],
    [470, 'Shade until 07:55 CEST', -1, 475],
    [475, 'Direct sun until 08:15 CEST', 0, 495],
    [495, 'Shade until 08:30 CEST', -1, 510],
    [510, 'Direct sun until 20:15 CEST', 1, 1215],
    [1210, 'Direct sun until 20:15 CEST', 1, 1215],
    [1215, 'Shade until 20:20 CEST', -1, 1220],
    [1220, 'Direct sun until 20:35 CEST', 2, 1235],
    [1235, 'Shade · Sun ended at 20:35', -1],
    [1435, 'Night · Sun ended at 20:35', -1],
  ]) {
    const night = sunAt(day.at(elapsed)).altitude <= 0;
    const status = spotStatus(day, intervals, elapsed, night);
    assert.equal(status.text, text);
    assert.equal(status.activeIndex, activeIndex);
    assert.equal(status.nextChange, nextChange, `at minute ${elapsed}`);
  }
});

test('time until the next change stops at the first gap, not the last sun of the day', () => {
  const day = localDay('2026-06-21');
  const { intervals } = sunlightAt(blocks, { x: -10, y: -15 }, daylightSamples(day));
  for (const [elapsed, until] of [
    [0, '7 h 55 min until sun'], [475, '20 min until shade'], [1020, '3 h 15 min until shade'],
    [1210, '5 min until shade'], [1215, '5 min until sun'], [1220, '15 min until shade'],
    [1235, undefined], [1435, undefined],
  ]) {
    const night = sunAt(day.at(elapsed)).altitude <= 0;
    assert.equal(spotStatus(day, intervals, elapsed, night).until, until, `at minute ${elapsed}`);
  }
});

test('an interval ending at midnight has no jump or duration into the next day', () => {
  const day = localDay('2026-10-25');
  const intervals = [{ start: 1490, end: day.minutes }];
  assert.equal(spotStatus(day, intervals, 1485, false).nextChange, 1490);
  const status = spotStatus(day, intervals, 1490, false);
  assert.equal(status.nextChange, undefined);
  assert.equal(status.until, undefined);
});

test('ground beside De Waag can stay shaded all winter day', () => {
  const day = localDay('2026-12-21');
  const result = sunlightAt(blocks, { x: -36, y: -46 }, daylightSamples(day));
  assert.deepEqual(result, { minutes: 0, intervals: [] });
  assert.equal(remainingSunMinutes(result.intervals, 720), 0);
  assert.deepEqual(spotStatus(day, result.intervals, 720, false), { text: 'In shade all day', activeIndex: -1 });
  assert.deepEqual(spotStatus(day, result.intervals, 0, true), { text: 'Night · No sun all day', activeIndex: -1 });
});

test('the first sun uses the offset at the change and the elapsed wait across clock changes', () => {
  for (const [date, expected, nextChange, until] of [
    ['2026-03-29', 'Night · Sun at 10:40 CEST', 580, '9 h 40 min until sun'],
    ['2026-10-25', 'Night · Sun at 09:50 CET', 650, '10 h 50 min until sun'],
  ]) {
    const day = localDay(date);
    const { intervals } = sunlightAt(blocks, { x: -10, y: -15 }, daylightSamples(day));
    assert.deepEqual(spotStatus(day, intervals, 0, true), { text: expected, activeIndex: -1, nextChange, until });
  }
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
