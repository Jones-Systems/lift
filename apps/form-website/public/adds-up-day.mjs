import {createStore, step, hoursText, hoursShort, difference} from './adds-up-model.mjs';
import {reducedMotion} from './adds-up-controls.mjs';
import {MOMENTS, SIZES, DAYS, MISSED, USUAL_DAYS, EXAMPLE, momentOf, momentYear, momentSum, yearMinutes, yearSum, missedText, minutesBy, shareText, compareText,
  scaleFor, shape, weeklyOf, keptByWeek, missedWeeks, spread, placedList, daysText, minutesText, appSums, appShape, todayOf} from './adds-up-day-model.mjs';

const $ = (selector, from = document) => from.querySelector(selector);
const $$ = (selector, from = document) => [...from.querySelectorAll(selector)];
const store = createStore(EXAMPLE);
const rows = Object.fromEntries($$('[data-moment]').map(row => [row.dataset.moment, row]));
const band = $('[data-band]'), plot = $('[data-plot]'), labels = $('[data-labels]'), live = $('[data-live]');
const ticked = new Set(['breakfast']);
let open = 'breakfast', said = null, showAll = false, lastUndone = null;
store.subscribe((state, info) => { if (info.kind === 'undo') lastUndone = info.note; });
document.documentElement.classList.add('is-live');

/* ---------- One gentle movement for everything that changes shape ---------- */
const SPAN = 620, ease = t => 1 - (1 - t) ** 3;
let now = null, frame = 0;
const mix = (a, b, t) => typeof b === 'number' ? a + (b - a) * t : Array.isArray(b) ? b.map((value, i) => mix(a[i], value, t)) : Object.fromEntries(Object.keys(b).map(key => [key, mix(a[key] ?? b[key], b[key], t)]));
function travel(goal) {
  cancelAnimationFrame(frame);
  if (!now || reducedMotion()) { now = goal; draw(now); return; }
  const from = now, began = performance.now();
  const run = time => {
    const t = Math.min(1, Math.max(0, (time - began) / SPAN));
    now = t === 1 ? goal : mix(from, goal, ease(t));
    draw(now);
    if (t < 1) frame = requestAnimationFrame(run);
  };
  frame = requestAnimationFrame(run);
}

const layersIn = selector => $$(`${selector} [data-layer]`).map(group => [group.dataset.layer, ...group.children]);
const areas = layersIn('[data-shape]'), appAreas = layersIn('[data-app-layers]');
const by = (selector, key) => Object.fromEntries($$(selector).map(item => [item.dataset[key], item]));
const leads = by('[data-lead] path', 'leadOf'), dayLeads = by('[data-day-lead] path', 'leadOf'), labelOf = by('[data-label]', 'label');
function draw(at) {
  const picture = shape(at.weekly, at.kept, at.scale), app = appShape(at.weekly, at.kept, at.scale, at.today);
  areas.forEach(([id, area, edge], index) => {
    const layer = picture.layers[index], y = at.labels[id];
    area.setAttribute('d', layer.area); edge.setAttribute('d', layer.edge);
    labelOf[id].style.top = `${y * 100}%`;
    leads[id].setAttribute('d', labelOf[id].hidden || !layer.on ? '' : `M2 ${layer.middle * 1000}C12 ${layer.middle * 1000} 8 ${y * 1000} 18 ${y * 1000}`);
  });
  $('[data-app-ahead]').setAttribute('d', `${picture.outline}L1040 1000L0 1000Z`);
  appAreas.forEach(([, area, edge], index) => { area.setAttribute('d', app[index].area); edge.setAttribute('d', app[index].edge); });
  const hour = band.offsetHeight / 16, wide = $('[data-day-lead]').clientWidth;
  for (const {id, at: time} of MOMENTS) {
    const push = at.push[id], y = time * hour + 6;
    rows[id].style.setProperty('--push', push.toFixed(1));
    dayLeads[id].setAttribute('d', push < 2 ? '' : `M2 ${y}C${wide * .7} ${y} ${wide * .3} ${y + push} ${wide} ${y + push}`);
  }
  $('[data-day-end]').style.setProperty('--push', at.push.end.toFixed(1));
}

