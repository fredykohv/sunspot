import { maxZoom } from './map.js';
import { localDay, step } from './solar.js';

export function shareHash({ date, elapsed, centerX, centerY, zoom, spot }) {
  const fields = ['#v1', date, elapsed, centerX, centerY, zoom];
  if (spot) fields.push(spot.x, spot.y);
  return fields.join('/');
}

export function readShareHash(hash, { width, height }, { min, max }) {
  if (hash.length > 200) return null;
  const [version, date, ...fields] = hash.split('/');
  if (version !== '#v1' || !/^\d{4}-\d{2}-\d{2}$/.test(date) || date < min || date > max) return null;
  if (fields.length !== 4 && fields.length !== 6) return null;
  // Accept only complete numbers in the form emitted by shareHash, including tiny coordinates.
  const numbers = fields.map(Number);
  if (numbers.some((n, i) => !Number.isFinite(n) || String(n) !== fields[i])) return null;
  const [elapsed, centerX, centerY, zoom, x, y] = numbers;
  const inMap = (x, y) => Math.abs(x) <= width / 2 && Math.abs(y) <= height / 2;
  if (!inMap(centerX, centerY) || zoom < 1 || zoom > maxZoom) return null;
  if (x !== undefined && !inMap(x, y)) return null;
  if (elapsed < 0 || elapsed % step !== 0) return null;
  try {
    if (elapsed >= localDay(date).minutes) return null;
  } catch (error) {
    if (error instanceof RangeError) return null;
    throw error;
  }
  return { date, elapsed, centerX, centerY, zoom, spot: x === undefined ? null : { x, y } };
}
