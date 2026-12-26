// The evening and the notebook. A choice lifts a paper lantern off its day and the wind carries it to
// another, while the app beside it shows the same week. In the notebook every sample set grows a leaf.
// Everything here is a written, fictional example held in page memory: nothing is recorded, stored or sent.
import {BASE, applyReply} from './session-model.mjs';
import {gust, sail, watch, alongside, scatter, centre, countUp, calm, lerp} from './second-wind-breeze.mjs';
import {screens, show, weekFor} from './second-wind-app.mjs';
import {figure, play, hold} from './second-wind-figure.mjs';

// The string is one curve, shared with the page so the still picture and every moving frame agree.
// It runs on past both ends of the week, off the left of the screen and away behind the phone.
const LEFT = 48, RIGHT = 52, sag = force => 128 - force * 34;
export const hang = (x, force = 0) => (1 - x) ** 2 * LEFT + 2 * x * (1 - x) * sag(force) + x * x * RIGHT;
export function stringPath(force = 0) {
  const from = -.9, to = 1.9, slope = 2 * (sag(force) - LEFT) + 2 * from * (LEFT - 2 * sag(force) + RIGHT), number = value => Math.round(value * 10) / 10;
  return `M${from * 1000} ${number(hang(from, force))}Q${(from + to) * 500} ${number(hang(from, force) + slope * (to - from) / 2)} ${to * 1000} ${number(hang(to, force))}`;
}
export const days = [['mon', 'Monday', .075], ['tue', 'Tuesday', .215], ['wed', 'Wednesday', .365], ['thu', 'Thursday', .52], ['fri', 'Friday', .675], ['sat', 'Saturday', .81], ['sun', 'Sunday', .93]].map(([id, name, x]) => ({id, name, x}));

const choices = [
  {id: 'short', label: 'I have less time', says: 'Wednesday keeps its three main lifts, in 20 minutes. The carry is the easiest piece to move, so it goes to Friday.'},
  {id: 'calm', label: 'I want a calmer day', says: 'Wednesday turns into 20 minutes of mobility and breath. Strength moves to Thursday, and the week keeps its shape.'}
];
/** The one line under the week for a day the visitor opens. */
export const dayLine = (id, chosen) => ({
  mon: 'Monday is done, and it stays done whatever happens next.',
  wed: 'Wednesday is today: 35 minutes of full-body strength.',
  thu: chosen === 'calm' ? 'Strength was carried here from Wednesday, all 35 minutes of it.' : 'Thursday is a rest day, with room if Wednesday needs it.',
  fri: chosen === 'short' ? 'Friday is next, and picks up the carry from Wednesday.' : chosen === 'calm' ? 'Friday stays as planned: strength again.' : 'Friday is next: strength again.',
  tue: 'Tuesday is a rest day.', sat: 'Saturday is a rest day.', sun: 'Sunday is a rest day.'
}[id]);

const motion = (element, frames, options) => { if (!calm() && element.animate) return element.animate(frames, options); };
const make = (tag, className = '', text) => { const node = document.createElement(tag); if (className) node.className = className; if (text !== undefined) node.textContent = text; return node; };
const press = (className, label) => { const node = make('button', className, label); node.type = 'button'; return node; };
/** Turns this file's own drawing markup into nodes. Never given text from anywhere else. */
const draw = markup => { const holder = document.createElement('template'); holder.innerHTML = markup; return holder.content.firstElementChild; };

