// The weather instruments and the three open windows. Every moving shape is drawn by a function
// here, and the page is built with the same functions, so the still picture and the moving one
// always meet. Things have weight: they swing, turn and settle, and nothing runs once they rest.
import {gust, sail, watch, alongside, calm, lerp, clamp} from './second-wind-breeze.mjs';
import {screens, show} from './second-wind-app.mjs';

const round = value => Math.round(value * 10) / 10;
const line = points => points.map(([x, y]) => `${round(x)} ${round(y)}`).join('L');
const shape = points => `M${line(points)}Z`;

/** The sun over the dial, 0 for early and 1 for late, with the shadow it throws. */
export function sundial(part) {
  const turn = (164 - part * 138) * Math.PI / 180, across = Math.cos(turn), up = Math.sin(turn);
  const low = 1 - up;
  return {
    sun: [round(250 + 214 * across), round(262 - 196 * up)],
    shadow: shape([[226, 268], [282, 252], [250 - across * (118 + low * 26), 262 + 6 + 27 * up]]),
    ground: `translate(${round(-across * 34)} 0)`,
    left: round(clamp(across * .9 + .1)), right: round(clamp(.1 - across * .9))
  };
}

/** One wooden shutter, half of an arch. Opening it swings the free edge out towards the visitor and round to the wall. */
export function shutter({side, wide, tall, open}) {
  const turn = open * 162 * Math.PI / 180, half = wide / 2, eye = 1150;
  const put = (from, down) => {
    const reach = half - from, near = reach * Math.sin(turn), scale = eye / (eye - near);
    const x = reach * Math.cos(turn) - half, y = down - tall / 2;
    return [half + (side === 'left' ? x : -x) * scale, tall / 2 + y * scale];
  };
  // "from" is the distance from the middle of the window, so the hinge is at half its width.
  const arch = (inner, inset, foot) => {
    const reach = half - inset, first = Math.asin(inner / reach), steps = 10;
    const top = Array.from({length: steps}, (_, index) => { const lean = lerp(first, Math.PI / 2, index / (steps - 1)); return [reach * Math.sin(lean), half - reach * Math.cos(lean)]; });
    return shape([[inner, foot], ...top, [reach, foot]].map(([from, down]) => put(from, down)));
  };
  const slats = [];
  for (let down = half + 26; down < tall - 34; down += 23) slats.push(shape([[14, down], [half - 14, down], [half - 14, down + 13], [14, down + 13]].map(([from, y]) => put(from, y))));
  return {
    board: arch(1, 0, tall - 2), panel: arch(14, 14, half + 10), slats: slats.join(''),
    shade: round(Math.abs(Math.cos(turn)) < .5 ? .26 : .26 * (1 - Math.abs(Math.cos(turn))) + .04)
  };
}

const LINEN = ['#fffdf8', '#efe0c8', '#fffaf0', '#f3e6d1', '#fffdf8', '#ead9bd', '#fffaf0'];
/** The linen in the garden door: drawn across at 0, blown aside and gathered at 1. */
export function linen(open, wind = 0, time = 0) {
  const steps = 8, folds = LINEN.length;
  const point = (fold, down) => {
    const part = fold / folds, spread = clamp(open, 0, 1.15);
    const top = lerp(14 + part * 214, 150 + part * 80, spread), foot = lerp(10 + part * 222, 174 + part * 72, spread);
    const wave = Math.sin(down * 5.4 - time * 5.6 + part * 2.8), away = Math.sin(spread * Math.PI) * 60 * down * down;
    return [
      top + (foot - top) * down ** 1.5 + away + 4 * Math.sin(down * 6 + fold * 1.6) * down + wind * (30 * down ** 1.6 * (.8 + part * .4) + 13 * down * wave),
      134 + 330 * down - spread * 22 * down ** 3 * (1 - part * .4) - wind * 54 * down ** 2.3 * (.5 + part * .8) + wind * 8 * down * Math.sin(time * 4.4 + part * 5)
    ];
  };
  const edges = Array.from({length: folds + 1}, (_, fold) => Array.from({length: steps}, (_, step) => point(fold, step / (steps - 1))));
  const band = (down, thick) => shape([...edges.map((_, fold) => point(fold, down)), ...edges.map((_, fold) => point(fold, down + thick)).reverse()]);
  return [
    {fill: '#3a1731', opacity: .12, d: shape([...edges[0], ...[...edges[folds]].reverse()].map(([x, y]) => [x + 9 + wind * 8, y + 7]))},
    ...LINEN.map((fill, fold) => ({fill, opacity: 1, d: shape([...edges[fold], ...[...edges[fold + 1]].reverse()])})),
    {fill: '#7a4069', opacity: .88, d: band(.84, .045)}, {fill: '#e0a33b', opacity: .95, d: band(.915, .018)}
  ];
}

