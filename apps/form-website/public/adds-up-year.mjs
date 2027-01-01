import {MONTHS, MONTH_DAYS, WEEKS, count, createStore, dateOf, firstDayOf, hoursText, oftenText, sessionsText, sums, total, yearDays} from './adds-up-model.mjs';
import {bindControls, reducedMotion} from './adds-up-controls.mjs';

/**
 * A year written out as twelve lines. The page builder draws the finished example with
 * these functions; the browser uses the same ones to redraw it as the visitor scrolls.
 * One stroke is one session, and its height is the minutes, counted from zero.
 */
export const EXAMPLE = {often: 2, minutes: 30, away: [10, 31]};
const REASONS = {10: 'Sick', 31: 'Away'};
/** "August 6 to 12", or "Jul 30 to Aug 5" when a week crosses into the next month. */
export function weekName(week, brief = false) {
  const a = dateOf(week * 7), b = dateOf(week * 7 + 6), name = month => brief || a.month !== b.month ? MONTHS[month].slice(0, 3) : MONTHS[month];
  return `${name(a.month)} ${a.date} to ${a.month === b.month ? '' : `${name(b.month)} `}${b.date}`;
}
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
/* The same few pixels are part of every stroke, so five minutes is a clear mark and each step up still shows. */
const EVERY = 3;
/* Quick through the middle, where two colors mix. Into the brown of autumn and out of it the light takes its time. */
const FADES = ['.45s', '.45s', '.8s', '.8s'], CURVE = 'cubic-bezier(.7,0,.3,1)';
const near = value => Math.round(value * 100) / 100;

/** One line's paths. `tall(day, slot)` is the minutes to draw; `lit(day)` how much of it is done, 0 to 1.
 *  `lift` is added to every session, and the minutes above it are fitted into what is left of the line. */
export function linePaths(month, {tall, lit, open, heat = () => 1, half = 3, split = .25, lift = 0}) {
  const first = firstDayOf(month);
  let ahead = '', done = '', dots = '', passed = '';
  const warm = ['', '', ''], least = Math.min(half, 2.4);
  for (let day = first; day < first + MONTH_DAYS[month]; day++) {
    const x = PLACES[day], part = lit(day);
    if (!open(day) && tall(day, 0) < least) { const dot = `M${near(x)} ${BASE - 1.5}h.01`; if (part > .5) passed += dot; else dots += dot; }
    for (const slot of [0, 1]) {
      const real = tall(day, slot);
      if (real < least) continue;
      const height = real * (1 - lift / BASE) + lift * Math.min(1, real / 5);
      const at = near(x + (slot ? split : -split)), foot = BASE - Math.min(half, height / 2);
      if (part < .995) ahead += `M${at} ${near(foot)}V${near(Math.min(foot - .01, BASE - height + half))}`;
      if (part <= .02) continue;
      const stroke = `M${at} ${near(foot)}V${near(Math.min(foot - .01, BASE - height * part + half))}`, glow = heat(day);
      if (glow > .86) done += stroke; else warm[Math.max(0, Math.min(2, Math.floor(glow / .29)))] += stroke;
    }
  }
  return {ahead, done, dots, passed, warm};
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
    return [{week, text: REASONS[week] ?? 'Off', x: near(((PLACES[inside[0]] + PLACES[inside.at(-1)]) / 2 - .5) / SPAN * 100)}];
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
export const brief = minutes => minutes % 60 && minutes > 60 ? lineTotal(minutes) : hoursText(minutes);
export const soFarText = minutes => `${brief(minutes)}<span class="yr-wide"> so far</span>`;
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
    result: hoursText(year.minutes), resultRest: 'a year',
    sum: `${often}<span class="yr-a-week"> a week</span> × ${year.kept} weeks × ${minutes} minutes`,
    rest: missed ? `${capital(weeksOff(missed))}.<span class="yr-full"> A full <span class="yr-a-week">52 weeks would be</span><span class="yr-brief">year is</span> ${brief(full.minutes)}.</span>` : `${sessionsText(year.sessions)}, with no weeks off.`,
    end: `${capital(oftenText(often))} for ${minutes}\u00a0minutes comes to ${hoursText(year.minutes).replace(/ (?=hour|minute)/g, '\u00a0')} in a year.`,
    endSessions: sum.sessions, endHours: sum.year,
    endRest: missed
      ? `Missed weeks are normal, and the total keeps growing after them. This year already leaves out ${small[missed] ?? missed} ${missed === 1 ? 'week' : 'weeks'}. All 52 weeks would be ${hoursText(full.minutes)}.`
      : `Missed weeks are normal, and the total keeps growing after them. With two weeks off this year would still be ${hoursText(total({often, minutes, missed: 2}).minutes)}.`,
    visits: visits > 1 && visits <= 100 ? `Your year is about the same time as ${count(visits)} one-hour appointments. This compares time only, not care.` : '',
  };
}
/** "September 24", or "Sep 24" where there is little room. */
export const dateHtml = day => { const {month, date} = dateOf(day), name = MONTHS[month]; return `<span class="d-wide">${name}</span><span class="d-tiny">${name.slice(0, 3)}</span> ${date}`; };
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
/** "31 h 30 m so far, 50 h planned" */
export const appYear = days => `<span>${lineTotal(runningAt(days, APP_DAY))} so far,</span> <span>${lineTotal(runningAt(days, LAST))} planned</span>`;
export function appPaths(state, month, {half, lift = 0, year = yearOf(state)}) {
  return linePaths(month, {...year, half, lift, lit: day => day < APP_DAY ? 1 : 0});
}

