import test from 'node:test';
import assert from 'node:assert/strict';
import { Temporal } from '@js-temporal/polyfill';
import map from '../public/nieuwmarkt.json' with { type: 'json' };
import { forEachShadowStrip } from '../src/map.js';
import { gridConvergence, mapShadowVector, sunAt } from '../src/solar.js';

// Gemeente Amsterdam, Kernregistratie Panoramabeelden, CC BY 4.0.
// TMX7316010203-001664: local x/y metres and UTC capture times. See README for picks.
const cameras = {
  1713: [-29.90676, -60.90172, '11:28:15.040150'],
  1714: [-33.79950, -57.84380, '11:28:15.849940'],
  1715: [-37.25553, -54.34380, '11:28:16.615000'],
  1716: [-40.26274, -50.45420, '11:28:17.324960'],
  1717: [-42.73661, -46.24292, '11:28:17.984950'],
};

// Least-squares intersection of horizontal sightlines. Each unit normal (a,b)
// gives one equation a*x + b*y = d, independent of camera height and shadow model.
function locate(picks) {
  let aa = 0, ab = 0, bb = 0, ad = 0, bd = 0;
  for (const [frame, column] of picks) {
    const [x, y] = cameras[frame];
    const bearing = ((column - 2000) * 360 / 4000 + gridConvergence) * Math.PI / 180;
    const a = Math.cos(bearing), b = Math.sin(bearing);
    const d = a * x + b * y;
    aa += a * a;
    ab += a * b;
    bb += b * b;
    ad += a * d;
    bd += b * d;
  }
  const det = aa * bb - ab * ab;
  assert.ok(det > 1e-6, 'Sightlines do not constrain a position');
  return [(bb * ad - ab * bd) / det, (aa * bd - ab * ad) / det];
}

// Scan a known open stretch of road from the lit end. The first entry into
// any convex strip is the boundary of their union, not an internal roof seam.
function firstEdge(frame, point, axis, start, end) {
  const instant = Temporal.Instant.from(`2020-04-21T${cameras[frame][2]}Z`);
  const vector = mapShadowVector(sunAt(instant));
  assert.ok(vector, 'Sun below horizon');
  const fixed = point[1 - axis];
  let first = Infinity;
  function scan(...quad) {
    let low = Infinity, high = -Infinity;
    for (let i = 0, j = 6; i < 8; j = i, i += 2) {
      const a = quad[j + 1 - axis], b = quad[i + 1 - axis];
      if ((a > fixed) === (b > fixed)) continue;
      const t = (fixed - a) / (b - a);
      const hit = quad[j + axis] + t * (quad[i + axis] - quad[j + axis]);
      low = Math.min(low, hit);
      high = Math.max(high, hit);
    }
    if (high <= start || low >= end || low === high) return;
    assert.ok(low > start, 'Transect starts in shadow');
    first = Math.min(first, low);
  }
  for (const block of map.blocks) {
    forEachShadowStrip(block, vector.x * block.h, vector.y * block.h, scan);
  }
  assert.ok(Number.isFinite(first), 'No predicted edge on transect');
  return first;
}

test('panorama bearings locate the tree beside the bench near its BGT position', () => {
  const [x, y] = locate([[1715, 2968], [1716, 2725], [1717, 2599]]);
  assert.ok(map.trees.some(([u, v]) => Math.hypot(u - x, v - y) < 0.3));
});

for (const { name, picks, direction, start, end, expectedOffset } of [
  {
    name: 'turret tip', picks: [[1713, 718], [1715, 2075], [1716, 2275]],
    direction: 'north', start: -64, end: -54, expectedOffset: 1.39,
  },
  {
    name: 'road edge at kerb', picks: [[1714, 375], [1716, 2740], [1717, 2456]],
    direction: 'west', start: -44, end: -36, expectedOffset: 0.02,
  },
]) {
  test(`De Waag: ${name} on 21 April 2020`, (t) => {
    const observed = locate(picks);
    const axis = direction === 'north' ? 1 : 0;
    const edges = picks.map(([frame]) => firstEdge(frame, observed, axis, start, end));
    const predicted = edges[1];
    const error = observed[axis] - predicted;
    t.diagnostic(`Local (${observed.map((n) => n.toFixed(3)).join(', ')}), ` +
      `predicted ${axis ? 'y' : 'x'} = ${predicted.toFixed(3)}, offset = ${error.toFixed(3)} m (+${direction})`);
    // Snapshot regressions, not tolerances on real-world accuracy.
    assert.ok(Math.abs(error - expectedOffset) < 0.01);
    assert.ok(Math.max(...edges) - Math.min(...edges) < 0.01);
  });
}