/** The blind in the small window, down at 0 and rolled up at 1. Its hem and pull lean with the air. */
export function blind(open, wind = 0, time = 0) {
  const foot = lerp(214, 30, clamp(open, 0, 1.1)), sway = wind * foot * .04 * (1 + .4 * Math.sin(time * 5));
  return {cloth: `M0-6H200L${round(200 + sway)} ${round(foot)}H${round(sway)}Z`, trim: `M${round(200 + sway)} ${round(foot - 4)}H${round(sway)}`, pull: `translate(${round(100 + sway)} ${round(foot)}) rotate(${round(-wind * 14 * (1 + .3 * Math.sin(time * 6)))})`};
}

/** Steam from the tea: it stands up straight when the air is still and leans when it is not. */
export const steam = (wind = 0, time = 0) => [0, 1].map(index => {
  const x = 40 + index * 12, lean = wind * 30, curl = 5 + wind * 3, phase = Math.sin(time * 3 + index) * wind * 4;
  return `M${x} 196c${-curl}-9 ${round(curl + lean * .2 + phase)}-15 ${round(lean * .35)}-25s${round(curl + lean * .4)}-14 ${round(lean * .6 + phase)}-26`;
}).join('');

/** Where everything rests: the chosen window stands wide open, the others are nearly shut with a glimpse inside. */
export const rest = {part: .62, shutters: .88, linen: 1, blind: .95};
export const ajar = {shutters: .2, linen: .16, blind: .24};
const NAMES = {long: 'shutters', path: 'linen', chair: 'blind'};

/** The example each window brings up on the phone. Fictional, and never a recommendation. */
export const examples = {
  long: {html: () => screens.today({minutes: 20, equipment: 'dumbbells', mode: 'strength'}), name: 'A shorter session', says: 'Fictional example: 20 minutes instead of 35, with the three main lifts kept.'},
  path: {html: () => screens.plan({minutes: 35, equipment: 'bodyweight', mode: 'strength'}, {}), name: 'A new routine', says: 'Fictional example: familiar movements with a chair, a towel and stairs.'},
  chair: {html: () => screens.note({title: 'Your clinician’s guidance comes first.', lines: ['Kept at the top of the plan, where you can see it.', 'Form does not replace care or judge readiness.']}), name: 'Your clinician’s note first', says: 'Fictional example: the note stays at the top of the plan. No exercise is suggested.'}
};

/** Choosing a window: it swings open, the others swing nearly shut, and the phone changes in place. */
function chooser(wall, open) {
  const homes = [...wall.querySelectorAll('[data-opening]')], device = wall.querySelector('[data-starting-app] .sw-phone'), says = wall.querySelector('[data-starting-says]');
  const trails = [...wall.querySelectorAll('[data-carry]')];
  let chosen = homes.find(home => home.classList.contains('is-chosen')).dataset.opening;
  wall.querySelector('.sw-wall').classList.add('is-live');
  const pick = kind => {
    if (kind === chosen) return;
    chosen = kind;
    for (const home of homes) {
      const now = home.dataset.opening === kind;
      home.classList.toggle('is-chosen', now);
      home.querySelector('[data-start]').setAttribute('aria-pressed', String(now));
    }
    for (const trail of trails) trail.classList.toggle('is-chosen', trail.dataset.carry === kind);
    show(device, examples[kind].html());
    says.firstElementChild.textContent = examples[kind].name;
    says.lastElementChild.textContent = examples[kind].says;
    for (const home of homes) open(home, home.dataset.opening === kind);
  };
  for (const home of homes) home.addEventListener('click', event => { if (!event.target.closest('a')) pick(home.dataset.opening); });
  return () => chosen;
}