/* ---------- Where things go ---------- */
/** The band never stretches. Words that would run into the next moment move that moment's words down a little. */
function pushes() {
  const hour = band.offsetHeight / 16, rem = hour / 6.25, result = {};
  let floor = 0;
  for (const {id, at} of [...MOMENTS, {id: 'end', at: 16}]) {
    const top = at * hour, height = id === 'end' ? 0 : $('.mo-text', rows[id]).offsetHeight;
    result[id] = Math.max(0, floor - top);
    floor = top + result[id] + height + 1.3 * rem;
  }
  return result;
}
function labelPlaces(plan, scale) {
  const {layers} = shape(weeklyOf(plan), keptByWeek(plan.missed), scale), on = layers.filter(layer => layer.on), height = plot.clientHeight || 300;
  const rem = parseFloat(getComputedStyle(document.documentElement).fontSize), tight = on.length * 2.5 * rem > height;
  labels.classList.toggle('is-tight', tight);
  const tops = spread(on.map(layer => layer.middle), Math.min((tight ? 1.2 : 2.5) * rem / height, 1 / Math.max(1, on.length)));
  return Object.fromEntries(layers.map(layer => [layer.id, layer.on ? tops[on.indexOf(layer)] : layer.middle]));
}
function target(plan = store.state) {
  const scale = scaleFor(yearMinutes(plan));
  return {weekly: weeklyOf(plan), kept: keptByWeek(plan.missed), scale, labels: labelPlaces(plan, scale), push: pushes(), today: todayOf(plan, ticked)};
}

/* ---------- Words ---------- */
const put = (selector, text, root = document) => { for (const item of $$(selector, root)) if (item.textContent !== text) item.textContent = text; };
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
  const plan = store.state, year = yearMinutes(plan), scale = scaleFor(year);
  for (const moment of MOMENTS) {
    const {id, name} = moment, row = rows[id], set = plan.placed[id], one = {...moment, minutes: set?.minutes ?? moment.suits, days: set?.days ?? USUAL_DAYS};
    const isOpen = Boolean(set) && open === id, change = $('[data-open]', row);
    row.dataset.state = set ? 'placed' : 'empty';
    row.style.setProperty('--size', one.minutes);
    row.classList.toggle('is-open', isOpen);
    change.setAttribute('aria-expanded', String(isOpen));
    change.setAttribute('aria-label', isOpen ? `Done, ${name}` : `Change ${name}`);
    change.textContent = isOpen ? 'Done' : 'Change';
    const bold = document.createElement('b');
    bold.textContent = hoursText(momentYear(one, plan.missed));
    $('[data-says]', row).replaceChildren(`${minutesText(one.minutes)}, ${daysText(one.days)}: `, bold, ' in the year.');
    put('[data-sum]', momentSum(one, plan.missed), row);
    paintStepper($(`[data-step="minutes:${id}"]`, row), SIZES, one.minutes, minutesText(one.minutes));
    paintStepper($(`[data-step="days:${id}"]`, row), DAYS, one.days, daysText(one.days));
    for (const button of $$('[data-move]', row)) button.disabled = !freeNear(id, Number(button.dataset.move));
    labelOf[id].hidden = !set;
    if (set) put('[data-label-hours]', hoursShort(momentYear(one, plan.missed)), labelOf[id]);
  }
  const compared = compareText(year), off = new Set(missedWeeks(plan.missed));
  put('[data-total]', hoursText(year));
  put('[data-year-sum]', year ? yearSum(plan) : 'Nothing is placed in the day yet');
  put('[data-share]', shareText(plan));
  put('[data-compare]', compared ? `That is ${compared}.` : '');
  for (const cell of $$('[data-by-week]')) cell.textContent = hoursShort(minutesBy(plan, Number(cell.dataset.byWeek)));
  for (const mark of $$('[data-mark]')) mark.textContent = `${(scale * (4 - Number(mark.dataset.mark)) / 4).toLocaleString('en-US')} hours`;
  for (const week of $$('[data-off] rect')) week.setAttribute('opacity', off.has(Number(week.dataset.week)) ? .62 : 0);
  for (const group of $$('[data-step="missed"]')) paintStepper(group, MISSED, plan.missed, missedText(plan.missed));
  put('[data-off-says]', plan.missed ? 'Missed weeks are normal. The year waits at the paler lines, then goes on climbing.' : 'Missed weeks are normal. Add a few and the year still climbs.');
  for (const place of $$('[data-moment],[data-missed]')) {
    const here = said && (place.dataset.moment ?? 'missed') === said.at, note = $('[data-note]', place);
    note.hidden = !here;
    if (here) { put('[data-note-text]', said.text, note); $('[data-undo]', note).hidden = !store.canUndo; }
  }
  paintApp();
}

/* ---------- The app page on the phone ---------- */
const today = $('[data-app-today]'), appNote = $('[data-app-note]'), tickPattern = today.firstElementChild.cloneNode(true);
function paintApp() {
  const plan = store.state, list = placedList(plan), sums = appSums(plan, ticked);
  const shown = showAll || list.length <= 4 ? list : list.slice(0, 3);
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
  put('[data-app-week]', hoursText(sums.week));
  put('[data-app-of]', `of ${hoursText(sums.plannedWeek)}`);
  $('[data-app-bar]').style.width = `${sums.plannedWeek ? sums.week / sums.plannedWeek * 100 : 0}%`;
  put('[data-app-year]', hoursText(sums.year));
}

