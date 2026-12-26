// Paper, plants and the last sunrise of Second Wind. As with the curtain, one drawing function
// makes both the still picture in the page and every moving frame, so the two always meet.
import {alongside, calm, centre, clamp, gust, lerp, sail, scatter, watch} from './second-wind-breeze.mjs';
import {screens, show} from './second-wind-app.mjs';
import {play} from './second-wind-figure.mjs';
import {BASE, buildSession} from './session-model.mjs';

const round = value => Math.round(value * 10) / 10;
const pair = ([x, y]) => `${round(x)} ${round(y)}`;
const ease = part => part * part * (3 - 2 * part);

/** A sheet of paper in its own pixels. Lift 0 is a dog-eared corner at rest, 1 is that corner well up in the wind. */
export function paper(width, height, lift = 0, force = 0, time = 0) {
  // Small sheets turn up a small corner, so it never reaches their words.
  const size = clamp(Math.min(width, height * 1.5) / 520, .46, 1), across = (38 + lift * 92) * size, down = (32 + lift * 74) * size, steps = 12, radius = 9;
  // The free edges ripple more the further they are from the pinned top left corner.
  const right = y => [width + force * 7 * Math.sin(y / height * 6 - time * 7) * (y / height), y];
  const low = x => [x, height + force * 9 * Math.sin(x / width * 7 - time * 7) * (x / width) ** 1.4];
  const start = right(height - down), end = low(width - across);
  const side = Array.from({length: steps}, (_, step) => right(lerp(radius, height - down, (step + 1) / steps)));
  const foot = Array.from({length: steps}, (_, step) => low(lerp(width - across, radius, step / steps)));
  const page = `M${radius} 0H${round(width - radius)}Q${round(width)} 0 ${round(width)} ${radius}L${side.map(pair).join('L')}L${foot.map(pair).join('L')}L${radius} ${round(height)}Q0 ${round(height)} 0 ${round(height - radius)}V${radius}Q0 0 ${radius} 0Z`;
  // The corner folds over the crease between start and end, a little short of flat so it reads as lifted.
  const dx = end[0] - start[0], dy = end[1] - start[1];
  const part = ((width - start[0]) * dx + (height - start[1]) * dy) / (dx * dx + dy * dy);
  const crease = [start[0] + dx * part, start[1] + dy * part], away = [width - crease[0], height - crease[1]], reach = .9 - lift * .12;
  const tip = [crease[0] - away[0] * reach, crease[1] - away[1] * reach];
  const bend = (from, to, amount) => [(from[0] + to[0]) / 2 + amount * away[0], (from[1] + to[1]) / 2 + amount * away[1]];
  const flap = `M${pair(start)}Q${pair(bend(start, tip, .14))} ${pair(tip)}Q${pair(bend(tip, end, .14))} ${pair(end)}Q${pair(bend(end, start, .12))} ${pair(start)}Z`;
  const under = [tip[0] - 7 - lift * 16, tip[1] - 4 - lift * 9];
  const shade = `M${pair(start)}Q${pair(bend(start, under, .1))} ${pair(under)}Q${pair(bend(under, end, .1))} ${pair(end)}Z`;
  return {page, flap, shade};
}

/** One of five birds. Along runs from 0, down by the washing line, to 1, scattered in the morning sky. */
export function bird(index, along, beat = 0) {
  const home = [[930, 540], [1058, 462], [1126, 388], [1216, 446], [1300, 366]][index], size = [20, 15, 18, 13, 16][index];
  const part = clamp(along * 1.24 - index * .06), x = lerp(978 + index * 12, home[0], part), y = lerp(668 - index * 5, home[1], 1 - (1 - part) ** 1.7) + 26 * Math.sin(part * Math.PI);
  const wing = part < 1 || beat ? Math.sin(part * 34 + beat + index * 1.3) : .55;
  const tip = -size * (.35 + .5 * wing), elbow = -size * (.62 + .16 * wing);
  return `M${round(x - size * 1.25)} ${round(y + tip)}Q${round(x - size * .5)} ${round(y + elbow)} ${round(x)} ${round(y)}Q${round(x + size * .5)} ${round(y + elbow)} ${round(x + size * 1.25)} ${round(y + tip)}`;
}

