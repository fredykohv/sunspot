import { Temporal } from '@js-temporal/polyfill';
import { getPosition, getTimes } from 'suncalc';

const zone = 'Europe/Amsterdam';
const latitude = 52.372436;
const longitude = 4.900687;
const radians = Math.PI / 180;
// True north points clockwise from RD grid north at Nieuwmarkt.
export const gridConvergence = 0.385;
export const step = 5;
export const defaultVisitMinutes = 30;
export const visitDurations = [60, 30, 15]; // Try the longest supported visit first.

export function amsterdamNow(epochMilliseconds = Date.now()) {
  const time = Temporal.Instant.fromEpochMilliseconds(epochMilliseconds).toZonedDateTimeISO(zone);
  const minutes = (epochMilliseconds - time.startOfDay().epochMilliseconds) / 60000;
  return { date: time.toPlainDate().toString(), elapsed: Math.floor(minutes / step) * step };
}

// Count elapsed minutes, not clock labels: a local day can have 23 or 25 hours.
export function localDay(date) {
  const start = Temporal.PlainDate.from(date).toZonedDateTime(zone);
  const end = start.add({ days: 1 });
  const minutes = (end.epochMilliseconds - start.epochMilliseconds) / 60000;
  return {
    minutes,
    at: (elapsed) => start.add({ minutes: elapsed }),
    elapsed(hour, minute) {
      const time = start.withPlainTime({ hour, minute });
      return (time.epochMilliseconds - start.epochMilliseconds) / 60000;
    },
  };
}

export function sunAt(time) {
  return getPosition(new Date(time.epochMilliseconds), latitude, longitude);
}

export function clock(time) {
  return time.toPlainTime().toString({ smallestUnit: 'minute' });
}

export function zoneLabel(time) {
  return time.offset === '+02:00' ? 'CEST' : 'CET';
}

export function duration(minutes) {
  const hours = Math.floor(minutes / 60);
  return [hours && `${hours} h`, minutes % 60 && `${minutes % 60} min`].filter(Boolean).join(' ') || '0 min';
}

export function remainingSunMinutes(intervals, elapsed) {
  let minutes = 0;
  for (const { start, end } of intervals) {
    if (end > elapsed) minutes += end - Math.max(start, elapsed);
  }
  return minutes;
}

export function sunnyVisitStarts(intervals, elapsed, minutes = defaultVisitMinutes) {
  let first, latest;
  for (const { start, end } of intervals) {
    const candidate = Math.max(start, elapsed);
    if (end - candidate < minutes) continue;
    first ??= candidate;
    latest = end - minutes;
  }
  return { first, latest };
}

function visitRange(day, start, minutes) {
  const from = day.at(start);
  const to = day.at(start + minutes);
  const startZone = from.offset === to.offset ? '' : ` ${zoneLabel(from)}`;
  return `${clock(from)}${startZone}–${clock(to)} ${zoneLabel(to)}`;
}

export function visitStatus(day, intervals, elapsed, minutes) {
  for (const length of visitDurations) {
    if (length > minutes) continue;
    const { first, latest } = sunnyVisitStarts(intervals, elapsed, length);
    if (first === undefined) continue;
    const range = visitRange(day, first, length);
    if (length < minutes) return { text: `${length} min instead: ${range}` };
    const last = day.at(latest);
    const latestStart = `Latest start: ${clock(last)} ${zoneLabel(last)}`;
    const result = first === elapsed
      ? { text: `Sunny visit: ${range}`, latestStart }
      : { text: `Go to ${range}`, target: first, latestStart };
    if (latest > elapsed) result.latestTarget = latest;
    return result;
  }
  return { text: `No ${minutes} min stretch of sun left` };
}

export function spotStatus(day, intervals, elapsed, night) {
  if (!intervals.length) {
    return { text: night ? 'Night · No sun all day' : 'In shade all day', activeIndex: -1 };
  }
  const index = intervals.findIndex(({ end }) => elapsed < end);
  if (index === -1) {
    const text = `${night ? 'Night' : 'Shade'} · Sun ended at ${clock(day.at(intervals.at(-1).end))}`;
    return { text, activeIndex: -1 };
  }
  const next = intervals[index];
  const lit = !night && elapsed >= next.start;
  const nextChange = lit ? next.end : next.start;
  if (nextChange === day.minutes) {
    return { text: 'Direct sun for the rest of the day', activeIndex: index };
  }
  const change = day.at(nextChange);
  const label = lit ? 'Direct sun until' : night ? 'Night · Sun at' : 'Shade until';
  return {
    text: `${label} ${clock(change)} ${zoneLabel(change)}`,
    until: `${duration(nextChange - elapsed)} until ${lit ? 'shade' : 'sun'}`,
    activeIndex: lit ? index : -1,
    nextChange,
  };
}

export function daylightTimes(noon) {
  const { sunrise, sunset } = getTimes(new Date(noon.epochMilliseconds), latitude, longitude);
  const clock = new Intl.DateTimeFormat('en-GB', { timeZone: zone, hour: '2-digit', minute: '2-digit' });
  return { sunrise: clock.format(sunrise), sunset: clock.format(sunset) };
}

// Displacement per metre of height. Map coordinates increase east and down.
export function shadowVector({ altitude, azimuth }) {
  if (altitude <= 0) return null;
  const length = 1 / Math.tan(altitude * radians);
  return { x: -Math.sin(azimuth * radians) * length, y: Math.cos(azimuth * radians) * length };
}

export function mapShadowVector(sun) {
  return shadowVector({ ...sun, azimuth: sun.azimuth + gridConvergence });
}

export function daylightSamples(day) {
  const samples = [];
  for (let elapsed = 0; elapsed < day.minutes; elapsed += step) {
    const sun = sunAt(day.at(elapsed));
    const vector = mapShadowVector(sun);
    if (vector) samples.push({ elapsed, altitude: sun.altitude, vector });
  }
  return samples;
}
