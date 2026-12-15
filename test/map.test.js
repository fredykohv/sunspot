import test from 'node:test';
import assert from 'node:assert/strict';
import { pinTarget } from '../src/map.js';

const viewport = { left: 0, top: 60, right: 390, bottom: 844 };
const legend = { left: 12, top: 72, right: 252, bottom: 317 };
const chart = { left: 10, top: 539, right: 380, bottom: 818 };

test('a pin near the north edge can move beside the legend instead of behind it', () => {
  const reach = { ...viewport, bottom: 150 };
  const point = pinTarget({ x: 195, y: 428 }, viewport, reach, [legend, chart]);
  assert.ok(point.x >= legend.right + 11 && point.x <= viewport.right - 11);
  assert.equal(point.y, reach.bottom);
});

test('the ring fits between panels even when neither axis alone can clear the pin', () => {
  const navigation = { left: 276, top: 72, right: 378, bottom: 317 };
  const shortChart = { ...chart, top: 300 };
  const point = pinTarget({ x: 195, y: 310 }, viewport, viewport, [legend, navigation, shortChart]);
  assert.ok(point.x >= legend.right + 11 && point.x <= navigation.left - 11);
  assert.ok(point.y <= shortChart.top - 11 && point.y >= viewport.top + 11);
});

test('at minimum zoom a fixed axis stays fixed even when the chart cannot be avoided', () => {
  const reach = { left: 120, right: 280, top: 700, bottom: 700 };
  const point = pinTarget({ x: 195, y: 428 }, viewport, reach, [legend, chart]);
  assert.deepEqual(point, { x: 195, y: 700 });
});