/* ---------- Changes ---------- */
const inOrder = placed => ({placed: Object.fromEntries(MOMENTS.filter(({id}) => placed[id]).map(({id}) => [id, placed[id]]))});
const flash = (row, name) => { row.classList.remove(name); void row.offsetWidth; row.classList.add(name); setTimeout(() => row.classList.remove(name), 700); };
function refresh(speak = true) {
  paint();
  travel(target());
  if (speak && said) live.textContent = `${said.text} ${hoursText(yearMinutes(store.state))} in a year.`;
}
function change(patch, at, words, was = at) {
  const before = yearMinutes(store.state);
  if (!store.set(patch, {at, was})) return;
  said = {at, text: words(difference(before, yearMinutes(store.state)))};
  refresh();
}
function add(id) {
  open = id;
  change(inOrder({...store.state.placed, [id]: {minutes: momentOf(id).suits, days: USUAL_DAYS}}), id, gap => `Added. ${gap}`);
  flash(rows[id], 'is-new');
  $(`[data-step="minutes:${id}"] [data-by="1"]`, rows[id]).focus({preventScroll: true});
}
function takeOut(id) {
  const {[id]: gone, ...rest} = store.state.placed;
  open = null;
  change(inOrder(rest), id, gap => `Taken out. ${gap}`);
  $('[data-add]', rows[id]).focus({preventScroll: true});
}
function move(id, to) {
  const {[id]: set, ...rest} = store.state.placed;
  open = to;
  change(inOrder({...rest, [to]: set}), to, () => `Moved from ${momentOf(id).clock} to ${momentOf(to).clock}. The year comes to the same.`, id);
  flash(rows[to], 'is-new');
}
function undo() {
  if (!store.undo()) return;
  const {at, was} = lastUndone, spot = at !== 'missed' && store.state.placed[was] ? was : at;
  if (at !== 'missed') open = store.state.placed[spot] ? spot : null;
  said = {at: spot, text: 'Put back as it was.'};
  refresh();
  const place = spot === 'missed' ? $$('[data-missed]').find(item => item.offsetParent) : rows[spot];
  $$('[data-undo],[data-add],[data-by]:not([aria-disabled=true])', place).find(button => button.offsetParent)?.focus({preventScroll: true});
}

document.addEventListener('click', event => {
  const hit = selector => event.target.closest?.(selector), id = hit('[data-moment]')?.dataset.moment, press = hit('[data-step] [data-by]');
  if (press) {
    if (press.getAttribute('aria-disabled') === 'true') return;
    const [field, which] = press.closest('[data-step]').dataset.step.split(':'), way = Number(press.dataset.by);
    if (field === 'missed') { change({missed: step(MISSED, store.state.missed, way)}, 'missed', gap => gap); return; }
    const set = store.state.placed[which];
    change(inOrder({...store.state.placed, [which]: {...set, [field]: step(field === 'days' ? DAYS : SIZES, set[field], way)}}), which, gap => gap);
  } else if (hit('[data-undo]')) undo();
  else if (hit('[data-add]')) add(id);
  else if (hit('[data-out]')) takeOut(id);
  else if (hit('[data-open]')) {
    open = open === id ? null : id; said = null;
    refresh(false);
    if (!open) flash(rows[id], 'is-fresh');
  } else if (hit('[data-move]')) {
    const way = hit('[data-move]').dataset.move, to = freeNear(id, Number(way))?.id;
    if (!to) return;
    move(id, to);
    const same = $(`[data-move="${way}"]`, rows[to]);
    (same.disabled ? $('[data-open]', rows[to]) : same).focus({preventScroll: true});
    rows[to].scrollIntoView({block: 'center', behavior: reducedMotion() ? 'auto' : 'smooth'});
  } else if (hit('[data-tick]')) {
    const which = hit('[data-tick]').dataset.tick, {name} = momentOf(which);
    if (ticked.has(which)) ticked.delete(which); else ticked.add(which);
    appNote.textContent = ticked.has(which) ? `${name}: done. Tap again to undo.` : `${name}: not done yet.`;
    paintApp(); travel(target());
  } else if (hit('[data-app-more]')) { showAll = !showAll; paintApp(); }
});

/* ---------- The light: after about eight in the evening the page turns to ink ---------- */
let night = false, waiting = false;
function light() {
  const {top, height} = band.getBoundingClientRect(), eight = top + height * (13.4 / 16);
  const next = eight < innerHeight * (night ? .5 : .42);
  if (next !== night) { night = next; document.body.classList.toggle('is-night', night); }
}
const settle = () => { cancelAnimationFrame(frame); now = target(); draw(now); light(); };
addEventListener('scroll', () => { if (!waiting) { waiting = true; requestAnimationFrame(() => { waiting = false; light(); }); } }, {passive: true});
addEventListener('resize', settle);

paint();
settle();
document.fonts?.ready.then(settle);