function evening(section) {
  const find = selector => section.querySelector(selector);
  const week = find('.sw-wk-week'), caption = find('[data-wk-caption]'), device = find('.sw-phone');
  const main = find('[data-main]'), minutes = find('[data-main-minutes]'), carry = find('[data-carry]'), quiet = find('[data-calm]');
  const trails = [...section.querySelectorAll('[data-trail]')];
  let chosen = null, touched = false;

  // Each day becomes a button, so the visitor can walk through the week.
  const spot = {}, hook = {};
  for (const item of section.querySelectorAll('[data-day]')) {
    const id = item.dataset.day, node = press('sw-wk-day-in'), still = item.querySelector('.sw-wk-day-in');
    node.append(...still.childNodes); still.replaceWith(node);
    node.setAttribute('aria-pressed', String(id === 'wed'));
    node.addEventListener('click', () => { touched = true; open(id); gust(.35); });
    spot[id] = node; hook[id] = node.querySelector('[data-hang]');
  }
  const options = choices.map(({id, label, says}) => { const node = press('sw-wk-choice', label); node.dataset.choice = id; node.setAttribute('aria-pressed', 'false'); node.addEventListener('click', () => { touched = true; if (chosen === id) open('wed', says); else change(id); }); return node; });
  const back = press('sw-wk-choice sw-wk-back', 'Put it back');
  back.setAttribute('aria-disabled', 'true');
  back.addEventListener('click', () => { touched = true; if (chosen) change(null); });
  find('[data-wk-choices]').append(...options, back);

  const stateNow = () => chosen ? applyReply(chosen, BASE).state : BASE;
  function open(id, text = dayLine(id, chosen)) {
    for (const [name, node] of Object.entries(spot)) node.setAttribute('aria-pressed', String(name === id));
    device.setAttribute('aria-label', `The app’s Plan screen, showing ${days.find(item => item.id === id).name}`);
    show(device, screens.plan(stateNow(), {day: id}));
    caption.textContent = text;
    motion(caption, [{translate: '-22px 5px', rotate: '-1.2deg'}, {translate: '0 0', rotate: '0deg'}], {duration: 700, easing: 'cubic-bezier(.2,1.5,.38,1)'});
  }

  // Carries an element from where it was a moment ago, even mid-air, to its new home.
  function carried(element, home, from, swing = 13) {
    for (const flight of element.getAnimations()) flight.cancel();
    if (element.parentElement !== home) home.append(element);
    const to = element.getBoundingClientRect(), x = from.left + from.width / 2 - to.left - to.width / 2, y = from.top - to.top;
    if (Math.abs(x) + Math.abs(y) < 2) return;
    const rock = (turn, offset) => ({translate: '0 0', rotate: `${turn}deg`, offset, easing: 'ease-in-out'});
    const settled = [rock(-swing, .7), rock(swing * .55, .82), rock(-swing * .25, .92), rock(0, 1)];
    const leave = {translate: `${x}px ${y}px`, rotate: '0deg', easing: 'cubic-bezier(.3,.1,.5,.9)'};
    if (x > 0) { // Going back is a quiet swing home, not a new gust.
      motion(element, [leave, {translate: `${x * .4}px ${y * .6 + 24}px`, rotate: `${swing * .8}deg`, offset: .4, easing: 'ease-out'}, ...settled], {duration: 1150});
      return;
    }
    const lift = Math.min(52, 16 - x * .16);
    motion(element, [leave, {translate: `${x * .82}px ${y - lift * .8}px`, rotate: `${-swing * 1.5}deg`, offset: .2, easing: 'linear'}, {translate: `${x * .3}px ${-lift}px`, rotate: `${-swing}deg`, offset: .5, easing: 'cubic-bezier(.3,.2,.4,1)'}, ...settled], {duration: 1500});
  }

  function change(id) {
    const was = chosen; chosen = id;
    section.dataset.choice = id ?? '';
    for (const node of options) node.setAttribute('aria-pressed', String(node.dataset.choice === id));
    back.setAttribute('aria-disabled', String(!id));
    if (id) scatter(...centre(id === 'calm' ? main : carry), {count: 5, reach: Math.min(520, innerWidth * .7)});
    // Measure both before either moves: the carry rides under its lantern unless it is the thing that moves.
    const lanternAt = main.getBoundingClientRect(), carryAt = carry.getBoundingClientRect();
    const carryHome = id === 'short' ? hook.fri.querySelector('.sw-wk-lantern') : main;
    carried(main, hook[id === 'calm' ? 'thu' : 'wed'], lanternAt);
    if (carry.parentElement !== carryHome) carried(carry, carryHome, carryAt, 24);
    main.classList.toggle('is-short', id === 'short');
    countUp(minutes, {from: Number(minutes.textContent), to: id === 'short' ? stateNow().minutes : BASE.minutes, duration: 600});
    quiet.hidden = id !== 'calm';
    if (id === 'calm' && was !== 'calm') motion(quiet, [{scale: '.1', rotate: '0deg'}, {scale: '1.08', rotate: '-9deg', offset: .45}, {scale: '1', rotate: '5deg', offset: .7}, {scale: '1', rotate: '0deg'}], {duration: 1000, easing: 'ease-out'});
    const held = weekFor(stateNow());
    for (const [name, node] of Object.entries(spot)) node.parentElement.classList.toggle('is-lit', name in held);
    for (const trail of trails) {
      const on = Boolean(id) && trail.dataset.trail === (id === 'short' ? 'far' : 'near');
      trail.classList.toggle('is-on', on);
      if (on) motion(trail.firstElementChild, [{strokeDashoffset: 1}, {strokeDashoffset: 0}], {duration: 900, easing: 'cubic-bezier(.4,.1,.3,1)'});
    }
    open('wed', choices.find(choice => choice.id === id)?.says);
    gust(id ? .95 : .35);
  }

  // The air: the string lifts, lanterns swing out to the right and hang still again when it is calm.
  const cord = find('[data-string]');
  sail(week, (force, time) => {
    cord.setAttribute('d', stringPath(force));
    days.forEach(({id, x}, index) => {
      spot[id].style.transform = force ? `translateY(${(hang(x, force) - hang(x)).toFixed(1)}px)` : '';
      hook[id].style.transform = force ? `rotate(${(-force * (6 + 2.5 * Math.sin(time * 4.6 - index * .8))).toFixed(2)}deg)` : '';
    });
  });
  if (calm()) return;
  // Evening falls while you read past it: the sun sinks and the first stars come out.
  const sun = find('[data-dusk-sun]'), stars = find('[data-stars]');
  alongside(section, progress => { sun.style.translate = `0 ${lerp(-56, 74, progress).toFixed(1)}px`; stars.style.opacity = String(Math.min(1, .15 + progress * 1.3).toFixed(2)); });
  section.classList.add('is-waiting');
  watch(week, () => { section.classList.remove('is-waiting'); gust(1); }, {margin: '0px 0px -34% 0px'});
  // Once the week has been on screen long enough to read, the air carries one lantern to a new day. It happens
  // once, waits while the week is out of sight, and never happens after the visitor has chosen something.
  let soon = 0;
  watch(week, near => { clearTimeout(soon); if (near && !touched) soon = setTimeout(() => { if (!touched) { touched = true; change('calm'); } }, 4600); }, {margin: '-8% 0px -34% 0px', once: false});
}

