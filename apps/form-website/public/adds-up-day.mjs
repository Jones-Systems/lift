import {createStore, step, count, hoursText, hoursShort, difference} from './adds-up-model.mjs';
import {reducedMotion, whenSeen} from './adds-up-controls.mjs';
import {MOMENTS, SIZES, DAYS, MISSED, USUAL_DAYS, EXAMPLE, momentOf, momentYear, momentSum, yearMinutes, weekText, keptText, awayText, missedText, missedNote, missedGap, minutesBy, shareText, endTitle, endText,
  scaleFor, weeklyOf, keptByWeek, missedWeeks, bandsAtEnd, hourMarks, markText, spread, placedList, daysText, minutesText, appSums, weekSoFar, lightAt} from './adds-up-day-model.mjs';

const $ = (selector, from = document) => from.querySelector(selector);
const $$ = (selector, from = document) => [...from.querySelectorAll(selector)];
const by = (selector, key) => Object.fromEntries($$(selector).map(item => [item.dataset[key], item]));
const store = createStore(EXAMPLE);
const rows = by('[data-moment]', 'moment'), leads = by('[data-lead] path', 'leadOf'), dayLeads = by('[data-day-lead] path', 'leadOf'), labelOf = by('[data-label]', 'label');
const band = $('[data-band]'), plot = $('[data-plot]'), live = $('[data-live]'), pinned = $('[data-pinned]'), where = $('[data-where]'), body = document.body;
const ticked = new Set(['breakfast']);
let open = 'breakfast', said = null, showAll = false, lastUndone = null;
store.subscribe((state, info) => { if (info.kind === 'undo') lastUndone = info.note; });
document.documentElement.classList.add('is-live');
const put = (selector, text, root = document) => { for (const item of $$(selector, root)) if (item.textContent !== text) item.textContent = text; };
const wideScreen = matchMedia('(min-width:74rem)');
const hourHeight = () => band.offsetHeight / 16;
const flash = (item, name, length = 700) => { item.classList.remove(name); void item.offsetWidth; item.classList.add(name); setTimeout(() => item.classList.remove(name), length); };

/* ---------- The words of the day make room, and the labels follow the last bar ---------- */
const SPAN = 900, roomy = matchMedia('(min-width:40rem)'), ease = t => 1 - (1 - t) ** 3, part = (t, from, to) => ease(Math.min(1, Math.max(0, (t - from) / (to - from))));
let now = null, aim = null, frame = 0, wasTight = false;
const fresh = new Set();
const mix = (a, b, t) => Object.fromEntries(Object.keys(b).map(key => [key, a[key] + (b[key] - a[key]) * t]));
function draw({push, middle, label}) {
  const hour = hourHeight(), wide = $('[data-day-lead]').clientWidth;
  for (const {id, at} of MOMENTS) {
    const y = at * hour + 6, top = label[id] * 1000, from = middle[id] * 1000;
    rows[id].style.setProperty('--push', push[id].toFixed(1));
    dayLeads[id].setAttribute('d', push[id] < 2 ? '' : `M2 ${y}C${wide * .7} ${y} ${wide * .3} ${y + push[id]} ${wide} ${y + push[id]}`);
    labelOf[id].style.top = `${label[id] * 100}%`;
    leads[id].setAttribute('d', labelOf[id].hidden ? '' : `M4 ${from}C12 ${from} 8 ${top} 17 ${top}`);
  }
  $('[data-day-end]').style.setProperty('--push', push.end.toFixed(1));
  band.parentElement.style.setProperty('--more', push.end.toFixed(1));
}
function travel(goal) {
  cancelAnimationFrame(frame);
  aim = goal;
  if (!now || reducedMotion()) { now = goal; draw(now); return; }
  // A new name waits in its own place and fades in once the others have made room.
  const own = key => ({...now[key], ...Object.fromEntries([...fresh].map(id => [id, goal[key][id]]))});
  const from = {push: now.push, middle: own('middle'), label: own('label')}, began = performance.now();
  const run = time => {
    const t = Math.min(1, Math.max(0, (time - began) / SPAN)), room = part(t, 0, .36), follow = part(t, .3, 1);
    now = t === 1 ? goal : {push: mix(from.push, goal.push, room), middle: mix(from.middle, goal.middle, follow), label: mix(from.label, goal.label, follow)};
    draw(now);
    if (t < 1) frame = requestAnimationFrame(run);
  };
  frame = requestAnimationFrame(run);
}
/**
 * The band never stretches. Words that would run into the next moment move that moment's words down a little.
 * On a phone, words that have moved away from their place in the band say the time themselves.
 */