export function start() {
  const shapes = document.querySelector('.sw-shapes'), wall = document.querySelector('.sw-returns');
  if (!shapes || !wall) return;
  if (calm()) return still(shapes, wall);
  const bodies = [], breath = [], screen = document.documentElement.clientWidth || 1;
  const near = new Map([[shapes, false], [wall, false]]);
  let frame = 0, before = 0, wind = 0, blown = -9999;

  // The breeze travels, so what hangs further along the line feels it a moment later.
  const felt = (now, late) => {
    for (let index = breath.length - 1; index >= 0; index -= 1) if (breath[index][0] <= now - late) return breath[index][1];
    return 0;
  };
  const step = now => {
    const gap = Math.min(.032, Math.max(.001, (now - before) / 1000)), time = now / 1000;
    before = now;
    breath.push([now, wind]);
    while (breath[0][0] < now - 2400) breath.shift();
    let moving = wind > 0 || now - blown < 2400;
    for (const item of bodies) {
      const air = near.get(item.place) ? felt(now, item.late) : 0;
      item.sense?.(air, now);
      item.speed += (item.stiff * (item.goal - item.value) - item.loose * item.speed + item.push * air * (1 + .3 * Math.sin(time * 4.3 + item.late))) * gap;
      item.value += item.speed * gap;
      const resting = !air && Math.abs(item.speed) < item.fine * 4 && Math.abs(item.goal - item.value) < item.fine;
      if (resting && item.still) continue;
      if (resting) { item.value = item.goal; item.speed = 0; }
      item.still = resting;
      moving ||= !resting;
      item.draw(item.value, air, time);
    }
    frame = moving ? requestAnimationFrame(step) : 0;
  };
  const wake = () => { if (!frame) { before = performance.now() - 16; frame = requestAnimationFrame(step); } };
  /** A weight on a spring: the wind pushes it, its goal pulls it back, and "loose" is how soon it gives up moving. */
  const hang = (node, options) => {
    const place = wall.contains(node) ? wall : shapes, box = node.getBoundingClientRect();
    const late = clamp((box.left + box.width / 2) / screen) * (screen > 900 ? 1500 : 260) + 120;
    const item = {node, place, late, goal: 0, value: 0, speed: 0, push: 0, fine: .12, still: true, ...options};
    bodies.push(item);
    return item;
  };
  const kick = (item, speed) => { item.speed += speed; item.still = false; wake(); };
  const aim = (item, goal) => { item.goal = goal; item.still = false; wake(); };
  for (const place of near.keys()) {
    watch(place, value => { near.set(place, value); }, {margin: '80px 0px', once: false});
    sail(place, force => { wind = force; if (force > 0) { blown = performance.now(); wake(); } });
  }

  // Hanging things swing from their hooks; planted things lean from their feet.
  const swing = (node, stiff, loose, push) => hang(node, {stiff, loose, push, draw: value => node.setAttribute('transform', `rotate(${round(value)})`)});
  const loose = {machine: [44, 2.6, -230], dumbbell: [31, 2.3, -110], calm: [78, 3.6, -230], strength: [66, 3.6, -190], jacket: [24, 2.6, -40]};
  const hung = new Map([...document.querySelectorAll('.sw-shapes [data-swing],.sw-returns [data-swing]')].map(node => [node.dataset.swing, swing(node, ...loose[node.dataset.swing])]));
  for (const node of document.querySelectorAll('.sw-shapes [data-lean],.sw-returns [data-lean]')) swing(node, 58, 4, 380);

  // The sun travels its arc as the page is read. A tap sends it on for a moment.
  const dial = shapes.querySelector('[data-gauge=time]'), piece = name => dial.querySelector(`[data-${name}]`);
  const sky = {sun: piece('sun'), shadow: piece('shadow'), ground: piece('ground'), left: piece('left'), right: piece('right')};
  let hour = rest.part;
  const shine = part => {
    const now = sundial(clamp(part));
    sky.sun.setAttribute('transform', `translate(${now.sun.join(' ')})`);
    sky.shadow.setAttribute('d', now.shadow);
    sky.ground.setAttribute('transform', now.ground);
    sky.left.setAttribute('opacity', now.left); sky.right.setAttribute('opacity', now.right);
  };
  const hop = hang(dial, {stiff: 20, loose: 2.6, fine: .002, draw: value => shine(hour + value)});
  alongside(dial, progress => { hour = clamp((progress - .14) / .7); shine(hour + hop.value); });

  // The vane points to the kind of day. The breeze only stirs it: a tap, on it or on a sign, sets it.
  const turning = shapes.querySelector('[data-turn]'), vane = hang(turning, {stiff: 9, loose: 5, fine: .012, draw: value => face(shapes, Math.cos(value))});
  const point = sign => {
    const now = Math.cos(vane.goal) > 0 ? 'strength' : 'calm';
    if (sign !== now) aim(vane, vane.goal + Math.PI);
  };

  // Each breeze line is drawn as it is reached, and brings the gust with it.
  const lines = [...shapes.querySelectorAll('[data-air]')];
  for (const stroke of lines) {
    stroke.classList.add('is-waiting');
    watch(stroke, () => { stroke.classList.replace('is-waiting', 'is-blowing'); gust(.85); }, {margin: '0px 0px -36% 0px'});
  }
  if (turning.getBoundingClientRect().top > document.documentElement.clientHeight) {
    // It is set to "strength" as the visitor arrives: one turn, then still.
    vane.goal = vane.value = Math.PI; vane.draw(Math.PI);
    watch(turning, () => point('strength'), {margin: '0px 0px -34% 0px'});
  }

  for (const [name, item] of hung) item.node.addEventListener('pointerenter', event => { if (event.pointerType === 'mouse') kick(item, -Math.sign(event.movementX || 1) * (name === 'dumbbell' ? 26 : 44)); });
  for (const art of shapes.querySelectorAll('[data-gauge]')) art.addEventListener('click', event => {
    if (art.dataset.gauge === 'time') kick(hop, .9);
    if (art.dataset.gauge === 'gear') { kick(hung.get('machine'), -60); kick(hung.get('dumbbell'), -36); }
    if (art.dataset.gauge === 'day') point(asked(event) ?? (Math.cos(vane.goal) > 0 ? 'calm' : 'strength'));
  });

  // The windows. Each opens in its own way, and leans a little further out to meet a pointer.
  const opened = new Map(), chosen = chooser(wall, (home, wide) => {
    const parts = opened.get(home), name = NAMES[home.dataset.opening];
    for (const part of parts) aim(part, wide ? rest[name] : ajar[name]);
    if (wide) gust(.5);
  });
  for (const home of wall.querySelectorAll('[data-opening]')) {
    const kind = home.dataset.opening, name = NAMES[kind], button = home.querySelector('[data-start]'), pane = home.querySelector('.sw-pane');
    const target = () => chosen() === kind ? rest[name] : ajar[name];
    const parts = ways[kind](home).map((draw, index) => hang(pane, {...temper[kind], stiff: temper[kind].stiff - index * 2, fine: .003, draw}));
    opened.set(home, parts);
    let here = pane.getBoundingClientRect().top < document.documentElement.clientHeight;
    for (const part of parts) { part.goal = part.value = here ? target() : 0; part.draw(part.value, 0, 0); }
    if (!here) watch(pane, () => {
      here = true;
      parts.forEach((part, index) => setTimeout(() => { if (part.goal === 0) aim(part, target()); }, index * 130));
      gust(.4);
    }, {margin: '0px 0px -30% 0px'});
    const lean = further => { if (here) for (const part of parts) aim(part, target() + (further && chosen() !== kind ? .14 : 0)); };
    button.addEventListener('pointerenter', event => { if (event.pointerType === 'mouse') lean(true); });
    button.addEventListener('pointerleave', () => lean(false));
    button.addEventListener('focus', () => lean(button.matches(':focus-visible')));
    button.addEventListener('blur', () => lean(false));
  }
}