const LEAF = 'M0 0C-10-6-12-20 0-34 12-20 10-6 0 0Z';
const greens = ['#5f7f73', '#7f9a8c', '#3f6256'], golds = ['#e0a33b', '#d3952f', '#e8b558'];
const EASE = 'cubic-bezier(.2,.9,.3,1)';
const pop = (element, delay = 0) => motion(element, [{scale: '0'}, {scale: '1.07', offset: .6}, {scale: '1'}], {duration: 560, delay, easing: 'ease-out', fill: 'backwards'});
const sway = (element, size = 9, delay = 0) => motion(element, [{rotate: '0deg'}, {rotate: `${size}deg`, offset: .25}, {rotate: `${-size * .3}deg`, offset: .6}, {rotate: '0deg'}], {duration: 1400, delay, easing: 'ease-in-out'});
const settle = (element, delay = 0, from = '-22px 5px', turn = '-1deg') => motion(element, [{translate: from, rotate: turn}, {translate: '0 0', rotate: '0deg'}], {duration: 640, delay, easing: EASE, fill: 'backwards'});

// The session branch is one curve, measured here so the page and the browser can both draw along it.
const curve = [[[14, 300], [84, 292], [100, 226], [166, 214]], [[166, 214], [232, 202], [274, 232], [326, 186]], [[326, 186], [378, 140], [398, 74], [450, 40]]];
const curvePath = `M14 300${curve.map(([, ...rest]) => `C${rest.map(point => point.join(' ')).join(' ')}`).join('')}`;
const steps = curve.flatMap(([a, b, c, d]) => Array.from({length: 40}, (_, index) => { const t = index / 40, u = 1 - t; return [0, 1].map(axis => u ** 3 * a[axis] + 3 * u * u * t * b[axis] + 3 * u * t * t * c[axis] + t ** 3 * d[axis]); })).concat([[450, 40]]);
const lengths = steps.reduce((list, [x, y], index) => { if (index) list.push(list[index - 1] + Math.hypot(x - steps[index - 1][0], y - steps[index - 1][1])); return list; }, [0]);
function along(part) {
  const wanted = Math.min(1, Math.max(0, part)) * lengths.at(-1), index = Math.min(steps.length - 2, Math.max(0, lengths.findIndex(length => length >= wanted) - 1));
  const [a, b] = [steps[index], steps[index + 1]], share = (wanted - lengths[index]) / (lengths[index + 1] - lengths[index]);
  return {x: lerp(a[0], b[0], share), y: lerp(a[1], b[1], share), turn: Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI + 90};
}
const reach = (count, sets) => .05 + .93 * count / sets;
const tipAt = (count, sets) => { const {x, y} = along(reach(count, sets)); return `translate(${(x - 30).toFixed(1)}px,${(y - 48).toFixed(1)}px)`; };
const leafArt = (grown, tone, turns = false) => `<g class="sw-wk-leaf${grown ? ' is-grown' : ''}"><path d="${LEAF}" fill="${greens[tone]}"/>${turns ? `<path class="sw-wk-gold" d="${LEAF}" fill="${golds[tone]}"/>` : ''}</g>`;
/** The whole sample session as one branch: a bud for every set, a leaf for every set marked. */
export const branchArt = (sets, count = 0) => `<svg viewBox="0 -34 480 346" focusable="false"><path d="${curvePath}" fill="none" stroke="#e4d6bd" stroke-width="6" stroke-linecap="round"/><path class="sw-wk-branch-grown" pathLength="1" style="stroke-dashoffset:${1 - reach(count, sets)}" d="${curvePath}" fill="none" stroke="#3f6256" stroke-width="9" stroke-linecap="round"/>${Array.from({length: sets}, (_, index) => { const {x, y, turn} = along(reach(index + 1, sets) - .02); return `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${(turn + (index === sets - 1 ? 0 : index % 2 ? 58 : -58)).toFixed(1)}) scale(${(1.72 - index / sets * .55).toFixed(2)})"><circle r="3.4" fill="#d8c6a4"/>${leafArt(index < count, index % 3, true)}</g>`; }).join('')}<g class="sw-wk-branch-tip" style="transform:${tipAt(count, sets)}"><text text-anchor="middle">${count}</text></g></svg>`;