/** Sheets lift a corner in a gust, and turn it up further for a pointer or the keyboard. */
function sheets() {
  for (const svg of document.querySelectorAll('[data-paper]')) {
    const host = svg.parentElement, parts = Object.fromEntries([...svg.querySelectorAll('[data-part]')].map(node => [node.dataset.part, node])), cast = svg.querySelector('.sw-paper-shadow');
    const size = {width: 0, height: 0}, rest = Number(svg.dataset.paper);
    let held = 0, goal = 0, speed = 0, force = 0, time = 0, frame = 0;
    const draw = () => {
      if (!size.width) return;
      const shape = paper(size.width, size.height, clamp(rest + held * .62 + force * .5, 0, 1.15), force, time);
      for (const [name, node] of Object.entries(parts)) node.setAttribute('d', shape[name]);
      cast.setAttribute('d', shape.page);
      host.style.transform = force || held ? `translate(${round(force * 5)}px,${round(-force * 8 - held * 4)}px) rotate(${Math.round((force * (-1.1 + .5 * Math.sin(time * 5)) - held * .5) * 100) / 100}deg)` : '';
    };
    const measure = () => {
      if (svg.clientWidth < 80) return;
      size.width = svg.clientWidth; size.height = svg.clientHeight;
      svg.setAttribute('viewBox', `0 0 ${size.width} ${size.height}`);
      draw();
    };
    new ResizeObserver(measure).observe(svg);
    sail(host, (power, seconds) => { force = power; time = seconds; draw(); });
    if (calm()) continue;
    const settle = () => {
      speed = (speed + (goal - held) * .09) * .78; held += speed;
      if (Math.abs(goal - held) < .003 && Math.abs(speed) < .003) { held = goal; frame = 0; } else frame = requestAnimationFrame(settle);
      draw();
    };
    const turn = to => { goal = to; if (!frame) frame = requestAnimationFrame(settle); };
    host.addEventListener('pointerenter', () => turn(1));
    host.addEventListener('pointerleave', () => turn(0));
    host.addEventListener('focusin', () => turn(1));
    host.addEventListener('focusout', () => turn(0));
  }
}

/** Plants, cloths and loose things in the pictures: they lean about their stem, or are carried a little way. */
function pictures(root) {
  for (const svg of root.querySelectorAll('svg')) {
    const leaning = [...svg.querySelectorAll('[data-sway]')].map((node, index) => [node, ...node.dataset.sway.split(' ').map(Number), index]);
    const carried = [...svg.querySelectorAll('[data-drift]')].map((node, index) => [node, ...node.dataset.drift.split(' ').map(Number), index]);
    if (!leaning.length && !carried.length) continue;
    sail(svg, (force, time) => {
      for (const [node, turn, x, y, index] of leaning) node.setAttribute('transform', `rotate(${round(force * turn * (1 + .4 * Math.sin(time * 6 + index)))} ${x} ${y})`);
      for (const [node, x, y, turn, index] of carried) node.setAttribute('transform', `translate(${round(force * x)} ${round(force * (y + 5 * Math.sin(time * 5 + index)))}) rotate(${round(force * turn * .4)})`);
    });
  }
}

/** The sun comes up at the visitor's own pace: the scroll is the clock. */
function sunrise(dawn) {
  const part = name => dawn.querySelector(`.sw-dawn-${name}`);
  const sun = part('sun'), glow = part('glow'), dusk = part('dusk'), shade = part('shade'), flock = [...part('birds').querySelectorAll('path')];
  let along = 1, beat = 0;
  const fly = () => flock.forEach((node, index) => node.setAttribute('d', bird(index, along, beat)));
  if (calm()) return;
  alongside(dawn, progress => {
    const up = ease(clamp((progress - .12) / .4));
    sun.style.transform = `translate3d(0,${round((1 - up) * 30)}%,0)`;
    glow.style.transform = `translate3d(0,${round((1 - up) * 24)}%,0) scale(${Math.round((.62 + up * .38) * 1000) / 1000})`;
    dusk.style.opacity = String(Math.round((1 - up) * 100) / 100);
    shade.style.opacity = String(Math.round((1 - up) * 34) / 100);
    along = clamp((progress - .24) / .4); fly();
  });
  sail(dawn, (force, time) => { beat = force ? force * 1.5 * Math.sin(time * 14) : 0; fly(); });
}

