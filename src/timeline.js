import { step } from './solar.js';

export function timeScale(day) {
  const max = day.minutes - step;
  const percent = (elapsed) => 100 * elapsed / max;
  return {
    max,
    percent,
    spotSegments(intervals) {
      return intervals?.map(({ start, end }) => ({
        left: percent(start), width: percent(end - start),
      }));
    },
  };
}