const lean = (place, height) => 60 + [6, -5, 4, -6][place % 4] * Math.sin(height / 60);
/** One week as a stem, grown to its own number of sessions with a pair of leaves for each. Every stem shares one scale. */
export function stemArt({value, unit, place, leaves = value}) {
  const high = value * unit, spine = `M60 206${Array.from({length: 9}, (_, index) => { const y = high * (index + 1) / 9; return `L${lean(place, y).toFixed(1)} ${(206 - y).toFixed(1)}`; }).join('')}`;
  return `<svg viewBox="0 0 120 214" focusable="false"><path class="sw-wk-spine" pathLength="1" d="${spine}" fill="none" stroke="#3f6256" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>${Array.from({length: value}, (_, index) => { const y = (index + 1) * unit; return [-62, 62].map((turn, side) => `<g transform="translate(${lean(place, y).toFixed(1)} ${(206 - y + 8).toFixed(1)}) rotate(${turn}) scale(${1.28 - index * .1})">${leafArt(index < leaves, side)}</g>`).join(''); }).join('')}</svg>`;
}
export const STEM_ROOM = 178;
/** How far up its plot a stem's number stands, as a share of the plot. */
export const numberAt = height => `translateY(${(-(height + 32) / 214 * 100).toFixed(1)}%)`;
const growStem = (stem, place, value, high) => {
  const late = place * 170, time = 500 + value * 160, number = stem.querySelector('b');
  motion(stem.querySelector('.sw-wk-spine'), [{strokeDashoffset: 1}, {strokeDashoffset: 0}], {duration: time, delay: late, fill: 'backwards', easing: 'ease-out'});
  stem.querySelectorAll('.sw-wk-leaf.is-grown').forEach((leaf, index) => pop(leaf, late + 160 + Math.floor(index / 2) * 180 + index % 2 * 60));
  motion(number.parentElement, [{translate: `0 ${(high / 214 * 90).toFixed(1)}%`}, {translate: '0 0'}], {duration: time, delay: late, fill: 'backwards', easing: EASE});
  countUp(number, {from: 0, to: value, duration: late + time});
};

/** This week's place in the row of weeks. It counts sessions like its neighbours, so it stays bare until one is finished. */
function thisWeek(stem) {
  const unit = Number(stem.dataset.wkNow), spine = stem.querySelector('.sw-wk-spine'), number = stem.querySelector('b');
  return (done, fresh) => {
    spine.style.strokeDashoffset = done ? '0' : '1';
    number.textContent = done ? '1' : '0'; number.parentElement.style.transform = numberAt(done ? unit : 0);
    stem.querySelectorAll('.sw-wk-leaf').forEach((leaf, side) => { leaf.classList.toggle('is-grown', done); if (done && fresh) pop(leaf, 420 + side * 90); });
  };
}

/** Keeps one branch in step with the sets marked. Each new leaf opens; a finished branch turns to honey, leaf by leaf. */
function branch(node) {
  let total = 0;
  return {node, show(count, sets, {from = count, replay = false} = {}) {
    node.classList.toggle('is-done', count === sets); node.classList.toggle('is-bare', !count);
    if (sets !== total || !node.firstElementChild) { node.replaceChildren(draw(branchArt(sets, count))); total = sets; if (!replay) return; }
    const stem = node.querySelector('.sw-wk-branch-grown'), tip = node.querySelector('.sw-wk-branch-tip');
    stem.style.strokeDashoffset = String(1 - reach(count, sets));
    tip.style.transform = tipAt(count, sets); tip.firstElementChild.textContent = String(count);
    node.querySelectorAll('.sw-wk-leaf').forEach((leaf, index) => {
      leaf.classList.toggle('is-grown', index < count);
      if (index < count && (replay || index >= from)) pop(leaf, replay ? 120 + index * 70 : 60);
      leaf.style.setProperty('--late', `${index * 70}ms`);
      if (count === sets && !replay && index < from) sway(leaf, 9, index * 45);
    });
    if (replay && count) motion(stem, [{strokeDashoffset: 1}, {strokeDashoffset: 1 - reach(count, sets)}], {duration: 300 + count * 80, easing: 'ease-out'});
  }};
}