function pushes() {
  const hour = hourHeight(), rem = hour / 6.25, result = {};
  let floor = 0;
  for (const {id, at} of [...MOMENTS, {id: 'end', at: 16}]) {
    const top = at * hour;
    result[id] = Math.max(0, floor - top);
    const away = !roomy.matches && id !== 'end' && result[id] > .9 * rem;
    if (away) result[id] += 1.45 * rem;
    rows[id]?.classList.toggle('is-away', away);
    floor = top + result[id] + (id === 'end' ? 0 : $('.mo-text', rows[id]).offsetHeight) + 1.3 * rem;
  }
  return result;
}
function target() {
  const plan = store.state, bands = bandsAtEnd(plan, scaleFor(yearMinutes(plan))), on = bands.filter(one => one.on);
  const rem = hourHeight() / 6.25, tight = on.length * 2.3 * rem > plot.clientHeight;
  plot.style.setProperty('--count', on.length);
  if (plot.classList.toggle('is-tight', tight) !== wasTight) { wasTight = tight; paintMarks(plan, scaleFor(yearMinutes(plan))); }
  // On a phone, short names follow a line of their own that says what they are.
  const head = tight && !roomy.matches ? [0] : [], tops = spread([...head, ...on.map(one => one.middle)], Math.min((tight ? 1.14 : 2.3) * rem / plot.clientHeight, 1 / Math.max(1, on.length + head.length))).slice(head.length);
  return {push: pushes(), middle: Object.fromEntries(bands.map(one => [one.id, one.middle])), label: Object.fromEntries(bands.map(one => [one.id, one.on ? tops[on.indexOf(one)] : one.middle]))};
}

/* ---------- The year: a few numbers, and the style sheet grows the bars ---------- */
let before = yearMinutes(store.state);
function paintYear(plan, year) {
  const kept = keptByWeek(plan.missed), off = new Set(missedWeeks(plan.missed)), scale = scaleFor(year), weekly = Object.entries(weeklyOf(plan)), top = placedList(plan)[0]?.id;
  plot.classList.toggle('is-back', year < before);
  before = year;
  for (const place of $$('[data-numbers]')) {
    // The small picture on the phone always fills its height.
    place.style.setProperty('--scale', place === plot ? scale : year / 60 || 1);
    place.style.setProperty('--some', year ? 1 : 0);
    for (const [id, minutes] of weekly) {
      place.style.setProperty(`--m-${id}`, minutes);
      // A fine line parts one moment from the next. The one on top needs none.
      place.style.setProperty(`--l-${id}`, id === top ? 'transparent' : 'var(--edge)');
    }
    for (const bar of $$('[data-week]', place)) {
      const week = Number(bar.dataset.week), missed = off.has(week);
      bar.style.setProperty('--on', missed ? 0 : 1);
      // The app's own week adds what is done so far to the weeks before it.
      bar.style.setProperty('--k', bar.classList.contains('is-now') ? kept[week - 1] : kept[week]);
    }
  }
  paintMarks(plan, scale);
  $('[data-empty]').hidden = Boolean(year);
}

