import assert from 'node:assert/strict';
import { Temporal } from '@js-temporal/polyfill';
import map from '../public/nieuwmarkt.json' with { type: 'json' };
import { forEachShadowStrip } from '../src/shadows.js';
import { gridConvergence, mapShadowVector, sunAt } from '../src/solar.js';

// Least-squares intersection of horizontal sightlines. Each unit normal (a,b)
// gives one equation a*x + b*y = d, independent of camera height and shadow model.
export function locate(cameras, picks) {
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
export function firstEdge(timestamp, point, axis, start, end) {
  const vector = mapShadowVector(sunAt(Temporal.Instant.from(timestamp)));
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
