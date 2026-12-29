import {createStore, hoursText, oftenText, total, weeksText} from './adds-up-model.mjs';
import {EXAMPLE, MISSED, POUNDS, firstMonth, slabs, stackNames, stackSvg, stackTotal, stacksFor, keep, tight, words} from './adds-up-stack-model.mjs';
import {bindControls, reducedMotion} from './adds-up-controls.mjs';
import {goalOf, phoneScreen, startOf} from './adds-up-stack-phone.mjs';

const $ = selector => document.querySelector(selector), all = selector => [...document.querySelectorAll(selector)];
const stage = $('[data-stage]'), canvas = $('[data-scene]'), still = $('[data-still]'), tags = all('.st-tag'), picture = $('.st-picture'), mark = $('[data-mark]');
const store = createStore({often: EXAMPLE.often, minutes: EXAMPLE.minutes, missed: 0, pounds: EXAMPLE.pounds});
const HIGH = .08 / 30;
let period = 'year', playing = 0, before = null, scene = null, touched = false;

function label({stacks, level}) {
  const names = stackNames(store.state), near = {half: Math.max(0, names.length / 2 - 1), year: names.length - 1}[period] ?? -1;
  const letter = (canvas.clientWidth < 560 ? .55 : .64) * parseFloat(getComputedStyle(document.documentElement).fontSize), amounts = stacks.map(stack => tight(stack.amount * store.state.minutes));
  // Where the stacks stand close together only the ends are named, so no two labels meet.
  const widest = Math.max(...[...amounts, ...names].slice(0, near + 1).map(text => text.length), ...names.map(text => text.length * .9), 8.6) * letter;
  const roomy = near < 1 || Math.min(...stacks.slice(1, near + 1).map((stack, i) => stack.foot.x - stacks[i].foot.x)) > widest;
  // The line at the former height speaks for the whole picture, so amounts that would run into it step aside.
  const marked = Boolean(before) && period === 'year', line = marked ? level(before.height) : null;
  const height = x => line[0].y + (line[1].y - line[0].y) * (x - line[0].x) / (line[1].x - line[0].x);
  const crowded = marked && (store.state.missed > 0 || stacks.slice(0, near + 1).some(stack => stack.top.y - height(stack.top.x) < 64));
  stacks.forEach((stack, i) => {
    const tag = tags[i], total = tag.firstElementChild, name = tag.lastElementChild, on = i <= near && stack.ready;
    tag.classList.toggle('is-on', on);
    if (i > near) return;
    name.textContent = roomy ? names[i] : i === 0 ? names[0].slice(0, 3) : i === near ? (names[i].includes(' ') ? names[i].slice(-3) : names[i].slice(0, 3)) : '';
    total.textContent = roomy && !crowded ? amounts[i] : '';
    total.style.transform = `translate(-50%,-100%) translate(${stack.top.x.toFixed(1)}px,${(stack.top.y - 8).toFixed(1)}px)`;
    name.style.transform = `translate(-50%,0) translate(${stack.foot.x.toFixed(1)}px,${(stack.foot.y + 10).toFixed(1)}px)`;
  });
  mark.classList.toggle('is-on', marked);
  if (marked) {
    const [left, right] = line;
    mark.style.width = `${Math.hypot(right.x - left.x, right.y - left.y).toFixed(1)}px`;
    mark.style.transform = `translate(${left.x.toFixed(1)}px,${left.y.toFixed(1)}px) rotate(${Math.atan2(right.y - left.y, right.x - left.x).toFixed(4)}rad)`;
    const note = mark.firstElementChild;
    if (note.textContent !== before.text) { note.textContent = before.text; before.wide = note.offsetWidth; }
    note.style.transform = `translateX(${Math.min(0, area.right - left.x - (before.wide ??= note.offsetWidth)).toFixed(1)}px)`;
  }
}
const area = {right: 0};
function frame() {
  if (!scene) return;
  const box = canvas.getBoundingClientRect(), hold = picture.getBoundingClientRect(), wide = hold.width >= 560;
  area.right = hold.right - box.left;
  scene.resize(box.width, box.height, {
    x: hold.left - box.left + (wide ? hold.width * .03 : 8), y: hold.top - box.top + (wide ? hold.height * .17 : 34),
    w: hold.width - (wide ? hold.width * .06 : 16), h: hold.height - (wide ? hold.height * .17 + Math.max(hold.height * .09, 48) : 66),
  });
}
function show(next, options) {
  period = next;
  const state = store.state, counts = slabs(state, period), planned = slabs({...state, missed: 0}, period);
  scene?.show({counts, minutes: state.minutes, period, stacks: stacksFor(state), tallest: Math.max(...planned), month: firstMonth(state), keep: before?.height ?? 0}, options);
  if (!scene) still.innerHTML = stackSvg(state, period);
  for (const tab of all('[data-period]')) tab.setAttribute('aria-pressed', String(tab.dataset.period === period));
}
function say() {
  const text = words(store.state);
  for (const place of all('[data-say]')) if (place.textContent !== text[place.dataset.say]) place.innerHTML = keep(text[place.dataset.say]);
}
/** When the year gets smaller, a line stays at the height it had. */
function compare(was, now) {
  const tall = state => Math.max(...slabs(state, 'year')) * state.minutes * HIGH;
  if (now.missed) return {height: tall({...now, missed: 0}), text: `${tight(stackTotal({...now, missed: 0}, 'year').minutes)} without a gap`};
  if (stacksFor(was) !== stacksFor(now) || tall(now) >= tall(was)) return null;
  return {height: tall(was), text: `${tight(stackTotal(was, 'year').minutes)} before`};
}