/** One quiet mark on a phone, two where there is room, and never one that would run off the edge. */
function paintMarks(plan, scale) {
  const places = $$('[data-mark]'), marks = hourMarks(plan, scale), pitch = $('.wks', plot).offsetWidth / 52, rem = hourHeight() / 6.25;
  // The name of a mark stands to the left of its bar, clear of the page edge and of the sum above the first weeks.
  const low = $('.yr-sum').getBoundingClientRect().bottom - plot.getBoundingClientRect().top;
  const fits = one => {
    const left = (one.week - 1) * pitch - (markText(one.hours).length * .5 + 1.6) * rem, high = (1 - one.share) * plot.clientHeight - 1.15 * rem;
    return left > 0 && (high > low || left > (roomy.matches ? 21 : high > low - 2.6 * rem ? 5.4 : 10.4) * rem);
  };
  const room = marks.filter(fits).slice(0, plot.clientHeight < 11 * rem ? 1 : 2);
  places.forEach((mark, index) => {
    const one = room[index];
    const place = one ? `--mw:${one.week};--my:${one.share}` : '';
    mark.hidden = !one;
    if (!one || mark.dataset.at === place) return;
    // A mark comes back in its new place once the bars have reached it.
    if (mark.dataset.at) flash(mark, 'is-moved', 1100);
    mark.dataset.at = place;
    mark.style.cssText = place;
    mark.textContent = markText(one.hours);
  });
}

/* ---------- Words ---------- */
function paintStepper(group, list, value, text) {
  put('output', text, group);
  $('[data-by="-1"]', group).setAttribute('aria-disabled', String(value === list[0]));
  $('[data-by="1"]', group).setAttribute('aria-disabled', String(value === list.at(-1)));
}
function freeNear(id, way) {
  const index = MOMENTS.findIndex(one => one.id === id), side = way < 0 ? MOMENTS.slice(0, index).reverse() : MOMENTS.slice(index + 1);
  return side.find(one => !store.state.placed[one.id]);
}
function paint() {
  const plan = store.state, year = yearMinutes(plan);
  for (const moment of MOMENTS) {
    const {id, name} = moment, row = rows[id], set = plan.placed[id], one = {...moment, minutes: set?.minutes ?? moment.suits, days: set?.days ?? USUAL_DAYS};
    const isOpen = Boolean(set) && open === id, change = $('[data-open]', row), bold = document.createElement('b');
    row.dataset.state = set ? 'placed' : 'empty';
    row.style.setProperty('--size', one.minutes);
    row.classList.toggle('is-open', isOpen);
    change.setAttribute('aria-expanded', String(isOpen));
    change.setAttribute('aria-label', isOpen ? `Close, ${name}` : `Change ${name}`);
    change.textContent = isOpen ? 'Close' : 'Change';
    bold.textContent = hoursText(momentYear(one, plan.missed));
    $('[data-says]', row).replaceChildren(`${minutesText(one.minutes)}, ${daysText(one.days)}: `, bold, ' in the year.');
    put('[data-sum]', momentSum(one, plan.missed), row);
    paintStepper($(`[data-step="minutes:${id}"]`, row), SIZES, one.minutes, minutesText(one.minutes));
    paintStepper($(`[data-step="days:${id}"]`, row), DAYS, one.days, daysText(one.days));
    for (const button of $$('[data-move]', row)) button.disabled = !freeNear(id, Number(button.dataset.move));
    if (set && labelOf[id].hidden && now) { fresh.add(id); for (const item of [labelOf[id], leads[id]]) flash(item, 'is-come', 1000); }
    if (!set) fresh.delete(id);
    labelOf[id].hidden = !set;
    if (set) put('[data-label-hours]', hoursShort(momentYear(one, plan.missed)), labelOf[id]);
  }
  put('[data-total]', hoursText(year));
  $('[data-fit]').style.setProperty('--len', hoursText(year).length);
  put('[data-year-week]', weekText(plan));
  put('[data-year-kept]', keptText(plan));
  put('[data-year-away]', awayText(plan));
  $('[data-to-missed]').hidden = !plan.missed;
  put('[data-share]', shareText(plan));
  put('[data-end-title]', endTitle(plan));
  put('[data-end-text]', endText(plan));
  put('[data-off-says]', missedNote(plan.missed));
  for (const cell of $$('[data-by-week]')) cell.textContent = hoursShort(minutesBy(plan, Number(cell.dataset.byWeek)));
  for (const group of $$('[data-step="missed"]')) paintStepper(group, MISSED, plan.missed, missedText(plan.missed));
  for (const place of $$('[data-moment],[data-missed]')) {
    const here = said && (place.dataset.moment ?? 'missed') === said.at, note = $('[data-note]', place);
    note.hidden = !here;
    if (place.dataset.moment === undefined) $('[data-off-says]', place).hidden = Boolean(here);
    if (here) { put('[data-note-text]', said.text, note); $('[data-undo]', note).hidden = !store.canUndo; }
  }
  paintYear(plan, year);
  paintApp();
}