/* ---- In the browser ---- */

const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
const ease = t => 1 - (1 - t) ** 3;

function start(root) {
  const $ = selector => root.querySelector(selector), $$ = selector => [...root.querySelectorAll(selector)];
  /* With very large text on a narrow screen the year is taller than the window, so it is an ordinary page:
     the slider and the month names move the date, and scrolling only scrolls. */
  const tall = matchMedia('(max-width: 19rem)').matches, still = reducedMotion() || tall;
  root.classList.toggle('is-tall', tall);
  const track = $('.yr-track'), move = $('.yr-move'), page = $('.yr-page'), slider = $('.yr-slider'), whole = $('[data-whole]');
  const dateText = $('[data-date]'), soFar = $('[data-sofar]'), weekButton = $('[data-week-toggle]'), panel = $('.yr-week');
  const lights = $$('.yr-light i');
  const lines = $$('.yr-line').map(line => ({line, svg: line.querySelector('svg'), total: line.querySelector('.yr-total'), offs: line.querySelector('.yr-offs'), button: line.querySelector('button'),
    ahead: line.querySelector('.p-ahead'), done: line.querySelector('.p-done'), warm: [1, 2, 3].map(at => line.querySelector(`.p-warm-${at}`)), dots: line.querySelector('.p-dots'), passed: line.querySelector('.p-passed'), mark: line.querySelector('.p-mark')}));
  const store = createStore(EXAMPLE);
  let year = yearOf(store.state);

  /* What is on screen now, eased toward what should be there. */
  const now = new Float32Array(LAST * 2), from = new Float32Array(LAST * 2), lit = new Float32Array(LAST), heat = new Float32Array(LAST);
  let split = year.split, splitFrom = split, change = 0, wave = .75;
  const goal = (day, slot) => year.tall(day, slot);
  for (let day = 0; day < LAST; day++) for (const slot of [0, 1]) now[day * 2 + slot] = goal(day, slot);

  let target = still ? LAST : FIRST, shown = target, position = 0, fill = 1, half = 3, frame = 0, before = 0, lift = 0;
  let changed = false, open = null, opened = 0, hovered = null;
  /* A second tap that comes at once is not a choice: a press by finger or mouse waits half a second, keys never do. */
  let quiet = 0;
  const tooSoon = event => event.detail > 0 && event.timeStamp < quiet;
  const hush = event => { quiet = event.timeStamp + 500; };

  const measure = () => {
    const box = lines[0].svg.getBoundingClientRect();
    if (!box.width) return;
    const day = box.width / SPAN, minute = box.height / TALL, twice = store.state.often === 14;
    const wide = Math.min(twice ? clamp(day * .27, 2, 5) : clamp(day * .36, 3.4, 6.5), Math.max(3.4, store.state.minutes * minute));
    half = wide / 2 / minute;
    lift = EVERY / minute;
    page.style.setProperty('--foot', `${near((TALL - BASE) * minute)}px`);
    page.style.setProperty('--w', `${near(wide)}px`);
    fill = Math.max(1, track.getBoundingClientRect().bottom + scrollY - innerHeight * 1.45);
  };
  const paintLine = month => {
    const at = lines[month], d = linePaths(month, {tall: (day, slot) => now[day * 2 + slot], lit: day => lit[day], heat: day => heat[day], open: year.open, half, lift, split});
    at.warm.forEach((path, step) => path.setAttribute('d', d.warm[step]));
    for (const name of ['ahead', 'done', 'dots', 'passed']) at[name].setAttribute('d', d[name]);
  };
  const paintAll = () => { for (let month = 0; month < 12; month++) paintLine(month); };

  const readScroll = () => { if (!still) target = FIRST + (LAST - FIRST) * clamp(scrollY / fill, 0, 1); };
  const tellPosition = () => {
    const pos = Math.floor(shown + .02);
    if (pos === position) return;
    position = pos;
    dateText.innerHTML = dateHtml(pos - 1);
    soFar.innerHTML = soFarText(runningAt(year.days, pos));
    lines.forEach(({line}, month) => { line.classList.toggle('is-done', pos >= monthEnd(month)); line.classList.toggle('is-now', pos > firstDayOf(month) && pos < monthEnd(month)); });
    whole.textContent = pos >= LAST ? 'Back to January' : 'Show the whole year';
    slider.setAttribute('aria-valuetext', `${dateOf(pos - 1).text}, ${hoursText(runningAt(year.days, pos))} so far`);
    paintWeekButton();
  };
  const currentWeek = () => Math.min(WEEKS - 1, Math.floor((position - 1) / 7));
  const offText = (week, brief) => store.state.away.includes(week) ? `Put ${weekName(week, brief)} back` : `Take ${weekName(week, brief)} off`;
  let pointing = false;
  const paintWeekButton = () => {
    const week = currentWeek();
    weekButton.innerHTML = `<span class="yr-long">${offText(week)}</span><span class="yr-short">${offText(week, true)}</span>`;
    if (pointing && open === null) markWeek(week);
    /* The open card already offers the same week. */
    root.classList.toggle('has-week-open', open === week && document.activeElement !== weekButton);
  };
  /* A season starts on its first day but leaves only eight days before it, so a resting thumb never flips the light.
     Only one layer fades: the new season over the old one, or the old one away from what is already under it. */
  let season = -1;
  const paintLight = () => {
    if (still) return;
    const at = [2, 5, 8, 11].filter((month, index) => target > firstDayOf(month) - (season > index ? 8 : 0)).length, was = season;
    if (at === was) return;
    season = at;
    const top = Math.max(at, was), time = FADES[top - 1];
    lights.forEach((light, index) => {
      const layer = index + 1;
      if (was >= 0 && at > was && layer <= was) return;
      light.style.transition = was < 0 ? 'none' : layer === top ? `opacity ${time} ${CURVE}` : at > was ? `opacity 0s ${time}` : 'none';
      light.style.opacity = layer <= at ? 1 : 0;
    });
  };

  let moving = false;
  const follow = (values, day, want, share) => {
    const had = values[day], gap = want - had;
    if (Math.abs(gap) < .004) return false;
    values[day] = still || Math.abs(gap) < .02 ? want : had + gap * (1 - Math.exp(-share));
    if (values[day] !== want) moving = true;
    return true;
  };
  const tick = time => {
    const passed = Math.min(50, time - (before || time - 16));
    before = time;
    let busy = false;
    const dirty = new Set();
    if (still && shown !== target) shown = target;
    paintLight();
    if (shown !== target) {
      shown += (target - shown) * (1 - Math.exp(-passed / 85));
      if (Math.abs(target - shown) < .03) shown = target; else busy = true;
    }
    move.style.setProperty('--at', `${near((shown - FIRST) / (LAST - FIRST) * 100)}%`);
    /* A session rises over its own day of scrolling, then warms to full light over the next two. */
    moving = false;
    for (let day = 0; day < LAST; day++) {
      const age = shown + .02 - day;
      if (follow(lit, day, clamp(age, 0, 1), passed / 80) | follow(heat, day, clamp(age / 2.2, 0, 1), passed / 240)) dirty.add(dateOf(day).month);
    }
    if (moving) busy = true;
    if (change) {
      const since = time - change;
      let going = false;
      for (let day = 0; day < LAST; day++) for (const slot of [0, 1]) {
        const index = day * 2 + slot, t = still ? 1 : clamp((since - day * wave) / 420, 0, 1);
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
      /* Reading on closes the card. */
      if (Math.abs(shown - opened) > 16) closeWeek();
    }
    frame = busy ? requestAnimationFrame(tick) : 0;
    if (!busy) before = 0;
  };
  const wake = () => { frame ||= requestAnimationFrame(tick); };

  /** The one way to move: scroll there, and let the scroll position draw the year. */
  let glide = 0;
  const goTo = (days, calm = true) => {
    const pos = clamp(days, FIRST, LAST);
    if (still) {
      target = pos; wake();
      /* Nothing glides here, so the year itself has to be on screen when it changes. */
      const box = page.getBoundingClientRect();
      if (calm && !tall && (box.top < 0 || box.bottom > innerHeight)) scrollBy(0, $('.yr-scene').getBoundingClientRect().bottom - innerHeight);
      return;
    }
    const top = pos === FIRST ? 0 : pos === LAST ? Math.ceil(fill) + 2 : Math.ceil((pos + .12 - FIRST) / (LAST - FIRST) * fill);
    glide = 0;
    if (!calm) { scrollTo(0, top); readScroll(); wake(); return; }
    /* A whole year takes about three seconds to write, a few weeks well under one. */
    const begin = scrollY, far = Math.abs(top - begin), time = 380 + 2500 * Math.min(1, far / fill), run = performance.now();
    const step = at => {
      if (glide !== run) return;
      const part = clamp((at - run) / time, 0, 1);
      scrollTo(0, begin + (top - begin) * (part < .5 ? 2 * part * part : 1 - 2 * (1 - part) ** 2));
      if (part < 1) requestAnimationFrame(step); else glide = 0;
    };
    if (far > 1) { glide = run; requestAnimationFrame(step); }
  };
  /* The visitor's own scrolling always wins. */
  for (const name of ['wheel', 'touchstart', 'pointerdown', 'keydown']) addEventListener(name, event => { if (event.timeStamp >= quiet || !event.target.closest?.('.yr-lines')) glide = 0; }, {passive: true, capture: true});

  /* A week: tap it to go there and to take it off or put it back. */
  const markWeek = week => {
    lines.forEach(({mark}, month) => {
      const inside = week === null ? [] : [0, 1, 2, 3, 4, 5, 6].map(add => week * 7 + add).filter(day => day < LAST && dateOf(day).month === month);
      mark.setAttribute('d', inside.length ? `M${near(PLACES[inside[0]] - .3)} ${TALL - .5}H${near(PLACES[inside.at(-1)] + .3)}` : '');
    });
  };
  const fillPanel = () => {
    const off = store.state.away.includes(open), days = year.days.slice(open * 7, open * 7 + 7), sessions = days.reduce((sum, day) => sum + day.done, 0);
    panel.querySelector('[data-week-name]').textContent = weekName(open);
    panel.classList.toggle('is-changed', changed);
    const week = hoursText(sessions * store.state.minutes), all = hoursText(runningAt(year.days, LAST));
    const lost = hoursText(store.state.often * store.state.minutes);
    panel.querySelector('[data-week-text]').textContent = off
      ? changed ? `${lost} less. The year is now ${all}.` : `${REASONS[open] ?? 'A week off'}. The year is still ${all}.`
      : changed ? `${week} more. The year is now ${all}.` : `${sessionsText(sessions)}, ${week}.`;
    panel.querySelector('[data-week-label]').textContent = changed ? 'Undo' : off ? 'Put this week back' : 'Take this week off';
  };
  /** The card opens beside its week, wherever the page is now; neither the page nor the date moves. */
  const openWeek = (week, month) => {
    open = week; opened = shown; changed = false;
    root.classList.remove('has-panel-undo');
    markWeek(week); fillPanel();
    panel.hidden = false;
    const home = page.getBoundingClientRect(), line = lines[month].svg.getBoundingClientRect(), box = panel.getBoundingClientRect();
    const middle = line.left - home.left + PLACES[Math.min(LAST - 1, week * 7 + 3)] / SPAN * line.width;
    panel.style.left = `${clamp(middle - box.width / 2, 0, home.width - box.width)}px`;
    /* A change can add a line of words, so there has to be room for that too. Above its week the card is held by its foot. */
    const room = panel.offsetHeight + 28, below = tall || line.bottom + 8 + room <= innerHeight - 4, over = !tall && line.top - 6 - room >= 4;
    const above = over && (month > 6 || !below);
    panel.style.top = above ? 'auto' : `${(below ? line.bottom + 8 : Math.max(4, innerHeight - 4 - room)) - home.top}px`;
    panel.style.bottom = above ? `${home.bottom - line.top + 6}px` : 'auto';
    /* On the long page of very large text the card is always under its week, and comes into view if it is not. */
    if (tall) panel.scrollIntoView({block: 'nearest'});
    paintWeekButton();
  };
  function closeWeek() { if (open === null) return; const inside = panel.contains(document.activeElement); open = null; changed = false; panel.hidden = true; root.classList.remove('has-panel-undo'); markWeek(null); paintWeekButton(); if (inside) slider.focus({preventScroll: true}); }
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
    button.addEventListener('click', event => { if (tooSoon(event)) return; hush(event); closeWeek(); goTo(monthEnd(month)); });
    area.addEventListener('click', event => {
      const week = weekAt(event, month);
      if (tooSoon(event) || week === open) return;
      hush(event);
      openWeek(week, month);
    });
    area.addEventListener('pointermove', event => {
      if (event.pointerType !== 'mouse' || open !== null) return;
      const week = weekAt(event, month);
      if (week !== hovered) markWeek(hovered = week);
    });
    area.addEventListener('pointerleave', () => { hovered = null; if (open === null) markWeek(null); });
  });
  panel.querySelector('[data-week-change]').addEventListener('click', event => { if (tooSoon(event)) return; hush(event); if (changed) store.undo(); else toggleWeek(open); });
  panel.querySelector('[data-week-close]').addEventListener('click', event => { if (!tooSoon(event)) closeWeek(); });
  document.addEventListener('keydown', event => { if (event.key === 'Escape') closeWeek(); });
  document.addEventListener('click', event => { if (open !== null && !event.target.closest('.yr-week, .yr-days, .yr-undo, .au-step')) closeWeek(); });
  weekButton.addEventListener('click', event => { if (tooSoon(event)) return; hush(event); toggleWeek(currentWeek()); });
  for (const [name, on] of [['pointerenter', true], ['focus', true], ['pointerleave', false], ['blur', false]]) weekButton.addEventListener(name, event => {
    if (event.pointerType === 'touch') return;
    pointing = on;
    if (open === null) markWeek(on ? currentWeek() : null);
  });
  whole.addEventListener('click', () => { closeWeek(); goTo(position >= LAST ? FIRST : LAST); });
  slider.addEventListener('input', () => goTo(Number(slider.value) >= 364 ? LAST : Number(slider.value), false));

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
    app.querySelector('[data-app-year]').innerHTML = appYear(year.days);
    const draw = (svg, month, pxDay, pxMinute, most) => {
      const twice = store.state.often === 14, wide = Math.min(clamp(pxDay * (twice ? .33 : .5), 1.2, most), Math.max(1.2, store.state.minutes * pxMinute));
      const d = appPaths(store.state, month, {half: wide / 2 / pxMinute, lift: EVERY / pxMinute, year});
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
    /* Only a tap here is spoken from here; a change of plan is already spoken beside the total. */
    const head = app.querySelector('.app-head');
    head.setAttribute('aria-live', 'polite');
    picked = Number(button.dataset.appMonth); paintApp();
    setTimeout(() => head.removeAttribute('aria-live'), 1500);
  });

  const paintWords = () => {
    const words = wordsFor(store.state);
    for (const place of $$('[data-out]')) place.innerHTML = tall ? words[place.dataset.out].replaceAll('\u00a0', ' ') : words[place.dataset.out];
    $('.yr-compare').hidden = !words.visits;
    $('.yr-result').classList.toggle('is-long', words.result.includes('hour') && words.result.includes('minute'));
    lines.forEach((at, month) => {
      const sum = runningAt(year.days, monthEnd(month));
      at.total.textContent = lineTotal(sum);
      at.button.setAttribute('aria-label', `${MONTHS[month]}, ${hoursText(sum)} by the end of the month. Go there`);
      const offs = offHtml(month, store.state.away);
      if (at.offText !== offs) at.offs.innerHTML = at.offText = offs;
    });
    const items = $$('.yr-words li'), text = monthWords(store.state, year.days);
    items.forEach((item, month) => { item.textContent = text[month]; });
    position = 0;
    tellPosition();
  };

  bindControls(store, {root, describe: (was, is, {kind}) => {
    const sum = state => total({...state, missed: state.away.length}).minutes;
    return kind === 'undo' ? `Undone: ${hoursText(sum(is))} a year.` : `${brief(Math.abs(sum(is) - sum(was)))} ${sum(is) > sum(was) ? 'more' : 'less'} ${is.away.length === was.away.length ? 'a year' : 'in the year'}.`;
  }});
  let settling = 0;
  store.subscribe((state, {kind, before: was}) => {
    changed = kind === 'set' && open !== null && state.away.includes(open) !== was.away.includes(open);
    from.set(now); splitFrom = split;
    year = yearOf(state);
    change = performance.now();
    /* A new plan runs down the page like a line being read; a single week simply changes. */
    wave = state.away.length === was.away.length ? .75 : 0;
    root.classList.toggle('has-change', store.canUndo);
    /* "Undone" has been read after a few seconds; then the words about weeks off come back. */
    clearTimeout(settling);
    root.classList.remove('is-settled');
    if (kind === 'undo') settling = setTimeout(() => root.classList.add('is-settled'), 4000);
    root.classList.toggle('has-panel-undo', changed);
    measure(); paintWords(); paintWeekButton(); paintApp();
    if (open !== null) fillPanel();
    wake();
  });

  /* The last Undo hides its own button, so focus goes back to the first choice that can change. */
  root.addEventListener('click', event => {
    if (event.target.closest('.yr-undo [data-undo]') && !store.canUndo) $('[data-by]:not([aria-disabled=true])').focus({preventScroll: true});
  });

  /* An address that names a part below is followed again once the page has grown, unless the reader has moved on. */
  const part = /^#[\w-]+$/.test(location.hash) && document.getElementById(location.hash.slice(1));
  const follows = part && root.contains(part) && (scrollY < 4 || Math.abs(part.getBoundingClientRect().top - 24) < 48 || (scrollY + innerHeight > document.documentElement.scrollHeight - 4 && part.getBoundingClientRect().top > 0));
  /* The browser would still jump there by itself once a slow script is done, so the name is let go. */
  if (part && !follows) try { history.replaceState(history.state, '', location.pathname + location.search); } catch { /* a closed frame keeps its address */ }
  const settle = () => { measure(); readScroll(); paintAll(); paintApp(); wake(); };
  root.classList.add('is-live');
  measure(); readScroll();
  shown = target;
  for (let day = 0; day < LAST; day++) lit[day] = still && day < LAST ? 1 : 0;
  paintLight(); paintWords(); settle(); tellPosition();
  if (follows) part.scrollIntoView();
  addEventListener('scroll', () => { readScroll(); wake(); }, {passive: true});
  new ResizeObserver(settle).observe(page);
  addEventListener('resize', settle);
}

if (typeof document !== 'undefined') {
  const root = document.querySelector('.yr');
  if (root) start(root);
}

