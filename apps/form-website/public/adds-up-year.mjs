import {MONTHS, MONTH_DAYS, WEEKS, count, createStore, dateOf, firstDayOf, hoursText, oftenText, sessionsText, sums, total, yearDays} from './adds-up-model.mjs';
import {bindControls, reducedMotion} from './adds-up-controls.mjs';

/**
 * A year written out as twelve lines. The page builder draws the finished example with
 * these functions; the browser uses the same ones to redraw it as the visitor scrolls.
 * One stroke is one session, and its height is the minutes, counted from zero.
 */
export const EXAMPLE = {often: 2, minutes: 30, away: [10, 31]};
const REASONS = {10: 'Unwell', 31: 'Away'};
/** The year is never shown empty: the first week is already done at the top of the page. */
export const FIRST = 7;
export const LAST = 365;

/* Along a line: one unit a day, with a little more room between weeks, like words. */
const GAP = .62;
export const SPAN = 31 + 5 * GAP;
/* Up a line: one unit a minute. Sessions stand on BASE; 60 minutes reaches just below the top. */
export const TALL = 72;
export const BASE = 64;
const placeOf = day => {
  const {month, date} = dateOf(day);
  return date - .5 + GAP * Math.floor((firstDayOf(month) % 7 + date - 1) / 7);
};
const PLACES = Array.from({length: LAST}, (_, day) => placeOf(day));
const near = value => Math.round(value * 100) / 100;

/** One line's paths. `tall(day, slot)` is the minutes to draw; `lit(day)` how much of it is done, 0 to 1. */
export function linePaths(month, {tall, lit, open, half = 3, split = .25}) {
  const first = firstDayOf(month);
  let ahead = '', done = '', dots = '', passed = '';
  for (let day = first; day < first + MONTH_DAYS[month]; day++) {
    const x = PLACES[day], part = lit(day);
    if (!open(day) && tall(day, 0) < .2) { const dot = `M${near(x)} ${BASE - 1.5}h0`; if (part > .5) passed += dot; else dots += dot; }
    for (const slot of [0, 1]) {
      const height = tall(day, slot);
      if (height < .2) continue;
      const at = near(x + (slot ? split : -split)), foot = BASE - Math.min(half, height / 2);
      if (part < .995) ahead += `M${at} ${near(foot)}V${near(Math.min(foot, BASE - height + half))}`;
      if (part > .02) done += `M${at} ${near(foot)}V${near(Math.min(foot, BASE - height * part + half))}`;
    }
  }
  return {ahead, done, dots, passed};
}

/** Whole weeks with a session count; every place that draws a year starts from this. */
export function yearOf(state) {
  const days = yearDays(state), split = state.often === 14 ? .25 : 0, off = new Set(state.away);
  return {days, split,
    tall: (day, slot) => days[day].done > slot ? state.minutes : 0,
    open: day => day < WEEKS * 7 && off.has(days[day].week)};
}

/** The plain word that stands in a missed week, on the line that holds most of that week. */
export function offLabels(month, away) {
  return away.flatMap(week => {
    const inside = [0, 1, 2, 3, 4, 5, 6].map(add => week * 7 + add).filter(day => dateOf(day).month === month);
    if (inside.length < 4) return [];
    return [{week, text: REASONS[week] ?? 'Off', x: near((PLACES[inside[0]] + PLACES[inside.at(-1)]) / 2 / SPAN * 100)}];
  });
}
export const offHtml = (month, away) => offLabels(month, away).map(({text, x}) => `<span style="left:${x}%">${text}</span>`).join('');

/** "4 h" or "4 h 20 m": short enough for the end of a line on a phone. */
export function lineTotal(minutes) {
  const hours = Math.floor(minutes / 60), rest = minutes % 60;
  if (!hours) return `${rest} m`;
  return `${count(hours)} h${rest ? ` ${rest} m` : ''}`;
}
/** Whole hours in words; hours and minutes in short, so the line never wraps. */
export const soFarText = minutes => `${minutes % 60 && minutes > 60 ? lineTotal(minutes) : hoursText(minutes)} so far`;
/** The same total with its last "m" marked, so the narrowest screens can leave it out. */
export const totalHtml = minutes => minutes >= 60 ? lineTotal(minutes).replace(/ m$/, '<i> m</i>') : lineTotal(minutes);
export const runningAt = (days, pos) => days[Math.max(0, pos - 1)].running;
export const monthEnd = month => firstDayOf(month) + MONTH_DAYS[month];
export const monthSessions = (days, month, until = LAST) => days.slice(firstDayOf(month), Math.min(until, monthEnd(month))).reduce((sum, day) => sum + day.done, 0);

