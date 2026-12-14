import test from 'node:test';
import assert from 'node:assert/strict';
import map from '../public/nieuwmarkt.json' with { type: 'json' };
import { firstEdge, locate } from '../test-support/panorama.js';

// Gemeente Amsterdam, Kernregistratie Panoramabeelden, CC BY 4.0.
// TMX7316010203-001664: local x/y metres and UTC capture times. See README for picks.
const cameras = {
  1713: [-29.90676, -60.90172, '11:28:15.040150'],
  1714: [-33.79950, -57.84380, '11:28:15.849940'],
  1715: [-37.25553, -54.34380, '11:28:16.615000'],
  1716: [-40.26274, -50.45420, '11:28:17.324960'],
  1717: [-42.73661, -46.24292, '11:28:17.984950'],
};

test('panorama bearings locate the tree beside the bench near its BGT position', () => {
  const [x, y] = locate(cameras, [[1715, 2968], [1716, 2725], [1717, 2599]]);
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
    const observed = locate(cameras, picks);
    const axis = direction === 'north' ? 1 : 0;
    const edges = picks.map(([frame]) =>
      firstEdge(`2020-04-21T${cameras[frame][2]}Z`, observed, axis, start, end));
    const predicted = edges[1];
    const error = observed[axis] - predicted;
    t.diagnostic(`Local (${observed.map((n) => n.toFixed(3)).join(', ')}), ` +
      `predicted ${axis ? 'y' : 'x'} = ${predicted.toFixed(3)}, offset = ${error.toFixed(3)} m (+${direction})`);
    // Snapshot regressions, not tolerances on real-world accuracy.
    assert.ok(Math.abs(error - expectedOffset) < 0.01);
    assert.ok(Math.max(...edges) - Math.min(...edges) < 0.01);
  });
}
