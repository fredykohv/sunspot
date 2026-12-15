import {
  CalendarDays, ChevronLeft, ChevronRight, Info, Link, LocateFixed, MapPin, Minus, Moon,
  Plus, Sun, Sunrise, Sunset, X, createIcons,
} from 'lucide';
import {
  amsterdamNow, clock, daylightSamples, daylightTimes, defaultVisitMinutes, duration, firstSunnyVisit, localDay,
  remainingSunMinutes, spotStatus, step, sunAt, zoneLabel,
} from './solar.js';
import { createMap } from './map.js';
import { readShareHash, shareHash } from './share.js';
import { timeScale } from './timeline.js';

createIcons({ icons: {
  CalendarDays, ChevronLeft, ChevronRight, Info, Link, LocateFixed, MapPin, Minus,
  Moon, Plus, Sun, Sunrise, Sunset, X,
} });
const $ = (id) => document.getElementById(id);
$('about').onclick = () => $('info').showModal();
for (const dialog of document.querySelectorAll('dialog')) {
  dialog.querySelector('.close').onclick = () => dialog.close();
}

const date = $('date');
const slider = $('time');
const ranges = $('intervals');
const band = $('spot-band');
const showChange = timeJump($('spot-light'), 'Jump to the next change in direct sun');
const visit = $('visit');
const showVisit = timeJump($('visit-result'), 'Jump to the start of uninterrupted sun');
const defaultHour = 17;
let day;
let scale;
let daylight;
let selected;
let night;
let spotIntervals;
let map;

function timeJump(container, action) {
  const button = document.createElement('button');
  const label = document.createElement('span');
  const detail = document.createElement('small');
  button.type = 'button';
  button.className = 'time-jump';
  button.append(label, detail);
  button.onclick = jumpToTime;
  // Keep focus on the last jump until the user leaves it, then show plain text.
  button.onblur = () => {
    if (!button.value) button.replaceWith(label.textContent);
  };
  return (text, target, until = '') => {
    if (target === undefined && document.activeElement !== button) {
      if (container.textContent !== text) container.textContent = text;
      return;
    }
    button.value = target ?? '';
    button.ariaDisabled = target === undefined ? 'true' : null;
    button.title = target === undefined ? '' : action;
    if (label.textContent !== text) label.textContent = text;
    if (detail.textContent !== until) detail.textContent = until;
    button.ariaLabel = [text, until, button.title].filter(Boolean).join('. ');
    if (!button.isConnected) container.replaceChildren(button);
  };
}

function visitMinutes() {
  return Number(visit.querySelector(':checked').value);
}

function selectVisit(minutes) {
  visit.querySelector(`[value="${minutes}"]`).checked = true;
}

function showVisitStart() {
  const minutes = visitMinutes();
  const elapsed = slider.valueAsNumber;
  const start = firstSunnyVisit(spotIntervals, elapsed, minutes);
  if (start === undefined) {
    showVisit(`No ${minutes} min stretch of sun left`);
  } else if (start === elapsed) {
    showVisit(`${minutes} min of sun from selected time`);
  } else {
    const time = day.at(start);
    showVisit(`${minutes} min of sun: Go to ${clock(time)} ${zoneLabel(time)}`, start);
  }
}

function showSpotLight() {
  if (!spotIntervals) return;
  const elapsed = slider.valueAsNumber;
  const { text, until, activeIndex, nextChange } = spotStatus(day, spotIntervals, elapsed, night);
  showChange(text, nextChange, until);
  showVisitStart();
  const remaining = duration(remainingSunMinutes(spotIntervals, elapsed));
  if ($('remaining').textContent !== remaining) $('remaining').textContent = remaining;
  for (let i = 0; i < ranges.children.length; i++) {
    const button = ranges.children[i];
    const current = i === activeIndex ? 'time' : null;
    if (button.ariaCurrent === current) continue;
    button.ariaCurrent = current;
    band.children[i].classList.toggle('active', i === activeIndex);
    if (current) button.scrollIntoView({ block: 'nearest' });
  }
}

function showSpotBand() {
  const segments = scale.spotSegments(spotIntervals);
  band.toggleAttribute('hidden', !segments);
  band.replaceChildren();
  for (const { left, width } of segments ?? []) {
    const bar = document.createElementNS(band.namespaceURI, 'rect');
    bar.setAttribute('x', `${left}%`);
    bar.setAttribute('width', `${width}%`);
    bar.setAttribute('height', '100%');
    band.append(bar);
  }
}

function showSpot() {
  const result = map?.spotResult(daylight);
  spotIntervals = result?.intervals;
  showSpotBand();
  showSpotDetails(result);
  showSpotLight();
}

function showSpotDetails(result) {
  $('hint').hidden = !!result;
  $('clear-spot').hidden = !result;
  $('show-pin').hidden = !result;
  ranges.replaceChildren();
  $('sun-hours').hidden = !spotIntervals;
  visit.hidden = !spotIntervals;
  if (!spotIntervals) {
    $('spot-light').textContent = result?.kind ?? '';
    $('visit-result').textContent = '';
    $('remaining').textContent = '';
    $('total').textContent = '';
    $('estimate').textContent = result ? 'Select ground for sun hours.' : '';
    return;
  }
  const { minutes, intervals } = result;
  $('total').textContent = duration(minutes);
  for (const { start, end } of intervals) {
    const time = day.at(start);
    const range = document.createElement('button');
    range.type = 'button';
    range.value = start;
    range.textContent = `${clock(time)}–${clock(day.at(end))}`;
    range.setAttribute('aria-label', `Jump to start of direct sun, ${range.textContent} ${zoneLabel(time)}`);
    ranges.append(range);
  }
  ranges.scrollTop = 0;
  $('estimate').textContent = 'Clear sky · Buildings only · 5 min steps';
}

