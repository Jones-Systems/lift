import {createStore, difference, planText, weeksText, hoursShort, hoursText} from './adds-up-model.mjs';
import {EXAMPLE, MISSED, POUNDS, QUARTER_NAMES, slabs, stackSvg, stackTotal, words} from './adds-up-stack-model.mjs';
import {bindControls, reducedMotion} from './adds-up-controls.mjs';
import {createScene} from './adds-up-stack-scene.mjs';
import {goalOf, phoneScreen} from './adds-up-stack-phone.mjs';

const $ = selector => document.querySelector(selector), all = selector => [...document.querySelectorAll(selector)];
const stage = $('[data-stage]'), canvas = $('[data-scene]'), still = $('[data-still]'), tags = all('.st-tag'), picture = $('.st-picture');
const store = createStore({often: EXAMPLE.often, minutes: EXAMPLE.minutes, missed: 0, pounds: EXAMPLE.pounds});
let period = 'year', playing = 0;

const hoursTight = minutes => minutes % 60 ? hoursShort(minutes) : hoursText(minutes);
const scene = createScene(canvas, {
  tones: ['#23594d', '#2f6a5b', '#1c4b41', '#4a7c6c', '#386f61', '#19433a'], first: '#d6943a', still: reducedMotion,
  onDraw({stacks}) {
    const near = {one: 0, week: 0, month: 0, half: 1, year: 3}[period];
    // Where the stacks stand close together only the ends are labelled, so no two labels meet.
    const totals = stacks.map((stack, i) => hoursTight(stacks.slice(0, i + 1).reduce((sum, item) => sum + item.amount, 0) * store.state.minutes));
    const small = canvas.clientWidth < 560, widest = Math.max(Math.max(...totals.slice(0, near + 1).map(text => text.length)) * (small ? 8.9 : 10.4), small ? 78 : 88);
    const gap = Math.min(...stacks.slice(1, near + 1).map((stack, i) => stack.foot.x - stacks[i].foot.x)), roomy = near > 0 && gap > widest;
    stacks.forEach((stack, i) => {
      const tag = tags[i], total = tag.firstElementChild, name = tag.lastElementChild;
      const on = i <= near && period !== 'one' && period !== 'week' && period !== 'month';
      tag.classList.toggle('is-on', on);
      name.textContent = roomy ? QUARTER_NAMES[i] : i === 0 ? 'Jan' : i === near ? QUARTER_NAMES[i].slice(-3) : '';
      total.textContent = on && (roomy || i === near) ? totals[i] : '';
      total.style.transform = `translate(-50%,-100%) translate(${stack.top.x.toFixed(1)}px,${(stack.top.y - 14).toFixed(1)}px)`;
      name.style.transform = `translate(-50%,0) translate(${stack.foot.x.toFixed(1)}px,${(stack.foot.y + 10).toFixed(1)}px)`;
    });
  },
});
document.documentElement.classList.toggle('has-scene', Boolean(scene));
if (!scene) still.style.animation = 'none';

function frame() {
  if (!scene) return;
  const box = canvas.getBoundingClientRect(), hold = picture.getBoundingClientRect(), wide = hold.width >= 560;
  scene.resize(box.width, box.height, {
    x: hold.left - box.left + (wide ? hold.width * .03 : 8), y: hold.top - box.top + (wide ? hold.height * .17 : 34),
    w: hold.width - (wide ? hold.width * .06 : 16), h: hold.height - (wide ? hold.height * .26 : 66),
  });
}
function show(next, options) {
  period = next;
  const counts = slabs(store.state, period), year = slabs(store.state, 'year');
  const tallest = Math.max(...(period === 'year' || period === 'half' ? year : counts));
  scene?.show({counts, minutes: store.state.minutes, period, tallest}, options);
  if (!scene) still.innerHTML = stackSvg(store.state, period);
  for (const tab of all('[data-period]')) tab.setAttribute('aria-pressed', String(tab.dataset.period === period));
}
function say() {
  const text = {...words(store.state), plan: `${planText(store.state)} comes to ${hoursText(stackTotal(store.state, 'year').minutes)} in a year.`};
  for (const place of all('[data-say]')) if (place.textContent !== text[place.dataset.say]) place.textContent = text[place.dataset.say];
}

bindControls(store, {
  fields: {
    missed: {list: MISSED, text: value => value ? `${weeksText(value)} missed` : 'no weeks missed'},
    pounds: {list: POUNDS, text: value => `${value} pounds`},
  },
  describe(before, after, change) {
    if (change.kind === 'undo') return 'Put back as it was.';
    if (before.pounds !== after.pounds) return `${Math.abs(words(after).lifted.replace(/\D/g, '') - words(before).lifted.replace(/\D/g, '')).toLocaleString('en-US')} pounds ${after.pounds > before.pounds ? 'more' : 'less'} in the year.`;
    return difference(stackTotal(before, 'year').minutes, stackTotal(after, 'year').minutes).replace(' in the year.', ' a year').replace(/^(\d+ hours?) (\d+) minutes/, (all, h, m) => `${h.replace(/ hours?/, ' h')} ${m} min`);
  },
});
store.subscribe((state, change) => {
  stop(); say();
  show(state.missed !== change.before.missed || period === 'one' ? 'year' : period, {together: true});
  phone.done = Math.min(phone.done, goalOf(state)); phone.added = 0; paintPhone();
});
document.addEventListener('click', event => {
  const tab = event.target.closest('[data-period]');
  if (tab) { stop(); show(tab.dataset.period); }
});

/* The opening: one session, then a week, a month, six months and the year. Any choice ends it. */
const OPENING = [['week', 1300], ['month', 1700], ['half', 2300], ['year', 0]];
function stop() { clearTimeout(playing); playing = 0; }
function open(at = 0) { const [next, wait] = OPENING[at]; show(next); if (wait) playing = setTimeout(() => open(at + 1), wait); else playing = 0; }

new ResizeObserver(frame).observe(stage);
addEventListener('resize', frame);
frame(); say();
if (reducedMotion() || !scene) show('year', {instant: true});
else { show('one', {instant: true}); playing = setTimeout(open, 1100); }

/* Turn the stacks a little by dragging sideways. */
if (scene) {
  let from = null;
  picture.addEventListener('pointerdown', event => { from = {x: event.clientX, turn: scene.turn}; picture.setPointerCapture(event.pointerId); });
  picture.addEventListener('pointermove', event => { if (from) scene.turnTo(from.turn - (event.clientX - from.x) * .004); });
  for (const end of ['pointerup', 'pointercancel']) picture.addEventListener(end, () => { from = null; });
}

/* The phone: this month's stack, one tap to add a session, one to take it back. */
const holder = $('[data-phone] .au-phone-screen');
const phone = {done: 5, view: 'month', added: 0};
function paintPhone(focus) {
  const title = holder.firstElementChild;
  holder.innerHTML = phoneScreen({...store.state, ...phone});
  holder.prepend(title);
  if (focus) holder.querySelector(focus)?.focus({preventScroll: true});
}
holder.addEventListener('click', event => {
  const view = event.target.closest('[data-view]'), add = event.target.closest('[data-add]');
  if (view) { phone.view = view.dataset.view; paintPhone(`[data-view=${phone.view}]`); }
  else if (add && phone.done < goalOf(store.state)) { phone.done++; phone.added++; paintPhone('[data-add]'); holder.querySelectorAll('.ph-pile i')[phone.done - 1]?.classList.add('is-new'); }
  else if (event.target.closest('[data-take]')) { phone.done--; phone.added--; paintPhone(phone.added ? '[data-take]' : '[data-add]'); }
});