const small = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'];
const capital = text => text[0].toUpperCase() + text.slice(1);
const weeksOff = missed => `${small[missed] ?? missed} ${missed === 1 ? 'week' : 'weeks'} off`;

/** Every sentence that depends on the visitor's choices, for the page and for the browser. */
export function wordsFor(state) {
  const {often, minutes, away} = state, missed = away.length;
  const year = total({often, minutes, missed}), full = total({often, minutes}), sum = sums({often, minutes, missed});
  const visits = Math.round(year.minutes / 60);
  return {
    result: hoursText(year.minutes),
    sum: `${often} a week × ${year.kept} weeks × ${minutes} minutes`,
    rest: missed ? `${capital(weeksOff(missed))}. With none: ${hoursText(full.minutes)}.` : `${sessionsText(year.sessions)}, with no weeks off.`,
    end: `${capital(oftenText(often))} for ${minutes}\u00a0minutes comes to ${hoursText(year.minutes).replace(/ (?=hour|minute)/g, '\u00a0')} in a year.`,
    endSessions: sum.sessions, endHours: sum.year,
    endRest: missed
      ? `${capital(weeksOff(missed))} ${missed === 1 ? 'is' : 'are'} already taken out. Missed weeks are normal, and the total keeps growing after them. All 52 weeks would be ${hoursText(full.minutes)}.`
      : `Missed weeks are normal, and the total keeps growing after them. With two weeks off this year would still be ${hoursText(total({often, minutes, missed: 2}).minutes)}.`,
    visits: visits > 1 ? `Your year is about the same time as ${count(visits)} one-hour appointments. This compares time only, not care.` : '',
  };
}
/** The year in words, month by month, for anyone who cannot see the lines. */
export function monthWords(state, days = yearDays(state)) {
  return MONTHS.map((name, month) => {
    const labels = offLabels(month, state.away).map(({week, text}) => ` Week of ${dateOf(week * 7).text}: ${text === 'Off' ? 'week off' : text.toLowerCase()}, no sessions.`).join('');
    return `${name}: ${sessionsText(monthSessions(days, month))}, ${hoursText(runningAt(days, monthEnd(month)))} by the end of the month.${labels}`;
  });
}

/* The app's Progress page is shown on an ordinary day in late August. */
export const APP_DAY = 234;
export function appMonth(state, month, days = yearDays(state)) {
  const sessions = monthSessions(days, month, APP_DAY), ahead = firstDayOf(month) >= APP_DAY, now = !ahead && monthEnd(month) > APP_DAY;
  const planned = monthSessions(days, month);
  return {title: MONTHS[month], days: MONTH_DAYS[month],
    total: hoursText((ahead ? planned : sessions) * state.minutes),
    note: `${sessionsText(ahead ? planned : sessions)}${ahead ? ' planned' : now ? ' so far' : ''}`};
}
export function appPaths(state, month, {half, year = yearOf(state)}) {
  return linePaths(month, {...year, half, lit: day => day < APP_DAY ? 1 : 0});
}

/* ---- In the browser ---- */

const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
const ease = t => 1 - (1 - t) ** 3;
const smooth = (value, from, to) => { const t = clamp((value - from) / (to - from), 0, 1); return t * t * (3 - 2 * t); };