function updateSun() {
  const elapsed = slider.valueAsNumber;
  selected = day.at(elapsed);
  const time = clock(selected);
  const zone = zoneLabel(selected);
  const sun = sunAt(selected);
  night = sun.altitude <= 0;
  document.body.classList.toggle('dark', night);
  $('earlier').disabled = elapsed === 0;
  $('later').disabled = elapsed === scale.max;
  $('clock').textContent = time;
  $('zone').textContent = zone;
  $('elevation').textContent = night ? 'No direct sun' : `Sun height ${Math.round(sun.altitude)}°`;
  slider.setAttribute('aria-valuetext', `${time} ${zone}`);
  $('marker').style.left = `${scale.percent(elapsed)}%`;
  $('marker').style.height = `${altitudeY(sun.altitude)}%`;
  map?.setSun(sun);
}

function altitudeY(altitude) {
  return Math.max(0, altitude) * 1.35;
}

function selectDate(value, elapsed) {
  day = localDay(value);
  scale = timeScale(day);
  const noon = day.at(day.elapsed(12, 0));
  date.value = value;
  $('date-text').textContent = noon.toPlainDate().toLocaleString('en-GB', {
    day: 'numeric', month: 'short', year: 'numeric',
  });
  $('previous').disabled = value === date.min;
  $('next').disabled = value === date.max;
  const { sunrise, sunset } = daylightTimes(noon);
  $('rise').textContent = sunrise;
  $('set').textContent = sunset;
  slider.step = step;
  slider.max = scale.max;
  slider.value = elapsed ?? day.elapsed(selected?.hour ?? defaultHour, selected?.minute ?? 0);

  daylight = daylightSamples(day);
  const points = daylight.map(({ elapsed, altitude }) => [scale.percent(elapsed), 100 - altitudeY(altitude)]);
  const path = `M${points[0][0]},100 L${points.join(' ')} L${points.at(-1)[0]},100`;
  $('curve').setAttribute('d', path);
  $('area').setAttribute('d', path + 'Z');
  $('track').style.setProperty('--rise', `${points[0][0]}%`);
  $('track').style.setProperty('--set', `${points.at(-1)[0]}%`);
  $('ticks').replaceChildren();
  for (let hour = 0; hour <= 24; hour += 4) {
    const tick = document.createElement('span');
    tick.textContent = hour === 24 ? '23:55' : `${String(hour).padStart(2, '0')}:00`;
    tick.style.left = `${hour === 24 ? 100 : scale.percent(day.elapsed(hour, 0))}%`;
    $('ticks').append(tick);
  }
  updateSun();
  showSpot();
}

function selectTime() {
  updateSun();
  showSpotLight();
}

function jumpToTime({ target }) {
  const button = target.closest('button');
  if (!button || button.ariaDisabled === 'true') return;
  slider.valueAsNumber = Number(button.value);
  selectTime();
}

slider.oninput = selectTime;
$('earlier').onclick = () => {
  slider.stepDown();
  selectTime();
};
$('later').onclick = () => {
  slider.stepUp();
  selectTime();
};
ranges.onclick = jumpToTime;
visit.onchange = showVisitStart;
selectVisit(defaultVisitMinutes);
date.onchange = () => {
  if (date.reportValidity()) selectDate(date.value);
};
date.onblur = () => {
  if (!date.value || !date.validity.valid) date.value = selected.toPlainDate().toString();
};
date.onclick = () => date.showPicker?.();
$('previous').onclick = () => selectDate(selected.toPlainDate().subtract({ days: 1 }).toString());
$('next').onclick = () => selectDate(selected.toPlainDate().add({ days: 1 }).toString());
$('now').onclick = () => {
  const { date: today, elapsed } = amsterdamNow();
  if (today < date.min || today > date.max) return notify('Device clock outside the supported date range.');
  selectDate(today, elapsed);
};
selectDate(date.value);

let statusTimer;
function notify(message = '') {
  clearTimeout(statusTimer);
  $('status').textContent = message;
  if (message) statusTimer = setTimeout(() => notify(), 4000);
}

function copyManually(url) {
  $('link').value = url;
  $('manual').showModal();
  $('link').select();
}

$('share').onclick = async () => {
  const hash = shareHash({
    date: selected.toPlainDate().toString(), elapsed: slider.valueAsNumber, visitMinutes: visitMinutes(), ...map.view(),
  });
  const url = location.origin + location.pathname + hash;
  if (!navigator.clipboard?.writeText) return copyManually(url);
  try {
    await navigator.clipboard.writeText(url);
  } catch {
    return copyManually(url);
  }
  notify('Map link copied');
};
$('link').onclick = () => $('link').select();

try {
  const response = await fetch('./nieuwmarkt.json');
  if (!response.ok) throw new Error(`Map request returned ${response.status}`);
  const data = await response.json();
  $('extent').textContent = `${data.width} × ${data.height} m`;
  $('omitted').textContent = `${data.omitted} roof sections without usable heights were excluded.`;
  map = createMap(data, showSpot);
  map.setSun(sunAt(selected));
  notify();
  function openLink() {
    const view = readShareHash(location.hash, data, date);
    map.restoreView(view);
    selectVisit(view?.visitMinutes ?? defaultVisitMinutes);
    selectDate(view?.date ?? date.defaultValue, view?.elapsed ?? defaultHour * 60);
    notify(!view && location.hash ? 'Invalid map link. Showing the default view.' : '');
  }
  if (location.hash) openLink();
  window.addEventListener('hashchange', openLink);
  $('now').disabled = false;
  $('share').disabled = false;
} catch (error) {
  $('status').textContent = 'Map unavailable. Reload the page to try again.';
  console.error(error);
}