const press = (buttons, chosen) => { for (const button of buttons) button.setAttribute('aria-pressed', String(button === chosen)); };
const nothingSaved = 'Nothing is saved.';

/** How it works: a branch grows with the scroll, and the phone turns to the part being read. Its buttons change the screen in place. */
function walk(root) {
  const find = selector => [...root.querySelectorAll(selector)];
  const [device] = find('.sw-phone'), [stem] = find('.sw-limb path'), [path] = find('.sw-walk-path'), [status] = find('[data-walk-status]'), [log] = find('[data-walk-log]'), steps = find('[data-step]');
  const order = ['squat', 'pull', 'push'], days = {mon: 'Monday', wed: 'Wednesday', fri: 'Friday'}, state = {...BASE, minutes: 20};
  let day = 'wed', move = 0, done = 0, near = 'today', furthest = 0;
  const lift = () => buildSession(state).blocks.find(block => block.id === order[move]), sets = () => Number(lift().detail.match(/^\d+/)[0]);
  // Coach has no screen of its own in this preview: it is one line of text, and the phone stays as it was.
  const views = {today: () => screens.today(state), plan: () => screens.plan(state, {day}), workout: () => screens.workout(state, {move: order[move], done}), progress: () => screens.progress()};
  const mark = id => { for (const step of steps) step.classList.toggle('is-here', step.dataset.step === id); };
  const turn = (id, how) => { mark(id); if (!views[id]) return null; root.dataset.at = id; return show(device, views[id](), how); };
  const label = () => { log.textContent = done < sets() ? 'Log a set' : move < order.length - 1 ? 'Next movement' : 'Start again'; };
  const choices = (kind, choose) => {
    const buttons = find(`[data-walk-${kind}]`);
    for (const button of buttons) button.addEventListener('click', () => { press(buttons, button); status.textContent = `${choose(button.getAttribute(`data-walk-${kind}`))} ${nothingSaved}`; gust(.5); });
  };
  choices('minutes', value => { state.minutes = Number(value); done = 0; label(); turn('today'); return `The example day is now ${value} minutes.`; });
  choices('day', value => { day = value; turn('plan'); return `The example plan now shows ${days[value]}.`; });
  log.addEventListener('click', () => {
    // A logged set changes the same screen where it is. Only a new movement turns the page.
    const logged = done < sets();
    if (logged) done += 1; else { move = (move + 1) % order.length; done = 0; }
    const fresh = turn('workout', {move: !logged}); label();
    status.textContent = done ? `${lift().name}: ${done} of ${sets()} example sets logged. ${nothingSaved}` : `Next in the example: ${lift().name}.`;
    if (!logged || calm()) return;
    play(fresh.querySelector('.sw-figure'), 1);
    const leaf = fresh.querySelectorAll('.sw-app-chips span')[done - 1];
    leaf.animate([{scale: .2}, {scale: 1.4, offset: .5}, {scale: 1}], {duration: 520, easing: 'cubic-bezier(.3,1.4,.4,1)'});
    gust(.8);
    leavesFrom(...centre(leaf), {count: 6, reach: 220});
  });
  for (const group of find('.sw-choices')) group.hidden = false;
  mark('today');
  if (!calm()) path.classList.add('is-growing');
  alongside(path, () => {
    const view = document.documentElement.clientHeight, line = view * (matchMedia('(max-width:760px)').matches ? .78 : .5);
    const here = steps.findLast(step => step.getBoundingClientRect().top < line)?.dataset.step ?? 'today';
    if (here !== near) { near = here; turn(here); }
    if (calm()) return;
    const box = path.getBoundingClientRect(), grown = clamp((view * .86 - box.top) / box.height);
    if (grown <= furthest) return;
    furthest = grown;
    stem.style.strokeDashoffset = String(Math.round((1 - grown) * 1.02 * 1000) / 1000);
    for (const step of steps) if (step.getBoundingClientRect().top < view * .84) step.classList.add('is-open');
  });
}

