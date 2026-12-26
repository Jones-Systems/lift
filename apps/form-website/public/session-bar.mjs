// The barbell drawings for the session design: a workout as plates on a bar, a bar of sets, and weeks on pegs.
// The string builders run in the static build and in the browser; the mount functions only add movement.
import {barSegments} from './session-model.mjs';

const esc = value => String(value).replace(/[&<>"']/g, character => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[character]));
const clamp = (value, low = 0, high = 1) => Math.min(high, Math.max(low, value));
const mix = (from, to, amount) => from + (to - from) * amount;

// Plate height by role, as a share of the tallest plate.
const HEIGHT = {
  warmup: .5, squat: 1, pull: .93, push: .84, single: .75, carry: .68, mobility: .56, cooldown: .45,
  settle: .48, spine: .66, hips: .82, shoulders: .68, rest: .45
};
const SPAN = {strength: 50, calm: 30};

// One groove between every two minutes (or reps), so thickness can be counted as well as seen.
const grooves = parts => Array.from({length: Math.max(0, parts - 1)}, (_, index) => `<b style="left:calc(${+((index + 1) / parts * 100).toFixed(2)}% - var(--rx))"></b>`).join('');
const disc = (parts = 0, extra = '') => `<span class="disc${extra}" aria-hidden="true"><i class="disc-back"></i><i class="disc-rim">${grooves(parts)}</i><i class="disc-face"></i></span>`;

/** The plates of a session in their stable order, with positions in minutes along the bar. */
function layout(session) {
  const blocks = new Map(session.blocks.map(block => [block.id, block]));
  const plates = barSegments(session).filter(segment => segment.id !== 'back' && segment.id !== 'free').map(({id, minutes}) => {
    const block = blocks.get(id);
    return {id, minutes, h: HEIGHT[id], block, label: block ? (session.mode === 'calm' ? block.role : block.name) : ''};
  });
  const shown = plates.filter(plate => plate.minutes > 0);
  let at = 0;
  shown.forEach((plate, index) => {
    plate.at = at;
    at += plate.minutes;
    plate.left = cover(plate.h, shown[index - 1]?.h);
    plate.right = cover(plate.h, shown[index + 1]?.h);
    plate.order = index;
    plate.beside = Math.max(plate.h, shown[index + 1]?.h ?? 0);
    plate.end = index === 0 ? 'first' : index === shown.length - 1 ? 'last' : '';
  });
  return {plates, shown, total: at};
}

// A taller neighbour's curve covers part of a small plate. Labels keep to what is still visible.
// The result is a share of the tallest plate, which the stylesheet multiplies by --turn.
const cover = (h, other = 0) => other > h ? +(Math.sqrt(1 - Math.min(1, (h + .1) / other) ** 2) * other).toFixed(4) : 0;

function span(session, size, total) {
  if (size === 'mini') return total + .6;
  if (size === 'hero') return Math.max(total + 3, session.mode === 'calm' ? 25 : 40);
  return SPAN[session.mode];
}

const describe = ({block, minutes}) => block ? `${block.name}, ${minutes} ${minutes === 1 ? 'minute' : 'minutes'}, ${block.detail.charAt(0).toLowerCase()}${block.detail.slice(1)}` : '';
const plateStyle = plate => `--m:${plate.minutes};--x:${plate.at ?? 0};--h:${plate.h};--l:${plate.left ?? 0};--r:${plate.right ?? 0};--n:${plate.beside ?? plate.h};--k:${plate.order ?? 0}`;

function plateHtml(plate, {size, interactive}) {
  const absent = `${plate.end ? ` data-end="${plate.end}"` : ''}${plate.minutes ? '' : ' hidden'}`;
  if (size === 'mini') return `<span class="sbar-plate" data-id="${plate.id}" data-minutes="${plate.minutes}" style="${plateStyle(plate)}"${absent}>${disc()}</span>`;
  const inside = `<span class="sbar-num" aria-hidden="true"><span class="sbar-pop"><b>${plate.minutes || ''}</b><small>min</small></span></span>${disc(plate.minutes)}<span class="sbar-name" aria-hidden="true"><span>${esc(plate.label)}</span></span>`;
  return interactive
    ? `<button type="button" class="sbar-plate" data-id="${plate.id}" data-minutes="${plate.minutes}" aria-pressed="false" aria-label="${esc(describe(plate))}" style="${plateStyle(plate)}"${absent}>${inside}</button>`
    : `<span class="sbar-plate" role="listitem" data-id="${plate.id}" data-minutes="${plate.minutes}" style="${plateStyle(plate)}"${absent}>${inside}<span class="sbar-said">${esc(describe(plate))}</span></span>`;
}

/** One session as a loaded barbell. Thickness is minutes, height is the movement's role. */
export function sessionBar(session, {size = 'full', interactive = false} = {}) {
  const {plates, shown, total} = layout(session);
  const live = interactive && size !== 'mini';
  const role = size === 'mini' ? 'aria-hidden="true"' : `role="${live ? 'group' : 'list'}" aria-label="${esc(`${session.minutes} minutes, movement by movement`)}"`;
  const gap = Math.min(120, Math.round(600 / Math.max(1, shown.length - 1)));
  return `<div class="sbar sbar-${esc(size)}" data-sbar data-size="${esc(size)}" data-mode="${session.mode}"${live ? ' data-interactive' : ''} style="--span:${span(session, size, total)}${size === 'hero' ? `;--count:${shown.length};--gap:${gap}ms` : ''}"><div class="sbar-rig"><span class="sbar-steel" aria-hidden="true"><i class="sbar-shaft"></i><i class="sbar-sleeve"></i><i class="sbar-collar"></i></span><div class="sbar-plates" ${role}>${plates.map(plate => plateHtml(plate, {size, interactive: live})).join('')}</div></div></div>`;
}

/** A shorter bar for the sets of one movement, with outlines where the next sets will go. */
export function setBar({target = 3} = {}) {
  const ghosts = Array.from({length: target}, (_, index) => `<span class="setbar-ghost" style="--x:${index};--m:1"></span>`).join('');
  return `<div class="setbar" data-setbar data-target="${target}" style="--span:${target + .3}"><div class="sbar-rig"><span class="sbar-steel" aria-hidden="true"><i class="sbar-shaft"></i><i class="sbar-sleeve"></i><i class="sbar-collar"></i></span><div class="setbar-ghosts" aria-hidden="true">${ghosts}</div><ol class="setbar-plates" aria-label="Sets logged"></ol><span class="setbar-clip" aria-hidden="true" hidden>${disc()}</span></div></div>`;
}

const PEG_COLOURS = ['red', 'amber', 'blue', 'green', 'lilac'];
const pegPlate = (column, index) => `<span class="flat" style="--i:${index};--c:var(--s-${PEG_COLOURS[(column * 2 + index * 3) % PEG_COLOURS.length]});--w:${[1, .9, .96, .84, .92][(column + index * 2) % 5]}"><i></i></span>`;

const pegGhost = index => `<span class="peg-ghost" style="--i:${index}"></span>`;

/** Weeks as pegs with one plate for each sample session. */
export function pegs(weeks) {
  const room = Math.max(2, ...weeks.map(week => week.count + (week.live ? 1 : 0)));
  const columns = weeks.map((week, column) => `<li class="peg"${week.live ? ' data-live' : ''} data-count="${week.count}" style="--n:${week.count + (week.live ? 1 : 0)}"><span class="peg-num"><b>${week.count}</b></span><span class="peg-stack" aria-hidden="true"><i class="peg-post"></i>${week.live ? pegGhost(week.count) : ''}${Array.from({length: week.count}, (_, index) => pegPlate(column, index)).join('')}</span><span class="peg-label">${esc(week.label)}</span></li>`).join('');
  return `<div class="pegs" data-pegs style="--room:${room};--weeks:${weeks.length}"><ol class="pegs-row">${columns}</ol><span class="pegs-base" aria-hidden="true"></span></div>`;
}

// ---- Movement ----

const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const live = new Set();
let frame = 0, last = 0;

function tick(now) {
  frame = 0;
  const time = Math.min(.05, Math.max(0, (now - last) / 1000));
  last = now;
  for (const step of [...live]) if (!step(time)) live.delete(step);
  if (live.size && !frame) frame = requestAnimationFrame(tick);
}

function wake(step) {
  live.add(step);
  if (!frame) { last = performance.now(); frame = requestAnimationFrame(tick); }
}

/** A value on a spring. `bounce` below 1 lets it swing past its rest a little. */
function spring(value, stiffness, bounce) {
  return {
    value, speed: 0, rest: value,
    step(time) {
      for (let left = time; left > 0; left -= 1 / 240) {
        const slice = Math.min(left, 1 / 240);
        this.speed += ((this.rest - this.value) * stiffness - this.speed * 2 * bounce * Math.sqrt(stiffness)) * slice;
        this.value += this.speed * slice;
      }
      if (Math.abs(this.speed) < 2 && Math.abs(this.rest - this.value) < .06) { this.value = this.rest; this.speed = 0; }
      return this.speed !== 0 || this.value !== this.rest;
    },
    snap(value) { this.value = this.rest = value; this.speed = 0; }
  };
}

const pop = (element, {size = 1.22, ms = 340} = {}) => element?.animate([
  {transform: 'translateY(40%) scale(.4)', opacity: 0},
  {transform: `translateY(-10%) scale(${size})`, opacity: 1, offset: .5, easing: 'ease-out'},
  {transform: 'none', opacity: 1}
], {duration: ms, easing: 'cubic-bezier(.2,.8,.3,1)'});

const bump = element => element?.animate([{transform: 'none'}, {transform: 'translateY(-8%) scale(1.16)', offset: .4}, {transform: 'none'}], {duration: 300, easing: 'ease-out'});

/** One plate on a bar: where it is, how thick it is, and how it is travelling. */
function body(element) {
  return {
    element, disc: element.querySelector('.disc:not(.disc-pale)'), num: element.querySelector('.sbar-num'),
    // Places and thicknesses share one spring, so plates stay side by side while a plate between them grows or shrinks.
    x: spring(0, 340, .6), m: spring(1, 340, .6), lean: spring(0, 340, .8), give: spring(0, 760, .42),
    y: 0, rise: 0, tilt: 0, trip: null, parked: false, gone: false
  };
}

function draw(plate) {
  const {element, disc: shape, num} = plate;
  const across = plate.x.value - plate.x.rest + plate.give.value, ratio = plate.m.value / plate.m.rest;
  const turned = plate.tilt ? ` rotate(${plate.tilt.toFixed(2)}deg)` : '';
  element.style.transform = across || plate.y || turned ? `translate3d(${across.toFixed(2)}px,${plate.y.toFixed(2)}px,0)${turned}` : '';
  element.style.opacity = plate.parked ? 0 : plate.trip?.fade ?? '';
  const [, rim, face] = shape.children;
  rim.style.transform = ratio === 1 ? '' : `scaleX(${ratio.toFixed(4)})`;
  face.style.transform = ratio === 1 ? '' : `translateX(${((ratio - 1) * 100).toFixed(3)}%)`;
  if (num) {
    const aside = (plate.m.value - plate.m.rest) / 2 + plate.lean.value - plate.lean.rest;
    num.style.transform = aside ? `translateX(${aside.toFixed(2)}px)` : '';
  }
}

// Journeys a plate can make. Each returns its share of the way across, its height above the bar, its tilt and its opacity.
const TRIPS = {
  slide: {ms: 330, path: p => ({along: p * (1.5 - .5 * p), fade: clamp(p * 7)})},
  drop: {ms: 340, path: p => ({along: 1 - (1 - p) ** 2, up: 1 - p * p, tilt: 1 - p, fade: clamp(p * 5)})},
  // Out along the bar and home again, for plates the visitor can already see.
  fan: {ms: 380, path: p => p < .4 ? {along: (1 - p / .4) ** 2, fade: 1} : {along: (p - .4) / .6 * (1.5 - .5 * (p - .4) / .6), fade: 1}},
  back: {ms: 220, path: p => ({along: 1 - (1 - p) ** 2, up: 1 - p * p, tilt: 1 - p, fade: 1})},
  leave: {ms: 330, path: p => ({along: p ** 1.8, fade: clamp((1 - p) * 4)})},
  tip: {ms: 520, path: p => ({along: p, toss: p, tilt: p, fade: clamp((1 - p) * 2.6)})}
};

/** Everything that moves along one steel bar. Shared by the session bar and the bar of sets. */
function rig(root) {
  const frameElement = root.querySelector('.sbar-rig');
  const dip = spring(0, 330, .22);
  const bodies = [];
  const later = [];
  let clock = 0;

  // The plate that lands pushes the ones before it, a little less each time, and the bar takes the weight.
  function land(plate, force = 1) {
    const row = bodies.filter(other => !other.gone && !other.parked && !other.trip).sort((a, b) => a.x.rest - b.x.rest);
    const at = row.indexOf(plate);
    plate.give.speed -= 175 * force;
    for (let index = at - 1, give = 215 * force; index >= 0; index -= 1, give *= .7) row[index].give.speed -= give;
    dip.speed += 120 * force;
    plate.landed?.(plate);
    plate.landed = null;
  }

  function travel(plate, time) {
    const trip = plate.trip;
    trip.time += time * 1000;
    if (trip.time < 0) return;
    plate.parked = false;
    const {ms, path} = TRIPS[trip.kind];
    const share = Math.min(1, trip.time / (trip.ms ?? ms)), now = path(share);
    plate.x.value = mix(trip.x, trip.to ?? plate.x.rest, now.along);
    plate.y = now.toss === undefined ? trip.y * (now.up ?? 0) : trip.y - trip.lift * 4 * now.toss * (.62 - now.toss);
    plate.tilt = now.toss === undefined ? trip.tilt * (now.tilt ?? 0) : trip.tilt * now.tilt;
    trip.fade = now.fade;
    if (share < 1) return;
    plate.trip = null; plate.y = 0; plate.tilt = 0; plate.rise = 0;
    if (plate.gone) { plate.left?.(plate); return; }
    plate.x.value = plate.x.rest; plate.x.speed = 0;
    land(plate, trip.force);
  }

  function step(time) {
    clock += time * 1000;
    for (let index = later.length - 1; index >= 0; index -= 1) if (later[index].at <= clock) later.splice(index, 1)[0].run();
    let moving = later.length > 0;
    for (const plate of [...bodies]) {
      if (plate.trip) { travel(plate, time); moving = true; }
      else if (!plate.gone && !plate.parked) {
        if (plate.x.step(time)) moving = true;
        if (plate.give.step(time)) moving = true;
        if (plate.y < 0 || plate.rise < 0) {
          plate.rise += 3400 * time; plate.y += plate.rise * time; moving = true;
          if (plate.y >= 0) {
            plate.y = 0;
            const fall = plate.rise;
            plate.rise = fall > 260 ? -fall * .32 : 0;
            dip.speed += fall * .16;
          }
        }
      }
      if (plate.m.step(time)) moving = true;
      if (plate.lean.step(time)) moving = true;
      if (bodies.includes(plate)) draw(plate);
    }
    if (dip.step(time)) moving = true;
    frameElement.style.transform = dip.value ? `rotate(${(dip.value / Math.max(320, root.clientWidthNow) * 57.3).toFixed(4)}deg)` : '';
    if (!moving) root.classList.remove('is-moving');
    return moving;
  }

  return {
    bodies, dip, land,
    start() { root.classList.add('is-moving'); wake(step); },
    after(ms, run) { later.push({at: clock + ms, run}); },
    forget() { later.length = 0; },
    send(plate, kind, {wait = 0, ms, x, to, y = 0, tilt = 0, lift = 0, force = 1} = {}) {
      plate.trip = {kind, ms, time: -wait, x: x ?? plate.x.value, to, y, tilt, lift, force, fade: kind === 'slide' || kind === 'drop' ? 0 : 1};
      if (wait > 0) plate.parked = kind === 'slide' || kind === 'drop';
    },
    hop(plate, power = 1) {
      if (plate.trip || plate.gone || plate.parked) return;
      plate.rise = -380 * power;
      if (plate.y === 0) plate.y = -.01;
      for (const other of bodies) if (other !== plate && !other.gone && !other.trip) {
        const away = other.x.rest - plate.x.rest, near = Math.abs(away) / Math.max(1, plate.m.rest);
        other.give.speed += Math.sign(away) * 130 * power / (1 + near * near * .5);
      }
    },
    still() {
      later.length = 0;
      for (const plate of [...bodies]) {
        if (plate.gone) plate.left?.(plate);
        plate.trip = null; plate.parked = false; plate.y = 0; plate.rise = 0; plate.tilt = 0;
        plate.x.snap(plate.x.rest); plate.m.snap(plate.m.rest); plate.lean.snap(plate.lean.rest); plate.give.snap(0);
        plate.landed?.(plate); plate.landed = null;
        draw(plate);
      }
      dip.snap(0);
      frameElement.style.transform = '';
    }
  };
}

const mounted = new WeakMap();

/** Brings a session bar to life. Without it the static bar is already complete. */
export function mountBar(root) {
  if (mounted.has(root)) return mounted.get(root);
  const size = root.dataset.size, interactive = root.hasAttribute('data-interactive'), mini = size === 'mini', hero = size === 'hero';
  const track = root.querySelector('.sbar-plates');
  const machine = rig(root);
  const listeners = new Set();
  let selected = null, width = 0, height = 0, turn = 0;

  function measure() {
    width = track.clientWidth; height = track.clientHeight;
    root.clientWidthNow = root.clientWidth;
    turn = Number(getComputedStyle(root.querySelector('.sbar-rig')).getPropertyValue('--turn'));
    return width / Number(root.style.getPropertyValue('--span'));
  }

  const bodyOf = id => machine.bodies.find(plate => plate.id === id);
  function adopt(element) {
    const plate = body(element);
    plate.id = element.dataset.id; plate.minutes = Number(element.dataset.minutes); plate.gone = element.hidden;
    plate.left = () => { element.hidden = true; element.style.zIndex = ''; };
    machine.bodies.push(plate);
    return plate;
  }
  for (const element of track.children) adopt(element);

  // Reads the resting places once, before a movement starts. Nothing is measured while plates move.
  function settle(unit, {snap = true} = {}) {
    for (const plate of machine.bodies) {
      if (plate.gone) continue;
      const style = plate.element.style;
      const x = Number(style.getPropertyValue('--x')) * unit, m = Math.max(.5, plate.minutes * unit), side = (Number(style.getPropertyValue('--l')) - Number(style.getPropertyValue('--r'))) / 2 * height * turn;
      if (snap && !plate.trip) { plate.x.snap(x); plate.m.snap(m); plate.lean.snap(side); }
      else { plate.x.rest = x; plate.m.rest = m; plate.lean.rest = side; }
    }
  }
  const idle = () => !root.classList.contains('is-moving');
  const inOrder = () => machine.bodies.filter(plate => !plate.gone).sort((a, b) => a.x.rest - b.x.rest);
  const popNumber = plate => { const label = plate.element.querySelector('.sbar-pop'); label?.getAnimations().forEach(animation => animation.cancel()); label?.style.removeProperty('opacity'); if (!calm()) pop(label); };

  // The hero loads itself from the stylesheet at first paint. Once that is over, or a visitor gets there first,
  // the stylesheet steps aside so a plate that comes back later does not repeat the entrance.
  const arrived = () => { if (hero) root.dataset.arrived = ''; };
  if (hero) {
    const running = root.getAnimations?.({subtree: true}) ?? [];
    Promise.allSettled(running.map(animation => animation.finished)).then(arrived);
  }

  // The plates spread along the bar and knock back together one after another. They start from where they are,
  // so a visitor who already sees the bar never sees it empty.
  function load() {
    if (calm() || mini) { machine.still(); return; }
    if (hero && !root.hasAttribute('data-arrived')) return;
    const unit = measure();
    settle(unit);
    const row = inOrder(), last = row.at(-1);
    if (!last) return;
    const gap = Math.min(110, 560 / Math.max(1, row.length - 1)), room = Math.max(width * .04, width - last.x.rest - last.m.rest);
    row.forEach((plate, index) => {
      plate.landed = () => bump(plate.element.querySelector('.sbar-pop'));
      machine.send(plate, 'fan', {ms: 400 + index * gap, x: plate.x.rest + room * (index + 1) / row.length});
    });
    machine.start();
  }

  function say(plate, wanted) {
    const {element} = plate, text = describe(wanted);
    if (interactive) element.setAttribute('aria-label', text);
    else if (!mini) element.querySelector('.sbar-said').textContent = text;
    if (mini) return;
    const name = element.querySelector('.sbar-name span'), number = element.querySelector('.sbar-num b');
    if (name.textContent !== wanted.label) {
      const swapped = name.textContent !== '';
      name.textContent = wanted.label;
      if (swapped && !calm()) name.animate([{transform: 'perspective(240px) rotateX(-95deg)'}, {transform: 'perspective(240px) rotateX(18deg)', offset: .65}, {transform: 'none'}], {duration: 300, easing: 'cubic-bezier(.2,.7,.3,1)'});
    }
    plate.count?.cancel();
    const from = Number(number.textContent) || wanted.minutes;
    if (from === wanted.minutes || calm()) { number.textContent = wanted.minutes; return; }
    // The label a screen reader hears is already final; only the drawn figure counts up or down.
    let cancelled = false;
    const steps = Math.abs(wanted.minutes - from);
    for (let index = 1; index <= steps; index += 1) machine.after(index * Math.min(90, 270 / steps), () => { if (!cancelled) number.textContent = from + Math.sign(wanted.minutes - from) * index; });
    plate.count = {cancel() { cancelled = true; }};
    number.textContent = from;
    bump(element.querySelector('.sbar-pop'));
  }

  function update(session) {
    arrived();
    const before = measure();
    if (idle()) settle(before);
    const plan = layout(session);
    root.style.setProperty('--span', span(session, size, plan.total));
    root.dataset.mode = session.mode;
    if (!mini) track.setAttribute('aria-label', `${session.minutes} minutes, movement by movement`);
    const unit = width / Number(root.style.getPropertyValue('--span'));
    const wanted = new Map(plan.shown.map(plate => [plate.id, plate]));
    const lastKept = Math.max(-1, ...machine.bodies.filter(plate => !plate.gone && wanted.has(plate.id)).map(plate => plate.x.rest));
    const arriving = [];
    for (const plate of plan.plates) if (!bodyOf(plate.id)) {
      track.insertAdjacentHTML('beforeend', plateHtml({...plate, minutes: 0}, {size, interactive}));
      adopt(track.lastElementChild);
    }
    let out = 0;
    for (const plate of machine.bodies) {
      const next = wanted.get(plate.id);
      if (!next) {
        if (plate.gone) continue;
        plate.gone = true; plate.parked = false; plate.count?.cancel();
        plate.element.setAttribute('aria-hidden', 'true');
        plate.element.style.zIndex = 3;
        if (selected === plate.id) select(null);
        if (calm()) { plate.left(plate); continue; }
        if (plate.x.rest > lastKept) machine.send(plate, 'leave', {to: width + 60 + (out += 1) * 12});
        else machine.send(plate, 'tip', {to: plate.x.value + 70 + width * .1, y: plate.y, lift: height * .85, tilt: 34});
        continue;
      }
      const {element} = plate, wasGone = plate.gone;
      plate.minutes = next.minutes;
      element.dataset.minutes = next.minutes;
      for (const [name, value] of Object.entries({'--m': next.minutes, '--x': next.at, '--l': next.left, '--r': next.right, '--n': next.beside})) element.style.setProperty(name, value);
      if (wasGone) {
        element.removeAttribute('aria-hidden');
        if (!mini) element.querySelector('.sbar-num b').textContent = next.minutes;
      }
      element.toggleAttribute('data-end', Boolean(next.end));
      if (next.end) element.dataset.end = next.end;
      if (!mini) for (const rim of element.querySelectorAll('.disc-rim')) rim.innerHTML = grooves(next.minutes);
      say(plate, next);
      if (wasGone) {
        const returning = !element.hidden;
        plate.gone = false; element.hidden = false; element.style.zIndex = '';
        arriving.push({plate, next, returning});
      }
    }
    // The scale can change with the session. Plates on their way out keep the size they had.
    for (const plate of machine.bodies) if (plate.gone && !plate.element.hidden) {
      plate.m.snap(plate.m.value);
      plate.element.style.setProperty('--m', plate.m.value / unit);
      plate.element.style.setProperty('--x', plate.x.rest / unit);
    }
    settle(unit, {snap: false});
    const stays = Math.max(-1, ...machine.bodies.filter(plate => !plate.gone && !arriving.some(item => item.plate === plate)).map(plate => plate.x.rest));
    arriving.sort((a, b) => a.next.at - b.next.at).forEach(({plate, returning}, index) => {
      if (returning) { machine.send(plate, 'back', {x: plate.x.value, y: plate.y, tilt: plate.tilt, force: .5}); return; }
      plate.m.snap(plate.m.rest); plate.lean.snap(plate.lean.rest);
      const label = plate.element.querySelector('.sbar-pop');
      if (!calm() && label) { label.style.opacity = 0; plate.landed = popNumber; }
      const wait = index * 90 + (stays < 0 ? 120 : 60);
      if (plate.x.rest > stays) machine.send(plate, 'slide', {wait, x: width + 50});
      else machine.send(plate, 'drop', {wait, x: plate.x.rest + 46, y: -height * .62, tilt: 12});
    });
    if (calm()) { machine.still(); paint(shown); return; }
    machine.dip.speed += 30;
    machine.start();
    if (tracking) paint(shown);
  }

  // Progress: a pale plate stays in place and the coloured one fills up inside it.
  let tracking = false, shown = 0, goal = 0;
  function paint(minutes) {
    if (!tracking) return;
    for (const plate of machine.bodies) {
      if (plate.gone) continue;
      const start = Number(plate.element.style.getPropertyValue('--x')), share = clamp((minutes - start) / plate.minutes);
      if (share === plate.share) continue;
      const finished = share === 1 && plate.share !== undefined && plate.share < 1;
      plate.share = share;
      const [, pane, face] = plate.lit.children;
      plate.lit.style.opacity = share > 0 ? 1 : 0;
      // The window slides over the coloured rim while the rim stays put, so the grooves never move.
      pane.style.transform = face.style.transform = `translateX(${((share - 1) * 100).toFixed(2)}%)`;
      pane.firstElementChild.style.transform = `translateX(${((1 - share) * 100).toFixed(2)}%)`;
      plate.lit.toggleAttribute('data-full', share === 1);
      if (finished && !calm() && !plate.trip && !plate.parked) { if (idle()) settle(measure()); machine.hop(plate, mini ? .3 : .42); machine.start(); }
    }
  }
  function follow(time) {
    shown += (goal - shown) * (1 - Math.exp(-time * 16));
    if (Math.abs(goal - shown) < .01) shown = goal;
    paint(shown);
    return shown !== goal;
  }
  function progress(minutes) {
    goal = Math.max(0, Number(minutes) || 0);
    if (!tracking) {
      tracking = true;
      root.classList.add('is-tracking');
      for (const plate of machine.bodies) {
        plate.disc.insertAdjacentHTML('afterend', `<span class="disc disc-lit" aria-hidden="true"><i class="disc-back"></i><i class="disc-window"><i class="disc-rim">${mini ? '' : grooves(plate.minutes)}</i></i><i class="disc-face"></i></span>`);
        plate.lit = plate.disc.nextElementSibling;
        plate.disc.classList.add('disc-pale');
      }
      shown = goal; paint(shown);
      return;
    }
    if (calm()) { shown = goal; paint(shown); return; }
    if (shown !== goal) wake(follow);
  }

  function select(id) {
    selected = id;
    root.toggleAttribute('data-has-selected', Boolean(id));
    for (const {element, id: own} of machine.bodies) {
      element.toggleAttribute('data-selected', own === id);
      if (interactive) element.setAttribute('aria-pressed', String(own === id));
    }
  }

  function knock(id) {
    const plate = bodyOf(id);
    if (!plate || plate.gone || calm()) return;
    arrived();
    if (idle()) settle(measure());
    machine.hop(plate);
    bump(plate.element.querySelector('.sbar-pop'));
    machine.start();
  }

  track.addEventListener('click', event => {
    const element = interactive && event.target.closest('.sbar-plate');
    if (!element) return;
    select(element.dataset.id);
    knock(element.dataset.id);
    for (const listener of listeners) listener(element.dataset.id);
  });

  const api = {
    update, load, progress, select, knock,
    onSelect(listener) { listeners.add(listener); return () => listeners.delete(listener); }
  };
  mounted.set(root, api);
  return api;
}

/** A burst of chalk where two plates meet: soft puffs and a few flecks, all behind the plates so labels stay clear. */
function chalk(host, x, y, {count = 10, reach = 60, down = false} = {}) {
  if (calm() || !host.animate) return;
  const side = down ? -1 : 1;
  const burst = (name, total, size, far, ms) => {
    const cloud = document.createElement('span');
    cloud.className = `chalk ${name}`; cloud.setAttribute('aria-hidden', 'true');
    cloud.style.cssText = `left:${x}px;top:${y}px`;
    for (let index = 0; index < total; index += 1) {
      const grain = document.createElement('i'), angle = Math.PI * (index + .5) / total + (Math.random() - .5) * .5;
      const wide = size * (.6 + Math.random() * .8), away = far * (.55 + Math.random() * .6);
      const across = Math.max(wide / 2 + 6 - x, Math.cos(angle) * away), up = -Math.sin(angle) * away * .72 * side;
      grain.style.cssText = `width:${wide}px;height:${wide}px;margin:${-wide / 2}px`;
      cloud.append(grain);
      grain.animate([
        {transform: 'scale(.4)', easing: 'cubic-bezier(.1,.8,.3,1)'},
        {transform: `translate(${across * .88}px,${up * .88}px) scale(1)`, offset: .42, easing: 'ease-in'},
        {transform: `translate(${across}px,${up - 6}px) scale(${name ? 1.3 : .5})`}
      ], {duration: ms * (.85 + Math.random() * .25), fill: 'forwards'});
    }
    host.append(cloud);
    cloud.animate([{opacity: 1}, {opacity: 1, offset: .42, easing: 'ease-in'}, {opacity: 0}], {duration: ms, fill: 'forwards'});
    setTimeout(() => cloud.remove(), ms + 20);
  };
  burst('chalk-puff', count, 42, reach, 520);
  burst('', count, 7, reach * 1.45, 480);
}

const setSize = ({reps, kg}) => ({m: mix(.62, 1, clamp((reps - 5) / 10)), h: mix(.6, 1, clamp(((kg || 4) - 4) / 26))});

/** Lets a visitor throw sets onto the bar. */
export function mountSetBar(root) {
  if (mounted.has(root)) return mounted.get(root);
  const track = root.querySelector('.setbar-plates'), ghosts = [...root.querySelectorAll('.setbar-ghost')], clip = root.querySelector('.setbar-clip'), frameElement = root.querySelector('.sbar-rig');
  const target = Number(root.dataset.target), machine = rig(root);
  let sets = [], clipped = null;

  function measure() {
    root.clientWidthNow = root.clientWidth;
    const total = sets.filter(set => !set.gone).reduce((sum, set) => sum + set.m0, 0);
    root.style.setProperty('--span', Math.max(target, total) + .3);
    return track.clientWidth / Number(root.style.getPropertyValue('--span'));
  }
  function arrange(unit) {
    let at = 0;
    for (const set of sets) {
      set.element.style.setProperty('--x', at.toFixed(3));
      set.x.rest = at * unit; set.m.rest = set.m0 * unit;
      if (!root.classList.contains('is-moving')) { set.x.snap(set.x.rest); set.m.snap(set.m.rest); }
      at += set.m0;
    }
  }
  // Outlines wait where they are until a plate lands in one, then the empty ones close up behind it.
  function closeUp(unit) {
    let at = sets.reduce((sum, set) => sum + set.m0, 0);
    ghosts.forEach((ghost, index) => {
      ghost.toggleAttribute('data-filled', index < sets.length);
      if (index < sets.length) return;
      const from = Number(ghost.style.getPropertyValue('--x')) - at;
      ghost.style.setProperty('--x', at.toFixed(3));
      if (from && !calm()) ghost.animate([{transform: `translateX(${from * unit}px)`}, {transform: 'translateX(-4px)', offset: .7}, {transform: 'none'}], {duration: 260, easing: 'ease-out'});
      at += 1;
    });
  }

  function add({reps, kg}) {
    const {m, h} = setSize({reps, kg}), number = sets.length + 1;
    const item = document.createElement('li');
    item.className = 'sbar-plate setbar-plate';
    item.innerHTML = `<span class="sbar-num"><span class="sbar-pop"><span class="sbar-said">Set ${number}: </span><b>${esc(reps)}</b> <small>× ${esc(kg)}<span> kg</span></small></span></span>${disc(clamp(reps, 1, 15))}`;
    item.style.cssText = `--m:${m.toFixed(3)};--h:${h.toFixed(3)}`;
    const set = body(item);
    set.m0 = m; set.left = () => { item.remove(); machine.bodies.splice(machine.bodies.indexOf(set), 1); };
    sets.push(set);
    track.append(item);
    machine.bodies.push(set);
    const unit = measure();
    arrange(unit);
    set.m.snap(set.m.rest); set.x.snap(set.x.rest);
    const last = number === target;
    if (last) clip.hidden = false;
    clip.style.setProperty('--x', sets.reduce((sum, each) => sum + each.m0, 0).toFixed(3));
    if (calm()) { closeUp(unit); return; }
    item.querySelector('.sbar-pop').style.opacity = 0;
    const plateHigh = h * track.clientHeight;
    set.landed = () => {
      const label = item.querySelector('.sbar-pop');
      label.style.removeProperty('opacity'); pop(label, {size: 1.3});
      if (set.gone) return;
      const left = track.offsetLeft + set.x.rest, middle = track.offsetTop + track.clientHeight / 2;
      chalk(frameElement, left, middle - plateHigh / 2 + 4, {count: last ? 14 : 10, reach: last ? 88 : 64});
      chalk(frameElement, left, middle + plateHigh / 2 - 4, {count: 5, reach: 34, down: true});
      closeUp(unit);
      if (last) celebrate();
    };
    machine.send(set, 'slide', {x: track.clientWidth + 60, force: 1.25});
    if (last) clip.style.opacity = 0;
    machine.start();
  }

  function celebrate() {
    sets.forEach((set, index) => machine.after(50 + index * 65, () => { machine.hop(set, .95); bump(set.element.querySelector('.sbar-pop')); }));
    machine.after(130, () => {
      clip.style.opacity = '';
      clipped = clip.animate([{transform: 'translateX(140px)', opacity: 0}, {transform: 'translateX(60px)', opacity: 1, offset: .3}, {transform: 'translateX(-4px)', offset: .72}, {transform: 'none'}], {duration: 290, easing: 'cubic-bezier(.4,.1,.6,1)'});
      clipped.finished.then(() => { machine.dip.speed += 90; machine.start(); chalk(frameElement, clip.offsetLeft + 8, track.offsetTop + track.clientHeight * .36, {count: 6, reach: 40}); }, () => {});
    });
  }

  function clear() {
    machine.forget(); clipped?.cancel();
    const leaving = sets;
    sets = [];
    const unit = measure();
    clip.hidden = true; clip.style.opacity = '';
    leaving.forEach((set, index) => {
      set.gone = true; set.landed = null; set.element.setAttribute('aria-hidden', 'true');
      if (calm()) set.left();
      else machine.send(set, 'leave', {to: track.clientWidth + 40 + index * 30});
    });
    closeUp(unit);
    if (leaving.length && !calm()) machine.start();
  }

  const api = {add, clear};
  mounted.set(root, api);
  return api;
}

/** Drops the plates onto their pegs, and adds one when a session is finished. */
export function mountPegs(root) {
  if (mounted.has(root)) return mounted.get(root);
  const columns = [...root.querySelectorAll('.peg')];
  const parts = column => ({number: column.querySelector('.peg-num'), figure: column.querySelector('.peg-num b'), plates: [...column.querySelectorAll('.flat:not([data-leaving])')]});
  const live = columns.find(column => column.hasAttribute('data-live')) ?? columns.at(-1), at = columns.indexOf(live);
  const first = Number(live.dataset.count), room = Number(root.style.getPropertyValue('--room'));
  const height = () => Number(live.style.getPropertyValue('--n'));

  // Sets the live week's count and returns how many plates its number has to climb (or, below zero, come down).
  function count(total) {
    const before = height(), after = Math.max(total, live.hasAttribute('data-live') ? first + 1 : first);
    live.dataset.count = total;
    live.style.setProperty('--n', after);
    root.style.setProperty('--room', Math.max(room, total));
    parts(live).figure.textContent = total;
    return after - before;
  }

  const FALL = [{transform: 'translateY(-150px) rotate(-7deg)', opacity: 0}, {opacity: 1, offset: .1}, {transform: 'none', offset: .52, easing: 'cubic-bezier(.2,.7,.4,1)'}, {transform: 'translateY(-12px) rotate(1.6deg)', offset: .72, easing: 'cubic-bezier(.6,0,.8,.4)'}, {transform: 'none', offset: .9}, {transform: 'none'}];
  const drop = (plate, delay) => plate.animate(FALL, {duration: 500, delay, easing: 'cubic-bezier(.4,.15,.85,.65)', fill: 'backwards'});

  // The stacks jump off their pegs, top plate first, and drop back one by one while the numbers count them in.
  function load() {
    if (calm()) return;
    columns.forEach((column, across) => {
      const {figure, plates} = parts(column), final = Number(column.dataset.count);
      if (!plates.length) return;
      const leave = 150, rise = plates[0].offsetHeight * plates.length + 30;
      figure.textContent = 0;
      plates.forEach((plate, index) => {
        const up = across * 40 + (plates.length - 1 - index) * 25, down = across * 80 + leave + 120 + index * 125, total = down + 400;
        const high = `translateY(${-rise - index * 7}px) rotate(${index % 2 ? 6 : -6}deg)`;
        plate.animate([
          {transform: 'none', offset: 0},
          {transform: 'none', offset: up / total, easing: 'cubic-bezier(.1,.7,.4,1)'},
          {transform: high, offset: Math.min(up + leave, down) / total},
          {transform: high, offset: down / total, easing: 'cubic-bezier(.5,.05,.9,.6)'},
          {transform: 'none', offset: (down + 180) / total, easing: 'cubic-bezier(.2,.7,.4,1)'},
          {transform: 'translateY(-11px) rotate(1.5deg)', offset: (down + 270) / total, easing: 'cubic-bezier(.6,0,.8,.4)'},
          {transform: 'none', offset: (down + 350) / total},
          {transform: 'none', offset: 1}
        ], {duration: total});
        setTimeout(() => {
          if (Number(column.dataset.count) === final) figure.textContent = index + 1;
          bump(figure);
        }, down + 180);
      });
    });
  }

  function add() {
    const total = Number(live.dataset.count) + 1, {number, figure} = parts(live), stack = live.querySelector('.peg-stack');
    stack.insertAdjacentHTML('beforeend', pegPlate(at, total - 1));
    live.querySelector('.peg-ghost')?.remove();
    const climbs = count(total);
    if (calm()) return;
    const plate = stack.lastElementChild;
    drop(plate, 0);
    if (climbs) number.animate([{transform: `translateY(${plate.offsetHeight}px)`}, {transform: `translateY(${plate.offsetHeight}px)`, offset: .5}, {transform: 'translateY(-8px)', offset: .72}, {transform: 'none'}], {duration: 500});
    figure.animate([{transform: 'none'}, {transform: 'none', offset: .5}, {transform: 'translateY(-10%) scale(1.25)', offset: .72}, {transform: 'none'}], {duration: 560});
  }

  // Undoes one add(): the top plate lifts off from wherever it is, and an emptied week shows its outline again.
  function remove() {
    const total = Number(live.dataset.count) - 1;
    if (total < first) return;
    const {number, figure, plates} = parts(live), plate = plates.at(-1), still = calm();
    const {transform, opacity} = getComputedStyle(plate), high = plate.offsetHeight;
    plate.setAttribute('data-leaving', '');
    const falls = count(total);
    if (total === first && live.hasAttribute('data-live')) {
      live.querySelector('.peg-post').insertAdjacentHTML('afterend', pegGhost(first));
      if (!still) live.querySelector('.peg-ghost').animate([{opacity: 0}, {opacity: 1}], {duration: 180, delay: 120, fill: 'backwards'});
    }
    if (still) { plate.remove(); return; }
    plate.getAnimations().forEach(animation => animation.cancel());
    plate.animate([
      {transform, opacity, easing: 'cubic-bezier(.15,.7,.4,1)'},
      {transform: `translateY(${-high * 2.4}px) rotate(9deg)`, opacity: 1, offset: .6, easing: 'ease-in'},
      {transform: `translate(26px,${-high * 2.7}px) rotate(20deg)`, opacity: 0}
    ], {duration: 340, fill: 'forwards'}).finished.then(() => plate.remove(), () => plate.remove());
    if (falls) number.animate([{transform: `translateY(${falls * high}px)`}, {transform: 'translateY(4px)', offset: .7}, {transform: 'none'}], {duration: 320, easing: 'ease-out'});
    bump(figure);
  }

  const api = {load, add, remove};
  mounted.set(root, api);
  return api;
}