// How heavily each one moves: wooden shutters rattle, linen floats, and the blind takes its time.
const temper = {long: {stiff: 15, loose: 4, push: -.25}, path: {stiff: 10, loose: 4}, chair: {stiff: 6, loose: 4.2}};
const setAll = (nodes, values) => values.forEach((value, index) => nodes[index].setAttribute('d', value));
/** Turns the vane: 1 faces "strength", -1 faces "calm", and in between it is seen from the end. */
function face(shapes, facing) {
  shapes.querySelector('[data-turn]').setAttribute('transform', `scale(${Math.round((Math.abs(facing) < .08 ? .08 : facing) * 1000) / 1000} 1)`);
  for (const sign of shapes.querySelectorAll('[data-sign]')) sign.classList.toggle('is-now', sign.dataset.sign === (facing > 0 ? 'strength' : 'calm'));
}
const asked = event => event.target.closest('[data-sign]')?.dataset.sign;
/** For each window, the functions that draw it at any point between shut (0) and open (1). */
const ways = {
  long: home => [...home.querySelectorAll('[data-shutter]')].map(leaf => {
    const side = leaf.dataset.shutter, parts = [...leaf.children];
    return value => {
      const now = shutter({side, wide: 300, tall: 430, open: Math.min(1.06, value)});
      setAll(parts, [now.board, now.panel, now.slats, now.board]);
      parts[3].setAttribute('opacity', now.shade);
    };
  }),
  path: home => {
    const nodes = [...home.querySelector('[data-linen]').children];
    return [(value, air, time) => setAll(nodes, linen(value, air, time).map(({d}) => d))];
  },
  chair: home => {
    const [cover, trim] = home.querySelector('[data-blind]').children, pull = home.querySelector('[data-pull]'), vapour = home.querySelector('[data-steam]');
    return [(value, air, time) => {
      const now = blind(value, air, time);
      setAll([cover, trim, vapour], [now.cloth, now.trim, steam(air, time)]);
      pull.setAttribute('transform', now.pull);
    }];
  }
};

/** With reduced motion the windows are simply open or shut, and choosing one, or a day, still works at once. */
function still(shapes, wall) {
  let day = 'strength';
  shapes.querySelector('[data-gauge=day]').addEventListener('click', event => { day = asked(event) ?? (day === 'strength' ? 'calm' : 'strength'); face(shapes, day === 'strength' ? 1 : -1); });
  chooser(wall, (home, wide) => {
    const kind = home.dataset.opening;
    for (const draw of ways[kind](home)) draw((wide ? rest : ajar)[NAMES[kind]], 0, 0);
  });
}