/** A starting point: each choice changes the app screen where it stands. */
function looks(root) {
  const device = document.querySelector('.sw-look .sw-phone'), buttons = [...root.querySelectorAll('[data-look]')], status = root.querySelector('[data-look-status]');
  root.hidden = false;
  for (const button of buttons) button.addEventListener('click', () => {
    const {screen, day, ...change} = JSON.parse(button.dataset.look);
    press(buttons, button);
    show(device, screens[screen]({...BASE, ...change}, day ? {day} : undefined));
    status.textContent = `The example screen now shows: ${button.textContent}. ${nothingSaved}`;
    gust(.6);
  });
}

/** Beside an article a stem grows with the reading, and the part being read is marked in the contents. */
function reading(root) {
  const text = root.querySelector('.sw-read-text'), stem = root.querySelector('[data-read-stem]');
  const marks = [...root.querySelectorAll('nav a')].map(link => [link, document.getElementById(link.hash.slice(1))]).filter(([, section]) => section);
  if (!marks.length) return;
  alongside(text, () => {
    const line = document.documentElement.clientHeight * .4, box = text.getBoundingClientRect();
    const here = marks.findLastIndex(([, section]) => section.getBoundingClientRect().top < line);
    marks.forEach(([link], index) => { link.classList.toggle('is-read', index <= here); if (index === here) link.setAttribute('aria-current', 'location'); else link.removeAttribute('aria-current'); });
    stem.style.strokeDashoffset = String(Math.round((1 - clamp((line - box.top) / (box.height * .86))) * 1000) / 1000);
  });
}

/** Leaves that blow off a point but stay inside the page, so they never widen it on a phone. */
function leavesFrom(x, y, options) {
  const host = document.querySelector('.sw-inner'), box = host.getBoundingClientRect();
  scatter(x - box.left - scrollX, y - box.top - scrollY, {...options, host});
}

/** The first breath of air on an inner page. After that the picture answers the pointer. */
function openings() {
  const art = document.querySelector('.sw-open-art,.sw-place-first,.sw-walk-hold');
  if (!art || calm()) return;
  setTimeout(() => {
    gust(.9);
    const words = document.querySelector('.sw-open-copy h1 em,.sw-places-intro h1 em');
    if (words) { const [x, y] = centre(words), box = words.getBoundingClientRect(); leavesFrom(x + box.width / 2, y + box.height / 2, {count: 5, reach: Math.min(480, innerWidth * .4)}); }
  }, 600);
  let last = 0;
  art.addEventListener('pointermove', event => {
    if (event.pointerType !== 'mouse' || event.timeStamp - last < 1100 || Math.abs(event.movementX) + Math.abs(event.movementY) < 6) return;
    last = event.timeStamp; gust(.45);
  });
}

/** Small drawings that grow once their section is reached. The page arrives with them full grown. */
function growing() {
  if (calm()) return;
  for (const root of document.querySelectorAll('[data-grow]')) {
    root.classList.add('is-seed');
    watch(root, () => { root.classList.remove('is-seed'); gust(.7); }, {threshold: .35});
  }
}

export function start() {
  sheets();
  growing();
  for (const root of document.querySelectorAll('[data-sw-pages],.sw-dawn')) pictures(root);
  const parts = [['.sw-dawn', sunrise], ['[data-walk]', walk], ['.sw-look-choices', looks], ['.sw-read', reading]];
  for (const [selector, wake] of parts) { const root = document.querySelector(selector); if (root) wake(root); }
  openings();
}