/* ---------- The app page on the phone ---------- */
const today = $('[data-app-today]'), tickPattern = today.firstElementChild.cloneNode(true);
function paintApp() {
  const plan = store.state, list = placedList(plan), sums = appSums(plan, ticked), shown = showAll || list.length <= 4 ? list : list.slice(0, 3);
  for (const item of [...today.children]) if (!shown.some(one => one.id === item.dataset.id)) item.remove();
  shown.forEach((one, index) => {
    let item = [...today.children].find(child => child.dataset.id === one.id);
    if (!item) {
      item = tickPattern.cloneNode(true); item.dataset.id = one.id; $('button', item).dataset.tick = one.id;
      $('[data-app-name]', item).textContent = one.name;
      today.insertBefore(item, today.children[index] ?? null);
    }
    put('small', minutesText(one.minutes), item);
    $('button', item).setAttribute('aria-pressed', String(ticked.has(one.id)));
  });
  let more = $('[data-app-more]');
  if (list.length > 4) {
    if (!more) { more = document.createElement('button'); more.type = 'button'; more.className = 'app-more'; more.dataset.appMore = ''; today.after(more); }
    more.textContent = showAll ? 'Show fewer' : `Show all ${list.length}`;
    more.setAttribute('aria-expanded', String(showAll));
  } else more?.remove();
  put('[data-app-week]', sums.plannedWeek ? `${count(sums.week)} of ${count(sums.plannedWeek)} minutes` : '0 minutes');
  $('[data-app-bar]').style.width = `${sums.plannedWeek ? sums.week / sums.plannedWeek * 100 : 0}%`;
  put('[data-app-year]', hoursText(sums.year));
  const quiet = 'Nothing is placed in the day yet.', asks = 'Tap a session when it is done.', says = $('[data-app-note]');
  if (!list.length) says.textContent = quiet; else if (says.textContent === quiet) says.textContent = asks;
  for (const {id} of MOMENTS) $('[data-app-shape]').style.setProperty(`--e-${id}`, plan.placed[id] ? weekSoFar({id, ...plan.placed[id]}, ticked) : 0);
}