const back = {often: state => oftenText(state.often), minutes: state => `${state.minutes} minutes`, missed: state => state.missed ? `${weeksText(state.missed)} missed` : 'no weeks missed', pounds: state => `${state.pounds} pounds`};
bindControls(store, {
  fields: {
    missed: {list: MISSED, text: value => value ? `${weeksText(value)} missed` : 'no weeks missed'},
    pounds: {list: POUNDS, text: value => `${value} pounds`},
  },
  describe(was, now, change) {
    const field = Object.keys(back).find(key => was[key] !== now[key]);
    if (change.kind === 'undo') return `Back to ${back[field](now)}`;
    if (field === 'pounds') { const pounds = state => Number(words(state).lifted.replace(/\D/g, '')); return `${Math.abs(pounds(now) - pounds(was)).toLocaleString('en-US')} pounds ${now.pounds > was.pounds ? 'more' : 'less'}`; }
    if (field === 'missed') return now.missed ? `${tight(total({...now, missed: 0}).minutes - total(now).minutes)} less than a full year` : 'A full year again';
    const gap = stackTotal(now, 'year').minutes - stackTotal(was, 'year').minutes;
    return gap ? `${tight(Math.abs(gap))} ${gap > 0 ? 'more' : 'less'} a year` : 'The year’s total stays the same';
  },
});
store.subscribe((state, change) => {
  // A view the visitor chose stays; one the opening had reached gives way to the year.
  const next = playing || period === 'one' || state.missed !== change.before.missed ? 'year' : period;
  touched = true; stop(); say();
  phone.added = Math.min(phone.added, goalOf(state) - startOf(state)); paintPhone();
  if (state.pounds !== change.before.pounds) return;
  before = state.missed || (next === 'year' && change.kind !== 'undo') ? compare(change.before, state) : null;
  show(next, {together: true, gained: stacksFor(state) === stacksFor(change.before) && stackTotal(state, 'year').minutes > stackTotal(change.before, 'year').minutes});
});
document.addEventListener('click', event => {
  const tab = event.target.closest('[data-period]');
  if (tab) { touched = true; stop(); if (!store.state.missed) before = null; show(tab.dataset.period); }
});

/* The opening: one session, then a week, a month, six months and the year. Any choice ends it. */
const OPENING = [['week', 1300], ['month', 1700], ['half', 2300], ['year', 0]];
function stop() { clearTimeout(playing); playing = 0; }
function open(at = 0) { const [next, wait] = OPENING[at]; show(next); if (wait) playing = setTimeout(() => open(at + 1), wait); else playing = 0; }

say(); show('year');
/* The scene is a bonus. Every control already works by now; if its file or WebGL is missing or late, the still picture answers. */
import('./adds-up-stack-scene.mjs').then(({createScene}) => {
  scene = createScene(canvas, {tones: ['#23594d', '#2f6a5b', '#1c4b41', '#4a7c6c', '#386f61', '#19433a'], first: '#b05b17', month: '#c08e45', recent: '#a9cdb6', still: reducedMotion, onDraw: label});
  if (!scene) return void (still.style.animation = 'none');
  document.documentElement.classList.add('has-scene');
  new ResizeObserver(frame).observe(stage); addEventListener('resize', frame); frame();
  if (touched || reducedMotion()) show(period, {instant: true});
  else { show('one', {instant: true}); playing = setTimeout(open, 1100); }
}, () => { still.style.animation = 'none'; });

/* The phone: this month's stack, one tap to add a session, one to take it back. */
const holder = $('[data-phone-body]'), told = $('[data-phone-said]');
const phone = {view: 'month', added: 0};
const doneNow = () => Math.min(goalOf(store.state), startOf(store.state) + phone.added);
function paintPhone(focus) {
  holder.innerHTML = phoneScreen({...store.state, ...phone});
  if (focus) holder.querySelector(focus)?.focus({preventScroll: true});
}
holder.addEventListener('click', event => {
  const view = event.target.closest('[data-view]'), add = event.target.closest('[data-add]'), take = event.target.closest('[data-take]');
  if (view) { phone.view = view.dataset.view; paintPhone(`[data-view=${phone.view}]`); }
  else if (add && doneNow() < goalOf(store.state)) { phone.added++; paintPhone('[data-add]'); holder.querySelectorAll('.ph-pile i')[doneNow() - 1]?.classList.add('is-new'); }
  else if (take) { phone.added--; paintPhone(phone.added ? '[data-take]' : '[data-add]'); }
  if (add || take) told.textContent = `${add ? 'Added' : 'Taken back'}. ${doneNow()} of ${goalOf(store.state)} sessions, ${hoursText(doneNow() * store.state.minutes)} so far.`;
});
