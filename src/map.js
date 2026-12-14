import { mapShadowVector } from './solar.js';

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

function prepareBlock({ h, rings }) {
  const xs = rings[0].map(([x]) => x);
  const ys = rings[0].map(([, y]) => y);
  return { h, rings, left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...ys), bottom: Math.max(...ys) };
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

export function createMap(data) {
  const map = document.getElementById('map');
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
  let redraw = true;
  let frame;

  function render() {
    frame = null;
    const halfW = width / scale / 2;
    const halfH = height / scale / 2;
    const limitX = Math.max(0, data.width / 2 - halfW);
    const limitY = Math.max(0, data.height / 2 - halfH);
    centerX = clamp(centerX, -limitX, limitX);
    centerY = clamp(centerY, -limitY, limitY);
    const left = centerX - halfW;
    const top = centerY - halfH;

    if (redraw) {
      redraw = false;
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
      const metres = [100, 50, 25, 10, 5, 2, 1].find((n) => n * scale <= 105);
      scaleBar.textContent = `${metres} m`;
      scaleBar.style.width = `${metres * scale}px`;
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
      if (block.right + Math.max(dx, 0) < left || block.left + Math.min(dx, 0) > centerX + halfW ||
          block.bottom + Math.max(dy, 0) < top || block.top + Math.min(dy, 0) > centerY + halfH) continue;
      drawShadow(shadows, block, dx, dy);
    }
  }

  function schedule(viewChanged = true) {
    redraw ||= viewChanged;
    frame ??= requestAnimationFrame(render);
  }
  function reset() {
    scale = Math.max(minScale, width / 355, height / 245);
    centerX = -25;
    centerY = -22 + 80 / scale;
    schedule();
  }
  function resize() {
    width = map.clientWidth;
    height = map.clientHeight;
    ratio = Math.min(devicePixelRatio, 2);
    minScale = Math.max(width / data.width, height / data.height);
    for (const ctx of [ground, shadows, buildings]) {
      ctx.canvas.width = Math.round(width * ratio);
      ctx.canvas.height = Math.round(height * ratio);
    }
    reset();
  }
  function pan(dx, dy) {
    centerX -= dx / scale;
    centerY -= dy / scale;
    schedule();
  }
  function zoom(factor, x = width / 2, y = height / 2) {
    const next = clamp(scale * factor, minScale, minScale * 8);
    centerX += (x - width / 2) * (1 / scale - 1 / next);
    centerY += (y - height / 2) * (1 / scale - 1 / next);
    scale = next;
    schedule();
  }
  const pointers = new Map();
  map.onpointerdown = (event) => {
    map.setPointerCapture(event.pointerId);
    pointers.set(event.pointerId, event);
  };
  map.onlostpointercapture = (event) => pointers.delete(event.pointerId);
  map.onpointermove = (event) => {
    const prev = pointers.get(event.pointerId);
    if (!prev) return;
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
    ArrowLeft: () => pan(60, 0), ArrowRight: () => pan(-60, 0),
    ArrowUp: () => pan(0, 60), ArrowDown: () => pan(0, -60),
    '+': () => zoom(1.4), '-': () => zoom(1 / 1.4), Home: reset,
  };
  map.onkeydown = (event) => {
    if (!Object.hasOwn(keys, event.key)) return;
    event.preventDefault();
    keys[event.key]();
  };
  document.getElementById('zoom-in').onclick = keys['+'];
  document.getElementById('zoom-out').onclick = keys['-'];
  document.getElementById('reset').onclick = reset;
  resize();
  new ResizeObserver(resize).observe(map);
  document.fonts.ready.then(() => schedule());
  return {
    setSun(sun) {
      vector = mapShadowVector(sun);
      schedule(false);
    },
  };
}