/* ---------- Changes ---------- */
/** The height that the pinned year covers. Nothing scrolls under it where the year stands beside the day or moves with the page. */
const roof = () => !wideScreen.matches && getComputedStyle(pinned).position === 'sticky' ? pinned.offsetHeight + 24 : 20;
/** Scrolls just enough to show a changed place, from its heading to its note with Undo. */
function reveal(place) {
  if (place.closest('[data-pinned]')) return false;
  const id = place.dataset.moment, words = $('.mo-text', place) ?? place, shift = id ? aim.push[id] - now.push[id] : 0, box = words.getBoundingClientRect();
  const over = roof(), floor = innerHeight - 20, bottom = box.bottom + shift, above = id ? 30 : 8;
  let top = Math.min(box.top + shift, place.getBoundingClientRect().top) - above;
  if (bottom - top > floor - over) top = box.top + shift - above;
  const way = top < over ? top - over : bottom > floor ? Math.min(bottom - floor, top - over) : 0;
  if (Math.abs(way) <= 2) return false;
  scrollBy({top: way, behavior: reducedMotion() ? 'auto' : 'smooth'});
  return true;
}
const inOrder = placed => ({placed: Object.fromEntries(MOMENTS.filter(({id}) => placed[id]).map(({id}) => [id, placed[id]]))});
function refresh(speak = true) {
  body.classList.remove('is-drawing');
  paint();
  travel(target());
  fresh.clear();
  if (speak && said) live.textContent = `${said.text} ${hoursText(yearMinutes(store.state))} in a year.`;
}
function change(patch, at, words, was = at) {
  const first = yearMinutes(store.state);
  if (!store.set(patch, {at, was})) return;
  said = {at, text: words(difference(first, yearMinutes(store.state)))};
  refresh();
}
function add(id) {
  open = id;
  change(inOrder({...store.state.placed, [id]: {minutes: momentOf(id).suits, days: USUAL_DAYS}}), id, gap => `Added. ${gap}`);
  flash(rows[id], 'is-new');
  $(`[data-step="minutes:${id}"] [data-by="1"]`, rows[id]).focus({preventScroll: true});
  reveal(rows[id]);
}
function takeOut(id) {
  const {[id]: gone, ...rest} = store.state.placed;
  open = null;
  change(inOrder(rest), id, gap => `Removed. ${gap}`);
  $('[data-add]', rows[id]).focus({preventScroll: true});
  reveal(rows[id]);
}
function move(id, to, slide = true) {
  const {[id]: set, ...rest} = store.state.placed;
  open = to;
  change(inOrder({...rest, [to]: set}), to, gap => `Moved to ${momentOf(to).time}. ${gap}`, id);
  if (slide) flash(rows[to], 'is-new');
  reveal(rows[to]);
}
const missedPlace = () => $$('[data-missed]').find(item => item.offsetParent);
function undo() {
  if (!store.undo()) return;
  const {at, was} = lastUndone, spot = at !== 'missed' && store.state.placed[was] ? was : at;
  if (at !== 'missed') open = store.state.placed[spot] ? spot : null;
  said = {at: spot, text: 'One step back.'};
  refresh();
  const place = spot === 'missed' ? missedPlace() : rows[spot];
  ['[data-undo]', '[data-add]', '[data-by]:not([aria-disabled=true])'].flatMap(kind => $$(kind, place)).find(button => button.offsetParent)?.focus({preventScroll: true});
  reveal(place);
}

/*
 * After a session is added, taken out, moved or opened, the words and the page shift. A second tap meant for the
 * button that was just there would land on another one, so taps and clicks in the day rest for a moment.
 * Keys, plus and minus, Undo and dragging never wait.
 */
