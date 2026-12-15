import { mapShadowVector } from './solar.js';
import { forEachShadowStrip, overlaps, prepareBlock, sunlightAt } from './shadows.js';

// Selected BGT labels, in local metres with clockwise screen angles.
const labels = [
  ['Nieuwmarkt', -26, -4, 0, 'square'],
  ['De Waag', -25, -37, 0, 'landmark'],
  ['Oude Kerk', -191, -209, 0, 'landmark'],
  ['Geldersekade', -2, -108, -73, 'water'],
  ['Kloveniersburgwal', -92, 107, -60, 'water'],
  ['Recht Boomssloot', 137, -17, 43, 'water'],
  ['Oudezijds Achterburgwal', -163, -47, -56, 'water'],
  ['Oudezijds Voorburgwal', -219, -63, -55, 'water'],
  ['Oudeschans', 201, 101, -35, 'water'],
  ['Waalseilandsgracht', 167, -198, 68, 'water'],
  ['Krom Boomssloot', 93, 104, -76, 'water'],
  ['Zeedijk', -35, -108, -79],
  ['Monnikenstraat', -79, -82, 21],
  ['Barndesteeg', -115, 13, 29],
  ['Bloedstraat', -91, -49, 19],
  ['Sint Antoniesbreestraat', -17, 82, 86],
  ['Koestraat', -156, 45, 29],
  ['Koningsstraat', 73, 2, 43],
  ['Keizersstraat', 57, 58, 41],
  ['Nieuwe Ridderstraat', 112, -91, 43],
  ['Nieuwe Jonkerstraat', 100, -132, 42],
  ['Binnen Bantammerstraat', 111, -147, 35],
  ['Lastageweg', 128, -90, -47],
  ['Oude Waal', 199, -81, 43],
  ['Korte Dijkstraat', 80, 189, 54],
  ['Nieuwe Hoogstraat', -66, 189, 24],
  ['Oude Hoogstraat', -196, 133, 23],
  ['Sint Annenstraat', -226, -129, 24],
  ['Korte Koningsstraat', 155, 77, 43],
  ['Korte Keizersstraat', 144, 135, 43],
  ['Zakslootje', 105, 6, 39],
  ['Kleersloot', 64, 101, 68],
  ['Dijkstraat', 38, 97, 70],
  ['Molensteeg', -59, -126, 23],
];

function polygons(features) {
  const path = new Path2D();
  for (const rings of features) {
    for (const ring of rings) {
      path.moveTo(...ring[0]);
      for (let i = 1; i < ring.length; i++) path.lineTo(...ring[i]);
      path.closePath();
    }
  }
  return path;
}

function drawShadow(ctx, block, dx, dy) {
  ctx.beginPath();
  forEachShadowStrip(block, dx, dy, (x1, y1, x2, y2, x3, y3, x4, y4) => {
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.lineTo(x3, y3);
    ctx.lineTo(x4, y4);
    ctx.closePath();
  });
  ctx.fill();
}

function drawLabels(ctx, scale) {
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  const occupied = [];
  for (const [name, x, y, angle, kind] of labels) {
    const square = kind === 'square';
    const water = kind === 'water';
    const size = square ? 16 : kind === 'landmark' ? 13 : 12;
    ctx.font = `${water ? 'italic ' : ''}${square ? 800 : kind === 'landmark' ? 700 : 550} ${size}px "DM Sans Variable", sans-serif`;
    const rotation = angle * Math.PI / 180;
    const textWidth = ctx.measureText(name).width;
    const w = (Math.abs(Math.cos(rotation)) * textWidth + 22) / 2;
    const h = (Math.abs(Math.sin(rotation)) * textWidth + 22) / 2;
    if (occupied.some((b) => Math.abs(x - b.x) * scale < w + b.w && Math.abs(y - b.y) * scale < h + b.h)) continue;
    occupied.push({ x, y, w, h });
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rotation);
    ctx.scale(1 / scale, 1 / scale);
    ctx.strokeStyle = 'rgba(255,255,249,.92)';
    ctx.lineWidth = square ? 4 : 3;
    ctx.strokeText(name, 0, 0);
    ctx.fillStyle = water ? '#35637c' : kind ? '#293239' : '#54575a';
    ctx.fillText(name, 0, 0);
    ctx.restore();
  }
}

