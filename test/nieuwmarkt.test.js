import test from 'node:test';
import assert from 'node:assert/strict';
import map from '../public/nieuwmarkt.json' with { type: 'json' };
import { firstEdge, locate } from '../test-support/panorama.js';

// Gemeente Amsterdam, Kernregistratie Panoramabeelden, CC BY 4.0.
// recording_2025-06-17_08-04-10: local x/y metres and UTC timestamps. See README.
const cameras = {
  3646: [3.13809, -7.19546, '2025-06-17T09:01:36Z'],
  3647: [5.03909, -11.82546, '2025-06-17T09:01:37Z'],
  3648: [6.93209, -16.42746, '2025-06-17T09:01:38Z'],
  3649: [8.74609, -21.08646, '2025-06-17T09:01:39Z'],
};

test('Nieuwmarkt: June bearings locate the kerb joint and nearby tree', () => {
  const [x, y] = locate(cameras, [[3646, 1967], [3647, 1625], [3648, 818], [3649, 502]]);
  // Interpolate the BGT west road edge at the joint's northing.
  const [x0, y0] = [3.51, -16.84], [x1, y1] = [-6.28, 8.80];
  assert.ok(y0 < y && y < y1);
  const kerbX = x0 + (y - y0) * (x1 - x0) / (y1 - y0);
  assert.ok(Math.abs(x - kerbX) < 0.2);
  const [tx, ty] = locate(cameras, [[3646, 1404], [3647, 965], [3648, 683], [3649, 542]]);
  assert.ok(map.trees.some(([u, v]) => Math.hypot(u - tx, v - ty) < 0.2));
});

test('Nieuwmarkt: west shadow corner south of the speed hump on 17 June 2025', (t) => {
  const picks = [[3646, 2008], [3647, 1664], [3648, 725], [3649, 450]];
  const observed = locate(cameras, picks);
  const westEdge = (frame, point) => firstEdge(cameras[frame][2], point, 0, 3, 7);
  const edges = picks.map(([frame]) => westEdge(frame, observed));
  const predicted = edges[1];
  const offset = predicted - observed[0];
  t.diagnostic(`Local (${observed.map((n) => n.toFixed(3)).join(', ')}), ` +
    `predicted x = ${predicted.toFixed(3)}, offset = ${offset.toFixed(3)} m (+east)`);
  assert.ok(Math.abs(offset - 1.70) < 0.01);
  assert.ok(Math.max(...edges) - Math.min(...edges) < 0.01);

  // Re-scan at each perturbed northing, not just at the nominal corner.
  const offsets = [];
  for (let mask = 0; mask < 2 ** picks.length; mask++) {
    const shifted = picks.map(([frame, u], i) => [frame, u + (mask & (1 << i) ? 20 : -20)]);
    const point = locate(cameras, shifted);
    offsets.push(westEdge(3647, point) - point[0]);
  }
  t.diagnostic(`±20 px: ${Math.min(...offsets).toFixed(2)} to ${Math.max(...offsets).toFixed(2)} m east`);
  assert.ok(Math.min(...offsets) > 0, 'Predicted edge should remain east of the observed corner');
});
