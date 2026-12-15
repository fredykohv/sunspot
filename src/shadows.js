import { step } from './solar.js';

export function prepareBlock({ h, rings }) {
  const xs = rings[0].map(([x]) => x);
  const ys = rings[0].map(([, y]) => y);
  return { h, rings, left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...ys), bottom: Math.max(...ys) };
}

export function overlaps(block, dx, dy, left, top, right, bottom) {
  return block.right + Math.max(dx, 0) >= left && block.left + Math.min(dx, 0) <= right &&
    block.bottom + Math.max(dy, 0) >= top && block.top + Math.min(dy, 0) <= bottom;
}

export function forEachShadowStrip(block, dx, dy, visit) {
  // Every shadow point outside the footprint crosses an edge in the sweep.
  // Wind the strips alike so overlaps form a union, including inside courtyards.
  for (const ring of block.rings) {
    let [x, y] = ring.at(-1);
    for (const [u, v] of ring) {
      if ((u - x) * dy > (v - y) * dx) {
        visit(x, y, u, v, u + dx, v + dy, x + dx, y + dy);
      } else {
        visit(x, y, x + dx, y + dy, u + dx, v + dy, u, v);
      }
      x = u;
      y = v;
    }
  }
}

// The map's strips are parallelograms with positive winding. Test both pairs
// of opposite sides, ignoring zero-area strips just as the canvas does.
function shaded(blocks, { x, y }, vector) {
  let hit = false;
  function check(ax, ay, bx, by, cx, cy, dx, dy) {
    const area = (bx - ax) * (dy - ay) - (by - ay) * (dx - ax);
    const u = (x - ax) * (dy - ay) - (y - ay) * (dx - ax);
    const v = (bx - ax) * (y - ay) - (by - ay) * (x - ax);
    if (area > 0 && u >= 0 && u <= area && v >= 0 && v <= area) hit = true;
  }
  for (const block of blocks) {
    const dx = vector.x * block.h;
    const dy = vector.y * block.h;
    if (!overlaps(block, dx, dy, x, y, x, y)) continue;
    forEachShadowStrip(block, dx, dy, check);
    if (hit) return true;
  }
  return false;
}

export function sunlightAt(blocks, spot, daylight) {
  const intervals = [];
  let minutes = 0;
  for (const { elapsed, vector } of daylight) {
    if (shaded(blocks, spot, vector)) continue;
    const last = intervals.at(-1);
    if (last?.end === elapsed) last.end += step;
    else intervals.push({ start: elapsed, end: elapsed + step });
    minutes += step;
  }
  return { minutes, intervals };
}