const REST = 600;
let restUntil = 0, pressedAt = 0;
const rest = () => { restUntil = performance.now() + REST; };
document.addEventListener('pointerdown', () => { pressedAt = performance.now(); }, true);
document.addEventListener('click', event => {
  if (event.detail && pressedAt < restUntil && event.target.closest?.('.where-day,.off-after')) return;
  const hit = selector => event.target.closest?.(selector), id = hit('[data-moment]')?.dataset.moment, press = hit('[data-step] [data-by]');
  if (press) {
    if (press.getAttribute('aria-disabled') === 'true') return;
    const [field, which] = press.closest('[data-step]').dataset.step.split(':'), way = Number(press.dataset.by);
    if (field === 'missed') {
      const missed = step(MISSED, store.state.missed, way);
      change({missed}, 'missed', () => missedGap({...store.state, missed}));
      if (reveal(missedPlace())) rest();
      return;
    }
    const set = store.state.placed[which];
    change(inOrder({...store.state.placed, [which]: {...set, [field]: step(field === 'days' ? DAYS : SIZES, set[field], way)}}), which, gap => gap);
  } else if (hit('[data-to-missed]')) {
    event.preventDefault();
    $('[data-by]:not([aria-disabled=true])', missedPlace()).focus({preventScroll: true});
    if (!wideScreen.matches) $('#missed-weeks').scrollIntoView({behavior: reducedMotion() ? 'auto' : 'smooth'});
  } else if (hit('[data-undo]')) undo();
  else if (hit('[data-slice]')) { if (!carried && store.state.placed[id] && open !== id) { open = id; refresh(false); rest(); } }
  else if (hit('[data-add]')) { add(id); rest(); }
  else if (hit('[data-out]')) { takeOut(id); rest(); }
  else if (hit('[data-open]')) {
    open = open === id ? null : id;
    refresh(false);
    rest();
    if (open) reveal(rows[id]); else flash(rows[id], 'is-fresh');
  } else if (hit('[data-move]')) {
    const way = hit('[data-move]').dataset.move, to = freeNear(id, Number(way))?.id;
    if (!to) return;
    move(id, to);
    rest();
    // At the first or last open moment, the way back takes the focus, so one press too many never closes the row.
    [way, -way].map(side => $(`[data-move="${side}"]`, rows[to])).concat($('[data-open]', rows[to])).find(button => !button.disabled).focus({preventScroll: true});
  } else if (hit('[data-tick]')) {
    const which = hit('[data-tick]').dataset.tick, {name} = momentOf(which);
    if (ticked.has(which)) ticked.delete(which); else ticked.add(which);
    put('[data-app-note]', ticked.has(which) ? `${name}: done. Tap again to undo.` : `${name}: not done yet.`);
    paintApp();
  } else if (hit('[data-app-more]')) { showAll = !showAll; paintApp(); }
});

/* ---------- Carrying a session to another moment. Move earlier and Move later do the same without dragging. ---------- */
let carry = null, carried = false;
function carryOn() {
  if (!carry?.moving) return;
  // Near the top or bottom of what can be seen, the day moves along underneath.
  const roof = wideScreen.matches ? 0 : Math.max(0, pinned.getBoundingClientRect().bottom), edge = 80;
  const over = carry.y < roof + edge ? carry.y - roof - edge : carry.y > innerHeight - edge ? carry.y - innerHeight + edge : 0;
  if (over) scrollBy(0, Math.max(-14, Math.min(14, over / 5)));
  const hour = hourHeight(), y = Math.max(0, Math.min(15.6 * hour, carry.y - band.getBoundingClientRect().top - carry.grip));
  carry.at = y;
  carry.slice.style.transform = `translate(.55rem,${y - momentOf(carry.id).at * hour}px)`;
  const free = MOMENTS.filter(({id}) => id === carry.id || !store.state.placed[id]);
  const {id: to} = free.reduce((best, one) => Math.abs(one.at * hour - y) < Math.abs(best.at * hour - y) ? one : best);
  if (to !== carry.to) {
    rows[carry.to]?.classList.remove('is-near');
    carry.to = to;
    rows[to].classList.add('is-near');
  }
  carry.frame = requestAnimationFrame(carryOn);
}
function letGo(drop) {
  if (!carry) return;
  const {id, to, slice, moving, at, frame: running} = carry, hour = hourHeight();
  cancelAnimationFrame(running);
  carry = null;
  delete plot.dataset.look;
  if (!moving) return;
  rows[to]?.classList.remove('is-near');
  rows[id].classList.remove('is-held');
  slice.style.transform = '';
  const goal = drop && to ? to : id;
  if (goal !== id) move(id, goal, false);
  if (!reducedMotion()) $('[data-slice]', rows[goal]).animate([{transform: `translate(.55rem,${at - momentOf(goal).at * hour}px)`}, {transform: 'none'}], {duration: 380, easing: 'cubic-bezier(.22,.7,.2,1)'});
  setTimeout(() => { carried = false; });
}
document.addEventListener('pointerdown', event => {
  const slice = event.target.closest?.('[data-slice]'), id = slice?.closest('[data-moment]').dataset.moment;
  if (!slice || !store.state.placed[id] || event.button !== 0 || carry) return;
  carried = false;
  slice.setPointerCapture(event.pointerId);
  carry = {id, slice, pointer: event.pointerId, start: event.clientY, y: event.clientY, grip: event.clientY - slice.getBoundingClientRect().top, to: null};
});
document.addEventListener('pointermove', event => {
  if (!carry || event.pointerId !== carry.pointer) return;
  carry.y = event.clientY;
  if (!carry.moving && Math.abs(carry.y - carry.start) > 5) { carry.moving = carried = true; rows[carry.id].classList.add('is-held'); carryOn(); }
});
document.addEventListener('pointerover', event => {
  const id = event.pointerType === 'mouse' && (carry?.id ?? event.target.closest?.('[data-state=placed] [data-slice]')?.closest('[data-moment]').dataset.moment);
  if (id) plot.dataset.look = id; else delete plot.dataset.look;
});
document.addEventListener('pointerup', event => { if (carry && event.pointerId === carry.pointer) letGo(true); });
document.addEventListener('pointercancel', () => letGo(false));
document.addEventListener('keydown', event => { if (event.key === 'Escape') letGo(false); });