/** The person beside a branch: one repetition of the movement just marked, then hands on hips when all is done. */
function person(holder) {
  let next = 0;
  const become = name => { if (holder.firstElementChild?.dataset.figure !== name) holder.replaceChildren(draw(figure(name, {ground: false}))); return holder.firstElementChild; };
  return {
    rest(done) { clearTimeout(next); become(done ? 'proud' : 'squat'); },
    move(name, last) {
      clearTimeout(next);
      if (last && calm()) { become('proud'); return; }
      play(become(name), 1);
      if (last) next = setTimeout(() => play(become('proud'), 1), 900);
    }
  };
}

function notebook(panel, growth) {
  const status = panel.querySelector('[data-demo-status]');
  const view = Object.fromEntries([...panel.querySelectorAll('.demo-view')].map(item => [item.id.replace('sample-', ''), item]));
  /** Lays a room out as two facing pages: everything before the marker goes on the left. */
  function pages(room, marker) {
    const left = make('div', 'sw-wk-leaf-page sw-wk-left-page'), right = make('div', 'sw-wk-leaf-page sw-wk-right-page'), children = [...room.children], cut = children.indexOf(room.querySelector(`:scope > ${marker}`));
    left.append(...children.slice(0, cut)); right.append(...children.slice(cut));
    room.append(left, right); room.classList.add('sw-wk-spread');
    return [left, right];
  }
  const arrive = {}, updates = [];
  const rowCount = row => Number(row.querySelector('.demo-log')?.textContent.match(/(\d) \/ 3/)?.[1] ?? 0);

  // Today: the three days sit on the sun's path, and the session hangs beside them on a slip.
  {
    const [, right] = pages(view.today, '.demo-session'), path = view.today.querySelector('.demo-days'), slip = view.today.querySelector('.demo-session');
    const arm = make('span', 'sw-wk-sun-arm'), names = make('ul', 'sw-wk-moves');
    arm.setAttribute('aria-hidden', 'true'); arm.append(make('i'));
    path.prepend(arm);
    slip.querySelector('p').after(names);
    const buttons = [...path.querySelectorAll('[data-demo-day]')];
    const point = () => { arm.dataset.at = String(buttons.findIndex(button => button.getAttribute('aria-pressed') === 'true')); };
    point();
    path.addEventListener('click', event => { if (event.target.closest('[data-demo-day]')) { point(); sway(slip, 3.4); gust(.45); } });
    updates.push(rows => { point(); names.replaceChildren(...rows.map(row => make('li', '', row.querySelector('strong').textContent))); });
    arrive.today = () => { motion(arm, [{rotate: '-92deg'}, {rotate: getComputedStyle(arm).rotate}], {duration: 1300, easing: 'cubic-bezier(.2,.8,.3,1.12)'}); sway(slip, 4.5, 120); [...names.children].forEach((item, index) => settle(item, 160 + index * 90)); };
    right.classList.add('sw-wk-slip-page');
  }

  const exercises = view.workout.querySelector('[data-demo-exercises]'), nameOf = row => row.querySelector('strong').textContent;
  // The shared sample clears every mark when its length changes. Movements that stay keep theirs: the same
  // buttons mark those sets again, before anything is drawn.
  const kept = new Map();
  let restoring = false;
  const marksOn = () => [...exercises.children].some(row => rowCount(row) > 0);
  function lengthen(select, value) {
    for (const row of exercises.children) kept.set(nameOf(row), rowCount(row));
    select.value = value; select.dispatchEvent(new Event('change', {bubbles: true}));
    restoring = true;
    for (let index = 0; index < exercises.children.length; index += 1) for (let left = kept.get(nameOf(exercises.children[index])) ?? 0; left > 0; left -= 1) exercises.children[index].querySelector('.demo-log').click();
    restoring = false;
    status.textContent = `Sample plan changed to ${value} minutes.${marksOn() ? ' Sets you have marked stay with their movements.' : ''}`;
  }
  panel.querySelector('[data-demo-reset]').addEventListener('click', () => kept.clear());

  // Plan: each day is a small cairn. One stone for each movement, and longer sessions stack taller.
  {
    pages(view.plan, '.demo-plan-list');
    const label = view.plan.querySelector('.demo-select-label'), select = label.querySelector('select'), list = view.plan.querySelector('[data-demo-plan-list]');
    const lengths = make('div', 'sw-wk-lengths');
    lengths.setAttribute('role', 'group'); lengths.setAttribute('aria-label', 'Sample session length');
    const options = [...select.options].map(option => {
      const button = press('sw-wk-length'); button.dataset.length = option.value;
      button.append(make('b', '', option.value), ' minutes');
      button.addEventListener('click', () => { if (select.value !== option.value) { lengthen(select, option.value); gust(.4); } });
      return button;
    });
    lengths.append(...options); label.before(make('p', 'sw-wk-lengths-lead', 'Sample session length'), lengths); label.hidden = true;
    const tones = ['#93836f', '#a99a84', '#bcae98', '#cfc3ae'], rounds = ['46% 54% 44% 56%/58% 52% 48% 42%', '55% 45% 53% 47%/52% 58% 42% 48%', '48% 52% 56% 44%/60% 54% 46% 40%', '52% 48% 47% 53%/54% 58% 42% 46%'];
    const widths = [94, 82, 69, 54], shift = [[0, 4, -4, 3], [0, -4, 3, -4], [0, 3, -5, 2]];
    let last = null;
    function decorate() {
      const rows = [...list.children], minutes = Number(select.value), before = last, count = rows.length ? Number(rows[0].querySelector('span').textContent.match(/· (\d)/)?.[1] ?? 4) : 0;
      const changed = before && (before.minutes !== minutes || before.count !== count), was = changed ? (before.minutes / before.count) / (minutes / count) : 1;
      options.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.length === select.value)));
      rows.forEach((row, day) => {
        const text = row.querySelector('span'), number = make('p', 'sw-wk-cairn-min'), value = make('b', '', String(minutes)), pile = make('div', 'sw-wk-cairn');
        pile.setAttribute('aria-hidden', 'true');
        pile.style.setProperty('--minutes', String(minutes));
        number.append(value, ' min'); text.textContent = `${count} sample movements`;
        row.prepend(number, pile);
        for (let index = 0; index < count; index += 1) {
          const stone = make('i'), rest = `${shift[day % 3][index]}% 0`, timing = {duration: 620, delay: day * 60 + index * 30, easing: EASE, fill: 'backwards'};
          stone.style.cssText = `width:${widths[index] * (.84 + minutes / 260)}%;height:calc(${100 / count}% + 3px);bottom:${100 / count * index}%;translate:${rest};background-color:${tones[index]};border-radius:${rounds[(index + day) % 4]}`;
          pile.append(stone);
          if (!changed) continue;
          if (index >= before.count) motion(stone, [{translate: `${shift[day % 3][index]}% -26px`, opacity: 0}, {translate: rest, opacity: 1}], timing);
          else motion(stone, [{translate: `${shift[day % 3][index]}% ${(1 - was) * index * 100}%`, scale: `1 ${was}`}, {translate: rest, scale: '1 1'}], timing);
        }
        if (changed) {
          countUp(value, {from: before.minutes, to: minutes, duration: 600});
          motion(number, [{translate: `0 calc(var(--k) * ${minutes - before.minutes})`}, {translate: '0 0'}], {duration: 620, delay: day * 60, easing: EASE, fill: 'backwards'});
        }
      });
      last = {minutes, count};
    }
    new MutationObserver(decorate).observe(list, {childList: true});
    decorate();
    // Arriving, the stones come to rest once, from the ground up.
    arrive.plan = () => [...list.children].forEach((row, day) => { [...row.querySelectorAll('.sw-wk-cairn i'), row.querySelector('.sw-wk-cairn-min')].forEach((stone, index) => motion(stone, [{translate: `${(stone.style.translate || '0').split(' ')[0]} ${-10 - index * 5}px`}, {translate: stone.style.translate || '0 0'}], {duration: 700, delay: day * 80 + index * 40, easing: EASE, fill: 'backwards'})); });
  }

  // Workout: every set marked grows a leaf on the session's branch, and the person beside it does the movement once.
  // On a wide page the branch grows on the facing page; everywhere else it grows here, above the list.
  const scene = make('div', 'sw-wk-session'), note = make('p', 'sw-wk-branch-note');
  scene.setAttribute('aria-hidden', 'true');
  scene.append(make('div', 'sw-wk-person'), make('div', 'sw-wk-branch is-bare'));
  const scenes = [scene, growth?.querySelector('.sw-wk-session')].filter(Boolean).map(node => ({node, branch: branch(node.querySelector('.sw-wk-branch')), person: person(node.querySelector('.sw-wk-person'))}));
  const notes = [{node: note, first: () => 'Every set grows a leaf.'}, ...(growth ? [{node: growth.querySelector('.sw-wk-branch-note'), first: count => count === 9 ? 'Nine sample sets, nine leaves to come.' : 'Twelve sample sets, twelve leaves to come.'}] : [])];
  scenes[0].person.rest(false);
  let marked = 0, sets = 12;
  {
    const [left] = pages(view.workout, '.demo-list');
    left.append(scene, note);
    const moves = {'Goblet squat': 'squat', 'Dumbbell floor press': 'press', 'One-arm row': 'row', 'Dead bug': 'deadbug'};
    let counts = [], pressed = -1, latest = '';
    exercises.addEventListener('click', event => { if (!restoring) pressed = [...exercises.children].indexOf(event.target.closest('.demo-exercise')); }, true);
    function decorate() {
      const rows = [...exercises.children], now = rows.map(rowCount), same = counts.length === now.length, before = marked;
      const tapped = same ? now.findIndex((count, index) => count > counts[index]) : -1;
      rows.forEach((row, index) => {
        const picture = make('span', 'sw-wk-move'); picture.setAttribute('aria-hidden', 'true');
        picture.append(draw(figure(moves[nameOf(row)] ?? 'stand', {ground: false}))); hold(picture.firstElementChild, .92);
        row.prepend(picture); row.classList.toggle('is-done', now[index] === 3);
      });
      counts = now; marked = now.reduce((sum, count) => sum + count, 0); sets = now.length * 3;
      const done = marked === sets, whole = tapped >= 0 && now[tapped] === 3;
      if (whole) latest = nameOf(rows[tapped]);
      if (!now.includes(3)) latest = '';
      for (const item of scenes) {
        item.branch.show(marked, sets, {from: before});
        if (tapped < 0) { if (marked !== before || !same) item.person.rest(done); } else if (item.node.offsetWidth) item.person.move(moves[nameOf(rows[tapped])] ?? 'stand', done); else item.person.rest(done);
      }
      for (const {node, first} of notes) node.textContent = done ? 'A whole session. Enjoy the view.' : latest ? `${latest} is done.` : marked ? 'Your branch has started.' : first(sets);
      for (const room of [view.workout, growth]) room?.classList.toggle('is-finished', done);
      for (const update of updates) update(rows, now, before);
      if (tapped >= 0) {
        const button = rows[tapped].querySelector('.demo-log');
        motion(button, [{translate: '0 3px'}, {translate: '0 0'}], {duration: 260, easing: 'ease-out'});
        // The air answers every set. Loose leaves are kept for a finished movement and a finished session.
        gust(done ? 1.1 : whole ? .6 : .3);
        const place = done ? scenes.map(item => item.branch.node).find(node => node.offsetWidth) : whole ? button : null;
        if (place) scatter(...centre(place), {count: done ? 12 : 5, reach: Math.min(done ? 680 : 380, innerWidth * .8)});
        if (done) { for (const {node} of notes) settle(node, 200); status.textContent += ' That was the whole sample session.'; }
      }
      // The list is redrawn on every tap, so hand the keyboard back to the same button or the next one that works.
      if (pressed >= 0 && marked > before) {
        const working = rows.map(row => row.querySelector('.demo-log')), next = [...working.slice(pressed), ...working.slice(0, pressed)].find(button => !button.disabled) ?? view.workout.querySelector('[data-demo-open-progress]');
        next.focus({preventScroll: true});
      }
      pressed = -1;
    }
    new MutationObserver(decorate).observe(exercises, {childList: true});
    queueMicrotask(decorate);
    arrive.workout = () => scenes[0].branch.show(marked, sets, {replay: true});
  }

  // Coach: three written questions and the note that answers each one.
  {
    pages(view.coach, '.demo-select-label');
    const label = view.coach.querySelector('.demo-select-label'), select = label.querySelector('select'), response = view.coach.querySelector('[data-demo-response]');
    const asks = make('div', 'sw-wk-asks');
    asks.setAttribute('role', 'group'); asks.setAttribute('aria-label', 'Choose a sample question');
    const buttons = [...select.options].map(option => {
      const button = press('sw-wk-ask', option.textContent); button.dataset.ask = option.value; button.setAttribute('aria-pressed', String(option.selected));
      button.addEventListener('click', () => {
        select.value = option.value; select.dispatchEvent(new Event('change', {bubbles: true}));
        for (const item of buttons) item.setAttribute('aria-pressed', String(item === button));
        sway(response, 2.4); gust(.4);
      });
      return button;
    });
    asks.append(...buttons); label.before(asks); label.hidden = true;
    response.setAttribute('aria-live', 'polite');
    arrive.coach = () => { buttons.forEach((button, index) => settle(button, index * 80)); sway(response, 2, 160); };
  }

  // Progress: what was marked, movement by movement, then the weeks. A wide page keeps the weeks on its facing page.
  {
    pages(view.progress, '.demo-table');
    const table = view.progress.querySelector('.demo-table'), tally = make('ul', 'sw-wk-tally');
    table.classList.add('sw-wk-only-read'); table.before(tally);
    updates.push((rows, now) => tally.replaceChildren(...rows.map((row, index) => {
      const item = make('li'); item.append(make('span', '', nameOf(row)), draw(`<svg viewBox="0 0 96 40" aria-hidden="true" focusable="false">${[0, 1, 2].map(place => `<g transform="translate(${10 + place * 30} 32) rotate(24)"><circle r="3" fill="#d8c6a4"/>${leafArt(place < now[index], place)}</g>`).join('')}</svg>`), make('b', 'sw-wk-only-read', `${now[index]} of 3 sets marked`));
      return item;
    })));
    const rows = [...table.tBodies[0].rows].map(row => ({name: row.cells[0].textContent, value: Number(row.cells[1].textContent)})), unit = STEM_ROOM / Math.max(...rows.map(row => row.value));
    const chart = make('div', 'sw-wk-stems'), bed = make('div', 'sw-wk-stem-bed');
    chart.setAttribute('aria-hidden', 'true');
    chart.append(make('p', 'sw-wk-stems-title', table.caption.textContent), make('p', 'sw-wk-stems-unit', `${table.tHead.rows[0].cells[1].textContent}, a pair of leaves for each`), bed);
    const stems = [...rows, {name: 'This week', value: 1, now: true}].map(({name, value, now}, place) => { const stem = make('div', 'sw-wk-stem'), plot = make('div', 'sw-wk-stem-plot'), rise = make('i', 'sw-wk-rise'); if (now) stem.dataset.wkNow = String(unit); rise.append(make('b', '', String(now ? 0 : value))); rise.style.transform = numberAt(now ? 0 : value * unit); plot.append(draw(stemArt({value, unit, place, leaves: now ? 0 : value})), rise); stem.append(plot, make('span', '', name)); bed.append(stem); return stem; });
    table.before(chart);
    const week = thisWeek(stems.at(-1));
    updates.push((list, now, before) => week(marked === sets, marked > before));
    arrive.progress = () => { [...tally.children].forEach((item, index) => { settle(item, index * 70); item.querySelectorAll('.is-grown').forEach((leaf, place) => pop(leaf, 160 + index * 70 + place * 70)); }); rows.forEach(({value}, place) => growStem(stems[place], place, value, value * unit)); };
  }
  if (growth) {
    const now = growth.querySelector('[data-wk-now]'), week = thisWeek(now), unit = Number(now.dataset.wkNow), past = [...growth.querySelectorAll('[data-wk-week]')];
    updates.push((rows, list, before) => week(marked === sets, marked > before));
    watch(growth, () => { past.forEach((stem, place) => { const value = Number(stem.dataset.wkWeek); growStem(stem, place, value, value * unit); }); scenes.at(-1).branch.show(marked, sets, {replay: true}); }, {margin: '0px 0px -25% 0px'});
  }
  // What the last tap did is read out, not shown: the button, the branch and the total already say it.
  status.classList.add('sw-wk-only-read'); status.after(make('p', 'sw-wk-kept', 'Nothing is uploaded or saved.'));
  // The written answers are the last, quiet tab. Beside the growing page the workout opens first.
  const tabs = panel.querySelector('.demo-tabs');
  tabs.append(tabs.querySelector('[data-demo-tab="coach"]'));
  if (growth) tabs.querySelector('[data-demo-tab="workout"]').click();

  // Turning to another room: a thin page swings over and the air follows it.
  const sheets = [0, 1, 2].map(() => { const sheet = make('i', 'sw-wk-turning'); sheet.setAttribute('aria-hidden', 'true'); return sheet; });
  let seen = false;
  function turn(room, count = 1) {
    sheets.slice(0, count).forEach((sheet, index) => {
      room.append(sheet);
      // Beside the growing page the fold is on the right; on its own the notebook opens from the left.
      const way = getComputedStyle(sheet).getPropertyValue('--sw-hinge').trim() === 'right' ? 1 : -1, lift = angle => `perspective(1500px) rotateY(${way * angle}deg)`;
      motion(sheet, [{transform: lift(38), opacity: .85}, {transform: lift(96), opacity: .8, offset: .5}, {transform: lift(168), opacity: 0}], {duration: 620, delay: index * 170, easing: 'cubic-bezier(.4,.2,.5,1)'});
    });
  }
  const turned = new MutationObserver(records => {
    const room = records.map(record => record.target).find(target => !target.hidden);
    if (!room || !seen) return;
    turn(room); arrive[room.id.replace('sample-', '')]?.(); gust(.4);
  });
  for (const room of Object.values(view)) turned.observe(room, {attributes: true, attributeFilter: ['hidden']});
  watch(panel, () => { seen = true; const open = Object.entries(view).find(([, room]) => !room.hidden); if (open) { turn(open[1]); arrive[open[0]](); } gust(.6); }, {margin: '0px 0px -25% 0px'});
}

function sill(stage) {
  const stems = stage.querySelector('.sw-wk-sill-stems');
  if (stems) sail(stage, (force, time) => { stems.style.transform = force ? `rotate(${(force * (5 + 2 * Math.sin(time * 5.4))).toFixed(2)}deg)` : ''; });
}

export function start() {
  const section = document.querySelector('[data-sw-week]'), panel = document.querySelector('.demo-panel'), stage = document.querySelector('.sw-wk-book');
  if (section) evening(section);
  if (panel) notebook(panel, document.querySelector('[data-wk-growth]'));
  if (stage) sill(stage);
}
