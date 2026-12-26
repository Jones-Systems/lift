// Paper, plants and the last sunrise of Second Wind. As with the curtain, one drawing function
// makes both the still picture in the page and every moving frame, so the two always meet.
import {alongside, calm, centre, clamp, gust, lerp, sail, scatter, watch} from './second-wind-breeze.mjs';
import {confirming, screens, show} from './second-wind-app.mjs';
import {figure, play} from './second-wind-figure.mjs';
import {BASE, buildSession} from './session-model.mjs';

/** The first thing the returning page shows. */
export const clinicianFirst = {title: 'Your clinician’s guidance comes first.', lines: ['Follow the instructions and restrictions you were given.', 'Form does not replace clinical care, or judge whether you are ready to exercise.']};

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

/** One of three birds. Along runs from 0, down by the washing line, to 1, away over the hills. The far wing is a little shorter. */
export function bird(index, along, beat = 0) {
  const home = [[944, 512], [1092, 416], [1192, 470]][index], size = [17, 21, 14][index];
  const part = clamp(along * 1.16 - index * .08), x = lerp(990 + index * 14, home[0], part), y = lerp(664 - index * 5, home[1], 1 - (1 - part) ** 1.7) + 26 * Math.sin(part * Math.PI);
  const wing = part < 1 || beat ? Math.sin(part * 30 + beat + index * 1.3) : .4, tip = -size * (.3 + .5 * wing), elbow = -size * (.52 + .2 * wing), deep = elbow + size * .42;
  const at = (dx, dy) => pair([x + dx * size, y + dy]);
  return `M${at(-1.4, tip)}Q${at(-.62, elbow)} ${at(-.05, -size * .1)}Q${at(.5, elbow - size * .06)} ${at(1.05, tip - size * .12)}Q${at(.56, deep)} ${at(.2, size * .14)}L${at(.02, size * .34)}L${at(-.16, size * .16)}Q${at(-.7, deep)} ${at(-1.4, tip)}Z`;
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
const days = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'], dayNames = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

/**
 * One phone and the controls beside it. A set can be logged on the phone or with the button next to it:
 * both are the same press. A day in the little week and the Start button can be tapped as well.
 */
function working(device, {log, state, say, open, day}) {
  const order = ['squat', 'pull', 'push'];
  let move = 0, done = 0;
  const lift = () => buildSession({...state(), mode: 'strength'}).blocks.find(block => block.id === order[move]);
  const sets = () => Number(lift().detail.match(/^\d+/)[0]), last = () => move === order.length - 1;
  const live = () => device.querySelector('.sw-app:not(.is-leaving) [data-app-set]');
  const name = () => { log.textContent = done < sets() ? 'Log a set' : last() ? 'Start again' : 'Next movement'; };
  confirming(device, {
    set(count, all) {
      done = count; name();
      say(`${lift().name}: ${count} of ${all} example sets logged.`);
      const screen = live().closest('.sw-app');
      // The whole example is logged: the person stands tall for a moment.
      if (count === all && last()) {
        live().textContent = 'Start again';
        const holder = document.createElement('div');
        holder.innerHTML = figure('proud', {bare: state().equipment === 'bodyweight'}); // Fixed drawing, no outside data.
        screen.querySelector('.sw-figure').replaceWith(holder.firstElementChild);
        play(screen.querySelector('.sw-figure'), 1);
      }
      if (calm()) return;
      gust(.6);
      leavesFrom(...centre(screen.querySelectorAll('.sw-app-chips span')[count - 1]), {count: 4, reach: 180});
    },
    next() {
      const held = device.contains(document.activeElement);
      move = (move + 1) % order.length; done = 0; name(); open();
      say(`Next in the example: ${lift().name}.`);
      if (held) live().focus({preventScroll: true});
    }
  });
  log.addEventListener('click', () => { if (!live()) open(); live().click(); });
  device.addEventListener('click', ({target}) => {
    const spot = target.closest('.sw-app-week span');
    if (spot) day(days[[...spot.parentElement.children].indexOf(spot)]);
    else if (target.closest('.sw-app-today .sw-app-go')) { open(); say(`The example starts with ${lift().name}.`); }
  });
  device.classList.add('is-live');
  name();
  return {view: () => screens.workout(state(), {move: order[move], done, live: true}), restart() { move = 0; done = 0; name(); }};
}

/** How it works: a branch grows with the scroll, and the phone turns to the part being read. */
function walk(root) {
  const find = selector => [...root.querySelectorAll(selector)];
  const [device] = find('.sw-phone'), [stage] = find('.sw-walk-hold'), [stem] = find('.sw-limb path'), [path] = find('.sw-walk-path'), [status] = find('[data-now]'), [log] = find('[data-walk-log]'), steps = find('[data-step]');
  const minutes = find('[data-walk-minutes]'), week = find('[data-walk-day]'), state = {...BASE, minutes: 20};
  let day = 'wed', near = '', furthest = 0;
  const say = words => { status.textContent = words; };
  const mark = id => { for (const step of steps) step.classList.toggle('is-here', step.dataset.step === id); };
  const turn = id => { mark(id); root.dataset.at = id; show(device, views[id]()); };
  const lookAt = id => { day = id; press(week, week.find(button => button.dataset.walkDay === id)); turn('plan'); say(`The example plan now shows ${dayNames[days.indexOf(id)]}.`); };
  const book = working(device, {log, state: () => state, say, open: () => turn('workout'), day: lookAt});
  // Coach has no screen in this preview. The plan shows the written reason it would talk about.
  const views = {today: () => screens.today(state), plan: () => screens.plan(state, {day}), workout: () => book.view(), progress: () => screens.progress(), coach: () => screens.plan({...state, minutes: 20})};
  for (const button of minutes) button.addEventListener('click', () => {
    press(minutes, button); state.minutes = Number(button.dataset.walkMinutes); book.restart();
    turn('today'); say(`The example day is now ${state.minutes} minutes.`); gust(.5);
  });
  for (const button of week) button.addEventListener('click', () => { lookAt(button.dataset.walkDay); gust(.5); });
  for (const group of find('.sw-choices')) group.hidden = false;
  mark('today');
  if (!calm()) path.classList.add('is-growing');
  alongside(path, () => {
    // On a phone the text is read below the pinned screen, so the turning point sits in the upper part of that strip.
    const view = document.documentElement.clientHeight, narrow = matchMedia('(max-width:760px)').matches;
    const line = narrow ? stage.offsetHeight + Math.min(170, (view - stage.offsetHeight) * .5) : view * .5;
    const here = steps.findLast(step => step.getBoundingClientRect().top < line)?.dataset.step ?? '';
    if (here !== near) {
      const part = here || 'today';
      // The page opens on Today, so reaching that part only moves the picture. Any other part brings its own screen.
      if (part === 'today' && [undefined, 'top', 'today'].includes(root.dataset.at)) mark(part); else turn(part);
      root.dataset.at = here || 'top'; near = here; say('');
    }
    if (calm()) return;
    const box = path.getBoundingClientRect(), grown = clamp((view * .86 - box.top) / box.height);
    if (grown <= furthest) return;
    furthest = grown;
    stem.style.strokeDashoffset = String(Math.round((1 - grown) * 1.02 * 1000) / 1000);
    for (const step of steps) if (step.getBoundingClientRect().top < view * .84) step.classList.add('is-open');
  });
}

/** A starting point: each choice changes the app screen where it stands, and a set can be logged on it. */
function looks(root) {
  const frame = document.querySelector('.sw-look'), device = frame.querySelector('.sw-phone'), status = root.querySelector('[data-now]');
  const buttons = [...root.querySelectorAll('[data-look]')], said = button => JSON.parse(button.dataset.look);
  const settle = ({minutes = BASE.minutes, equipment = BASE.equipment}) => ({...BASE, minutes, equipment});
  let state = settle(said(buttons.find(button => button.getAttribute('aria-pressed') === 'true')));
  const say = words => { status.textContent = words; };
  const turn = (at, html) => { frame.dataset.at = at; show(device, html); };
  const byDay = buttons.some(button => said(button).day === 'mon');
  const plan = day => { if (byDay) press(buttons, buttons.find(button => said(button).day === day)); turn('plan', screens.plan(state, {day})); say(`The example plan now shows ${dayNames[days.indexOf(day)]}.`); };
  const book = working(device, {
    log: root.querySelector('[data-look-log]'), state: () => state, say, day: plan,
    open() {
      // The set belongs to Wednesday, so the day beside the phone says so too. The note is no longer on the screen.
      if (byDay) press(buttons, buttons.find(button => said(button).day === 'wed'));
      else if (said(buttons[0]).screen === 'note') press(buttons, null);
      turn('workout', book.view());
    }
  });
  root.hidden = false;
  for (const button of buttons) button.addEventListener('click', () => {
    const view = said(button);
    state = settle(view); book.restart(); gust(.5);
    if (byDay) { plan(view.day); return; }
    press(buttons, button);
    turn(view.screen, view.screen === 'note' ? screens.note(clinicianFirst) : view.screen === 'today' ? screens.today(state) : screens.plan(state, view.day ? {day: view.day} : undefined));
    say(view.say ?? '');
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