const clamp = (n, min, max) => Math.min(max, Math.max(min, n));
export const maxZoom = 8;
const pinRadius = 11; // 18px ring plus its white outline.

function unobstructed(x, y, panels, gap) {
  return panels.every(({ left, right, top, bottom }) =>
    x <= left - gap || x >= right + gap || y <= top - gap || y >= bottom + gap);
}

export function pinTarget(preferred, viewport, reach, panels) {
  // Allow a little extra space when possible; fit as much of the pin as we can at the edges.
  for (const gap of [16, pinRadius, 6, 0]) {
    const fitX = (x) => clamp(clamp(x, viewport.left + gap, viewport.right - gap), reach.left, reach.right);
    const fitY = (y) => clamp(clamp(y, viewport.top + gap, viewport.bottom - gap), reach.top, reach.bottom);
    // The nearest free point on each axis is either the target or a panel edge.
    const xs = [preferred.x, ...panels.flatMap((p) => [p.left - gap, p.right + gap])].map(fitX);
    const ys = [preferred.y, ...panels.flatMap((p) => [p.top - gap, p.bottom + gap])].map(fitY);
    let best;
    let distance = Infinity;
    for (const x of xs) {
      for (const y of ys) {
        if (!unobstructed(x, y, panels, gap)) continue;
        const d = Math.hypot(x - preferred.x, y - preferred.y);
        if (d < distance) {
          best = { x, y };
          distance = d;
        }
      }
    }
    if (best) return best;
  }
  return { x: clamp(preferred.x, reach.left, reach.right), y: clamp(preferred.y, reach.top, reach.bottom) };
}