/* ---------- The light: after about eight in the evening the page turns to ink ---------- */
let night = false, waiting = false, flip = 0;
function light() {
  const {top, height} = band.getBoundingClientRect(), eight = top + height * (13.4 / 16), next = eight < innerHeight * (night ? .6 : .52);
  if (next !== night) {
    night = next;
    body.classList.toggle('is-dusk', night);
    clearTimeout(flip);
    // Words and controls change over at the one moment when both light and dark lettering can be read on the ground behind them.
    flip = setTimeout(() => body.classList.toggle('is-night', night), reducedMotion() ? 0 : night ? 195 : 255);
  }
  if (!wideScreen.matches) {
    const all = where.getBoundingClientRect(), own = pinned.getBoundingClientRect();
    pinned.style.setProperty('--lt', lightAt((own.top - all.top) / all.height));
    pinned.style.setProperty('--lb', lightAt((own.bottom + 22 - all.top) / all.height));
  }
}
const settle = () => { cancelAnimationFrame(frame); paintYear(store.state, yearMinutes(store.state)); now = aim = target(); draw(now); light(); };
// Anything reached by keyboard or by a link stops below the pinned year, never behind it.
const clear = () => document.documentElement.style.setProperty('--roof', `${roof()}px`);
if ('ResizeObserver' in window) new ResizeObserver(clear).observe(pinned);
addEventListener('scroll', () => { if (!waiting) { waiting = true; requestAnimationFrame(() => { waiting = false; light(); }); } }, {passive: true});
addEventListener('resize', () => { settle(); clear(); });

paint();
settle();
clear();
const asked = location.hash.length > 1 && document.getElementById(location.hash.slice(1));
// A link to a part of the page is followed again after the last step of the layout, unless the visitor has moved on.
let moved = false;
for (const kind of ['wheel', 'touchstart', 'pointerdown', 'keydown']) addEventListener(kind, () => { moved = true; }, {once: true, passive: true});
const arrive = () => { if (asked && !moved) asked.scrollIntoView({behavior: 'instant'}); };
document.fonts?.ready.then(() => { settle(); clear(); arrive(); requestAnimationFrame(() => requestAnimationFrame(arrive)); });
addEventListener('load', () => setTimeout(arrive, 60));
body.classList.add('is-drawing');
setTimeout(() => body.classList.remove('is-drawing'), 1700);
whenSeen($('[data-app-shape]'), () => body.classList.add('is-app-seen'));