function start(root) {
  const $ = selector => root.querySelector(selector), $$ = selector => [...root.querySelectorAll(selector)];
  const still = reducedMotion();
  const track = $('.yr-track'), move = $('.yr-move'), page = $('.yr-page'), slider = $('.yr-slider'), whole = $('[data-whole]');
  const dateText = $('[data-date]'), soFar = $('[data-sofar]'), weekButton = $('[data-week-toggle]'), panel = $('.yr-week');
  const lights = $$('.yr-light i');
  const lines = $$('.yr-line').map(line => ({line, svg: line.querySelector('svg'), total: line.querySelector('.yr-total'), offs: line.querySelector('.yr-offs'), button: line.querySelector('button'),
    ahead: line.querySelector('.p-ahead'), done: line.querySelector('.p-done'), dots: line.querySelector('.p-dots'), passed: line.querySelector('.p-passed'), mark: line.querySelector('.p-mark')}));
  const store = createStore(EXAMPLE);
  let year = yearOf(store.state);

  /* What is on screen now, eased toward what should be there. */
  const now = new Float32Array(LAST * 2), from = new Float32Array(LAST * 2), lit = new Float32Array(LAST);
  let split = year.split, splitFrom = split, change = 0;
  const goal = (day, slot) => year.tall(day, slot);
  for (let day = 0; day < LAST; day++) for (const slot of [0, 1]) now[day * 2 + slot] = goal(day, slot);

  let target = still ? LAST : FIRST, shown = target, position = 0, fill = 1, half = 3, frame = 0, before = 0;
  let open = null, arrived = false, hovered = null;

  const measure = () => {
    const box = lines[0].svg.getBoundingClientRect();
    if (!box.width) return;
    const day = box.width / SPAN, minute = box.height / TALL, twice = store.state.often === 14;
    const wide = Math.min(twice ? clamp(day * .27, 2, 5) : clamp(day * .36, 3.4, 6.5), Math.max(2, store.state.minutes * minute));
    half = wide / 2 / minute;
    page.style.setProperty('--foot', `${near((TALL - BASE) * minute)}px`);
    page.style.setProperty('--w', `${near(wide)}px`);
    fill = Math.max(1, track.getBoundingClientRect().bottom + scrollY - innerHeight * 1.45);
  };
  const paintLine = month => {
    const at = lines[month], d = linePaths(month, {tall: (day, slot) => now[day * 2 + slot], lit: day => lit[day], open: year.open, half, split});
    for (const name of ['ahead', 'done', 'dots', 'passed']) at[name].setAttribute('d', d[name]);
  };
  const paintAll = () => { for (let month = 0; month < 12; month++) paintLine(month); };

  const readScroll = () => { if (!still) target = FIRST + (LAST - FIRST) * clamp(scrollY / fill, 0, 1); };
  const tellPosition = () => {
    const pos = Math.floor(shown + .02);
    if (pos === position) return;
    position = pos;
    dateText.textContent = dateOf(pos - 1).text;
    soFar.textContent = soFarText(runningAt(year.days, pos));
    lines.forEach(({line}, month) => { line.classList.toggle('is-done', pos >= monthEnd(month)); line.classList.toggle('is-now', pos > firstDayOf(month) && pos < monthEnd(month)); });
    whole.textContent = pos >= LAST ? 'Back to January' : 'Show the whole year';
    slider.setAttribute('aria-valuetext', `${dateText.textContent}, ${hoursText(runningAt(year.days, pos))} so far`);
    paintWeekButton();
  };
  const currentWeek = () => Math.min(WEEKS - 1, Math.floor((position - 1) / 7));
  const paintWeekButton = () => { weekButton.textContent = store.state.away.includes(currentWeek()) ? 'Put this week back' : 'Take this week off'; };
  const paintLight = () => {
    if (still) return;
    lights[0].style.opacity = smooth(shown, 40, 110);
    lights[1].style.opacity = smooth(shown, 130, 195);
    lights[2].style.opacity = smooth(shown, 230, 290);
    lights[3].style.opacity = smooth(shown, 305, 352);
  };

  const tick = time => {
    const passed = Math.min(50, time - (before || time - 16));
    before = time;
    let busy = false;
    const dirty = new Set();
    if (shown !== target) {
      shown += (target - shown) * (1 - Math.exp(-passed / 85));
      if (Math.abs(target - shown) < .03) shown = target; else busy = true;
      paintLight();
    }
    move.style.setProperty('--at', `${near((shown - FIRST) / (LAST - FIRST) * 100)}%`);
    const edge = Math.floor(shown + .02), pace = 1 - Math.exp(-passed / 75);
    for (let day = 0; day < LAST; day++) {
      const want = day < edge ? 1 : 0;
      if (lit[day] === want) continue;
      lit[day] = still || Math.abs(want - lit[day]) < .01 ? want : lit[day] + (want - lit[day]) * pace;
      if (lit[day] !== want) busy = true;
      dirty.add(dateOf(day).month);
    }
    if (change) {
      const since = time - change;
      let going = false;
      for (let day = 0; day < LAST; day++) for (const slot of [0, 1]) {
        const index = day * 2 + slot, t = still ? 1 : clamp((since - day * .75) / 420, 0, 1);
        now[index] = from[index] + (goal(day, slot) - from[index]) * ease(t);
        if (t < 1) going = true;
      }
      split = splitFrom + (year.split - splitFrom) * (still ? 1 : ease(clamp(since / 420, 0, 1)));
      if (going) busy = true; else change = 0;
      for (let month = 0; month < 12; month++) dirty.add(month);
    }
    dirty.forEach(paintLine);
    tellPosition();
    if (Number(slider.value) !== Math.min(364, Math.round(target / 7) * 7)) slider.value = Math.round(target / 7) * 7;
    if (open !== null && !still) {
      const gap = Math.abs(shown - (open * 7 + 7));
      if (gap < 4) arrived = true;
      if (arrived && gap > 16) closeWeek();
    }
    frame = busy ? requestAnimationFrame(tick) : 0;
    if (!busy) before = 0;
  };
  const wake = () => { frame ||= requestAnimationFrame(tick); };

  /** The one way to move: scroll there, and let the scroll position draw the year. */
  const goTo = (days, behavior = 'smooth') => {
    const pos = clamp(days, FIRST, LAST);
    if (still) { target = pos; wake(); return; }
    scrollTo({top: pos === FIRST ? 0 : pos === LAST ? Math.ceil(fill) + 2 : Math.ceil((pos + .12 - FIRST) / (LAST - FIRST) * fill), behavior});
  };

  /* A week: tap it to go there and to take it off or put it back. */
  const markWeek = week => {
    lines.forEach(({mark}, month) => {
      const inside = week === null ? [] : [0, 1, 2, 3, 4, 5, 6].map(add => week * 7 + add).filter(day => day < LAST && dateOf(day).month === month);
      mark.setAttribute('d', inside.length ? `M${near(PLACES[inside[0]] - .3)} ${TALL - .5}H${near(PLACES[inside.at(-1)] + .3)}` : '');
    });
  };
  const fillPanel = () => {
    const off = store.state.away.includes(open), days = year.days.slice(open * 7, open * 7 + 7), sessions = days.reduce((sum, day) => sum + day.done, 0);
    panel.querySelector('[data-week-name]').textContent = `Week of ${dateOf(open * 7).text}`;
    panel.querySelector('[data-week-text]').textContent = off
      ? `${REASONS[open] ?? 'A week off'}. The year still comes to ${hoursText(runningAt(year.days, LAST))}.`
      : `${sessionsText(sessions)}, ${hoursText(sessions * store.state.minutes)}.`;
    panel.querySelector('[data-week-change]').textContent = off ? 'Put this week back' : 'Take this week off';
  };
  const openWeek = (week, month) => {
    open = week; arrived = false;
    markWeek(week); fillPanel();
    panel.hidden = false;
    const home = page.getBoundingClientRect(), line = lines[month].svg.getBoundingClientRect(), box = panel.getBoundingClientRect();
    const middle = line.left - home.left + PLACES[Math.min(LAST - 1, week * 7 + 3)] / SPAN * line.width;
    panel.style.left = `${clamp(middle - box.width / 2, 0, home.width - box.width)}px`;
    const below = line.bottom - home.top + 8, above = line.top - home.top - box.height - 4;
    panel.style.top = `${month > 6 ? above : below}px`;
    panel.classList.toggle('is-above', month > 6);
  };
  function closeWeek() { if (open === null) return; const inside = panel.contains(document.activeElement); open = null; panel.hidden = true; markWeek(null); if (inside) slider.focus({preventScroll: true}); }
  const toggleWeek = week => {
    const {away} = store.state;
    store.set({away: away.includes(week) ? away.filter(item => item !== week) : [...away, week].sort((a, b) => a - b)});
  };
  const weekAt = (event, month) => {
    const box = lines[month].svg.getBoundingClientRect(), at = (event.clientX - box.left) / box.width * SPAN, first = firstDayOf(month);
    let best = first;
    for (let day = first; day < monthEnd(month); day++) if (Math.abs(PLACES[day] - at) < Math.abs(PLACES[best] - at)) best = day;
    return Math.min(WEEKS - 1, Math.floor(best / 7));
  };
  lines.forEach(({line, svg, button}, month) => {
    const area = line.querySelector('.yr-days');
    button.addEventListener('click', () => { closeWeek(); goTo(monthEnd(month)); });
    area.addEventListener('click', event => {
      const week = weekAt(event, month);
      if (week === open) { closeWeek(); return; }
      openWeek(week, month); goTo(week * 7 + 7);
    });
    area.addEventListener('pointermove', event => {
      if (event.pointerType !== 'mouse' || open !== null) return;
      const week = weekAt(event, month);
      if (week !== hovered) markWeek(hovered = week);
    });
    area.addEventListener('pointerleave', () => { hovered = null; if (open === null) markWeek(null); });
  });
  panel.querySelector('[data-week-change]').addEventListener('click', () => toggleWeek(open));
  panel.querySelector('[data-week-close]').addEventListener('click', closeWeek);
  document.addEventListener('keydown', event => { if (event.key === 'Escape') closeWeek(); });
  document.addEventListener('click', event => { if (open !== null && !event.target.closest('.yr-week, .yr-days, .yr-undo, .au-step')) closeWeek(); });
  weekButton.addEventListener('click', () => toggleWeek(currentWeek()));
  whole.addEventListener('click', () => { closeWeek(); goTo(position >= LAST ? FIRST : LAST); });
  slider.addEventListener('input', () => goTo(Number(slider.value) >= 364 ? LAST : Number(slider.value), 'instant'));

  /* The app's Progress page. */
  const app = $('.yr-app');
  let picked = dateOf(APP_DAY - 1).month;
  const paintApp = () => {
    const {title, note, total: sum, days} = appMonth(store.state, picked, year.days), big = app.querySelector('.app-big svg');
    app.querySelector('[data-app-title]').textContent = title;
    app.querySelector('[data-app-total]').textContent = sum;
    app.querySelector('[data-app-note]').textContent = note;
    app.querySelector('[data-app-last]').textContent = `${title.slice(0, 3)} ${days}`;
    app.querySelector('[data-app-first]').textContent = `${title.slice(0, 3)} 1`;
    app.querySelector('[data-app-year]').textContent = `${hoursText(runningAt(year.days, APP_DAY))} so far`;
    const draw = (svg, month, pxDay, pxMinute, most) => {
      const twice = store.state.often === 14, wide = Math.min(clamp(pxDay * (twice ? .33 : .5), 1.2, most), Math.max(1.2, store.state.minutes * pxMinute));
      const d = appPaths(store.state, month, {half: wide / 2 / pxMinute, year});
      svg.style.setProperty('--w', `${near(wide)}px`);
      for (const name of ['ahead', 'done', 'dots', 'passed']) svg.querySelector(`.p-${name}`).setAttribute('d', d[name]);
    };
    const box = big.getBoundingClientRect();
    draw(big, picked, (box.width || 300) / SPAN, (box.height || 100) / TALL, 6);
    app.querySelector('.app-offs').innerHTML = offHtml(picked, store.state.away);
    for (const button of app.querySelectorAll('[data-app-month]')) {
      const month = Number(button.dataset.appMonth), own = appMonth(store.state, month, year.days), svg = button.querySelector('svg'), size = svg.getBoundingClientRect();
      button.setAttribute('aria-pressed', String(month === picked));
      button.querySelector('[data-app-own]').textContent = lineTotal(monthSessions(year.days, month, firstDayOf(month) >= APP_DAY ? LAST : APP_DAY) * store.state.minutes);
      button.setAttribute('aria-label', `${own.title}, ${own.note}, ${own.total}`);
      draw(svg, month, (size.width || 130) / SPAN, (size.height || 26) / TALL, 3);
    }
  };
  app.addEventListener('click', event => {
    const button = event.target.closest('[data-app-month]');
    if (!button) return;
    picked = Number(button.dataset.appMonth); paintApp();
  });

  const paintWords = () => {
    const words = wordsFor(store.state);
    for (const place of $$('[data-out]')) place.textContent = words[place.dataset.out];
    lines.forEach((at, month) => {
      const sum = runningAt(year.days, monthEnd(month));
      at.total.innerHTML = totalHtml(sum);
      at.button.setAttribute('aria-label', `${MONTHS[month]}, ${hoursText(sum)} by the end of the month. Go there`);
      at.offs.innerHTML = offHtml(month, store.state.away);
    });
    const items = $$('.yr-words li'), text = monthWords(store.state, year.days);
    items.forEach((item, month) => { item.textContent = text[month]; });
    soFar.textContent = soFarText(runningAt(year.days, position));
  };

  bindControls(store, {root, describe: (was, is, {kind}) => {
    const sum = state => total({...state, missed: state.away.length}).minutes;
    return kind === 'undo' ? `Undone: ${hoursText(sum(is))} a year.` : `${hoursText(Math.abs(sum(is) - sum(was)))} ${sum(is) > sum(was) ? 'more' : 'less'} ${is.away.length === was.away.length ? 'a year' : 'in the year'}.`;
  }});
  store.subscribe(state => {
    from.set(now); splitFrom = split;
    year = yearOf(state);
    change = performance.now();
    root.classList.add('has-change');
    measure(); paintWords(); paintWeekButton(); paintApp();
    if (open !== null) fillPanel();
    wake();
  });

  const settle = () => { measure(); readScroll(); paintAll(); paintApp(); wake(); };
  root.classList.add('is-live');
  measure(); readScroll();
  shown = target;
  for (let day = 0; day < LAST; day++) lit[day] = still && day < LAST ? 1 : 0;
  paintLight(); paintWords(); settle(); tellPosition();
  addEventListener('scroll', () => { readScroll(); wake(); }, {passive: true});
  new ResizeObserver(settle).observe(page);
  addEventListener('resize', settle);
}

if (typeof document !== 'undefined') {
  const root = document.querySelector('.yr');
  if (root) start(root);
}

