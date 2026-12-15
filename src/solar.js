import { Temporal } from '@js-temporal/polyfill';
import { getPosition, getTimes } from 'suncalc';

const zone = 'Europe/Amsterdam';
const latitude = 52.372436;
const longitude = 4.900687;
const radians = Math.PI / 180;
// True north points clockwise from RD grid north at Nieuwmarkt.
export const gridConvergence = 0.385;
export const step = 5;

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