export function createMap(data, onSpotChange) {
  const map = document.getElementById('map');
  const legend = document.querySelector('.legend');
  const controls = document.querySelector('.controls');
  const overlays = document.querySelectorAll('main .panel, #scale, .credit, #status');
  const pin = document.getElementById('pin');
  const target = document.getElementById('target');
  const scaleBar = document.getElementById('scale');
  const [ground, shadows, buildings] = [...map.querySelectorAll('canvas')].map((c) => c.getContext('2d'));
  const blocks = data.blocks.map(prepareBlock);
  const roads = polygons(data.roads);
  const water = polygons(data.water);
  const roofs = polygons(blocks.map((b) => b.rings));
  const trees = new Path2D();
  for (const [x, y] of data.trees) {
    trees.moveTo(x + 1.8, y);
    trees.arc(x, y, 1.8, 0, Math.PI * 2);
  }
  let width, height, ratio, minScale, scale;
  let centerX, centerY;
  let vector;
  let spot;
  let revealSpot;
  let redraw = true;
  let frame;

  function positionPin() {
    pin.hidden = !spot;
    if (!spot) return;
    pin.style.left = `${(spot.x - centerX) * scale + width / 2}px`;
    pin.style.top = `${(spot.y - centerY) * scale + height / 2}px`;
  }

  function spotAt(x, y) {
    // Test the painted paths in local metres, independent of the recipient's viewport.
    buildings.save();
    buildings.resetTransform();
    const inside = (path) => buildings.isPointInPath(path, x, y);
    const kind = inside(roofs) ? 'Building' : inside(water) && !inside(roads) ? 'Water' : 'Ground';
    buildings.restore();
    return { x, y, kind };
  }

  function selectSpot(x, y) {
    if (redraw) {
      cancelAnimationFrame(frame);
      render();
    }
    const point = new DOMPoint(x * ratio, y * ratio);
    const local = point.matrixTransform(buildings.getTransform().inverse());
    spot = spotAt(clamp(local.x, -data.width / 2, data.width / 2), clamp(local.y, -data.height / 2, data.height / 2));
    onSpotChange();
    revealSpot = 'select';
    schedule();
  }

  function clearSpot() {
    spot = null;
    positionPin();
    onSpotChange();
  }

  function constrainCenter() {
    const limitX = Math.max(0, (data.width - width / scale) / 2);
    const limitY = Math.max(0, (data.height - height / scale) / 2);
    centerX = clamp(centerX, -limitX, limitX);
    centerY = clamp(centerY, -limitY, limitY);
    return { limitX, limitY };
  }

  function keepSpotVisible({ limitX, limitY }) {
    const viewport = map.getBoundingClientRect();
    const panels = [...overlays].map((el) => el.getBoundingClientRect()).filter((r) => r.width && r.height);
    const midX = viewport.left + width / 2;
    const midY = viewport.top + height / 2;
    const x = midX + (spot.x - centerX) * scale;
    const y = midY + (spot.y - centerY) * scale;
    if (revealSpot !== 'show' && x >= viewport.left + pinRadius && x <= viewport.right - pinRadius &&
        y >= viewport.top + pinRadius && y <= viewport.bottom - pinRadius && unobstructed(x, y, panels, pinRadius)) return;

    const reach = {
      left: midX + (spot.x - limitX) * scale, right: midX + (spot.x + limitX) * scale,
      top: midY + (spot.y - limitY) * scale, bottom: midY + (spot.y + limitY) * scale,
    };
    const top = legend.getBoundingClientRect().bottom;
    const bottom = controls.getBoundingClientRect().top;
    const pinY = ((top + 2 * pinRadius <= bottom ? top : viewport.top) + bottom) / 2;
    const preferred = revealSpot === 'select' ? { x, y } : { x: midX, y: pinY };
    const point = pinTarget(preferred, viewport, reach, panels);
    centerX = spot.x + (midX - point.x) / scale;
    centerY = spot.y + (midY - point.y) / scale;
  }

  function render() {
    frame = null;
    const limits = constrainCenter();
    if (redraw) {
      const metres = [100, 50, 25, 10, 5, 2, 1].find((n) => n * scale <= 105);
      scaleBar.textContent = `${metres} m`;
      scaleBar.style.width = `${metres * scale}px`;
    }
    if (revealSpot && spot) keepSpotVisible(limits);
    revealSpot = null;
    const halfW = width / scale / 2;
    const halfH = height / scale / 2;
    const left = centerX - halfW;
    const top = centerY - halfH;

    if (redraw) {
      redraw = false;
      positionPin();
      const s = scale * ratio;
      for (const ctx of [ground, shadows, buildings]) {
        ctx.setTransform(s, 0, 0, s, -left * s, -top * s);
        ctx.lineJoin = 'round';
      }
      ground.fillStyle = '#ffe398';
      ground.fillRect(left, top, 2 * halfW, 2 * halfH);
      ground.fillStyle = '#93cddd';
      ground.fill(water);
      ground.fillStyle = '#ffefb9';
      ground.fill(roads);
      buildings.clearRect(left, top, 2 * halfW, 2 * halfH);
      buildings.fillStyle = '#fbf9f1';
      buildings.fill(roofs);
      buildings.strokeStyle = '#b7b5ac';
      buildings.lineWidth = 0.85 / scale;
      buildings.stroke(roofs);
      buildings.fillStyle = 'rgba(134,174,116,.78)';
      buildings.fill(trees);
      buildings.strokeStyle = '#769669';
      buildings.lineWidth = 0.65 / scale;
      buildings.stroke(trees);
      drawLabels(buildings, scale);
    }
    shadows.clearRect(left, top, 2 * halfW, 2 * halfH);
    shadows.fillStyle = '#596885';
    if (!vector) {
      shadows.fillRect(left, top, 2 * halfW, 2 * halfH);
      return;
    }
    for (const block of blocks) {
      const dx = vector.x * block.h;
      const dy = vector.y * block.h;
      if (!overlaps(block, dx, dy, left, top, centerX + halfW, centerY + halfH)) continue;
      drawShadow(shadows, block, dx, dy);
    }
  }

  function schedule(viewChanged = true) {
    redraw ||= viewChanged;
    frame ??= requestAnimationFrame(render);
  }
  function reset() {
    revealSpot = null;
    scale = Math.max(minScale, width / 355, height / 245);
    centerX = -25;
    centerY = -22 + 80 / scale;
    schedule();
  }
  function resize() {
    const previousMin = minScale;
    width = map.clientWidth;
    height = map.clientHeight;
    ratio = Math.min(devicePixelRatio, 2);
    minScale = Math.max(width / data.width, height / data.height);
    for (const ctx of [ground, shadows, buildings]) {
      ctx.canvas.width = Math.round(width * ratio);
      ctx.canvas.height = Math.round(height * ratio);
    }
    if (previousMin === undefined) return reset();
    scale = (scale / previousMin) * minScale;
    revealSpot = 'restore';
    schedule();
  }
  function pan(dx, dy) {
    revealSpot = null;
    centerX -= dx / scale;
    centerY -= dy / scale;
    schedule();
  }
  function zoom(factor, x = width / 2, y = height / 2) {
    revealSpot = null;
    const next = clamp(scale * factor, minScale, minScale * maxZoom);
    centerX += (x - width / 2) * (1 / scale - 1 / next);
    centerY += (y - height / 2) * (1 / scale - 1 / next);
    scale = next;
    schedule();
  }
  const pointers = new Map();
  let tap;
  map.onpointerdown = (event) => {
    map.setPointerCapture(event.pointerId);
    pointers.set(event.pointerId, event);
    tap = pointers.size === 1 && event.button === 0 ? event : null;
  };
  map.onpointerup = (event) => {
    if (tap?.pointerId === event.pointerId && withinTap(event)) selectSpot(event.offsetX, event.offsetY);
    tap = null;
    pointers.delete(event.pointerId);
  };
  map.onpointercancel = map.onlostpointercapture = (event) => {
    pointers.delete(event.pointerId);
    if (tap?.pointerId === event.pointerId) tap = null;
  };
  function withinTap(event) {
    return Math.hypot(event.clientX - tap.clientX, event.clientY - tap.clientY) < 6;
  }
  map.onpointermove = (event) => {
    const prev = pointers.get(event.pointerId);
    if (!prev) return;
    if (tap && withinTap(event)) return;
    tap = null;
    pointers.set(event.pointerId, event);
    if (pointers.size === 1) {
      pan(event.clientX - prev.clientX, event.clientY - prev.clientY);
    } else if (pointers.size === 2) {
      const other = [...pointers.values()].find((p) => p !== event);
      const dist = (p) => Math.hypot(other.clientX - p.clientX, other.clientY - p.clientY);
      if (dist(prev) > 0) zoom(dist(event) / dist(prev), other.offsetX, other.offsetY);
    }
  };
  map.onwheel = (event) => {
    event.preventDefault();
    zoom(Math.exp(-event.deltaY * 0.002), event.offsetX, event.offsetY);
  };
  const keys = {
    ArrowLeft: (n) => pan(n, 0), ArrowRight: (n) => pan(-n, 0),
    ArrowUp: (n) => pan(0, n), ArrowDown: (n) => pan(0, -n),
    '+': () => zoom(1.4), '-': () => zoom(1 / 1.4), Home: reset,
    Enter: () => selectSpot(target.offsetLeft, target.offsetTop),
    Escape: clearSpot,
  };
  map.onkeydown = (event) => {
    if (!Object.hasOwn(keys, event.key)) return;
    event.preventDefault();
    keys[event.key](event.shiftKey ? 5 : 60);
  };
  document.getElementById('clear-spot').onclick = () => {
    clearSpot();
    map.focus();
  };
  document.getElementById('zoom-in').onclick = keys['+'];
  document.getElementById('zoom-out').onclick = keys['-'];
  document.getElementById('reset').onclick = reset;
  document.getElementById('show-pin').onclick = () => {
    if (!spot) return;
    revealSpot = 'show';
    schedule();
  };
  resize();
  new ResizeObserver(resize).observe(map);
  document.fonts.ready.then(() => schedule());
  return {
    view() {
      constrainCenter();
      return { centerX, centerY, zoom: scale / minScale, spot };
    },
    restoreView(view) {
      spot = view?.spot ? spotAt(view.spot.x, view.spot.y) : null;
      if (!view) return reset();
      centerX = view.centerX;
      centerY = view.centerY;
      scale = view.zoom * minScale;
      revealSpot = 'restore';
      schedule();
    },
    spotResult(daylight) {
      if (!spot || spot.kind !== 'Ground') return spot;
      return { kind: spot.kind, ...sunlightAt(blocks, spot, daylight) };
    },
    setSun(sun) {
      vector = mapShadowVector(sun);
      schedule(false);
    },
  };
}
