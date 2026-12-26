// The Field Guide: what each movement works. One large pen drawing takes up each movement in turn,
// a highlighter marks the body parts it works, and the notes around it keep pointing at them.
// The server draws the same picture through picture(), so the page is complete without this script.
import {calm} from './variant-guide-pen.mjs';
import {add, at, ink, limb, mix, parts, passing, pick, PLATES, quad, SIZE, smooth, solve, stamp, unit, WHO} from './variant-guide-figures.mjs';

/** The body parts, in the words used on the page, and the movements that work them. */
export const PARTS = {
  shoulders: ['shoulders', 'push', 'carry'], back: ['upper back', 'pull'], chest: ['chest', 'push'], arms: ['arms', 'pull', 'push'],
  middle: ['middle', 'carry'], grip: ['grip', 'carry'], thighs: ['thighs and\u00a0hips', 'squat']
};
// At ease, with the weight at the side. Their one movement is a slow breath and a look ahead.
const standing = {h: [58, 59.4], l: 1, c: 0, t: 1, a: [52.5, 66.4], b: [71, 63.6], f: [53, 110, 0], g: [63, 110, 0]};
const ease = {time: 2.6, open: [, 'arm'], pose: u => { const k = Math.sin(u * Math.PI) ** 2; return {...standing, h: [58 + k, 59.4], l: 1 + k, t: 1 - 3 * k, a: [52.5 + k, 66.2], b: [71 + 1.4 * k, 63.4]}; }};
export const MOVES = {
  all: {kind: ease, world: true},
  squat: {kind: pick('squat', 'dumbbells'), turn: 90, grip: [1.6, 5]},
  pull: {kind: pick('pull', 'dumbbells')},
  push: {kind: pick('push', 'dumbbells')},
  carry: {kind: pick('carry', 'dumbbells'), walks: true}
};
/** One moment of a movement, with the hands as places on the page so any two poses can be blended. */
export function moment(move, u) {
  const {kind, world, turn = 0, grip = [0, 0]} = MOVES[move], pose = kind.pose(u), {arms} = world ? {arms: [{end: pose.a}, {end: pose.b}]} : solve(kind, pose), {h, l, c, t, f, g} = pose;
  return {h, l, c, t, f, g, a: arms[0].end, b: arms[1].end, turn, grip};
}
const between = (from, to, k) => Object.fromEntries(Object.keys(to).map(key => [key, mix(from[key], to[key], k)]));

/** The large drawing: the same person as in the small figures, with finer lines, and where each note should point. */
export function person(p, open = [], step = null) {
  const sk = solve({fixed: true}, p), {side, shoulder, legs, arms, face} = sk, who = WHO.silver, d = parts({open}, p, sk, who), hand = arms[0].end, [{from: hip, joint: knee}] = legs, elbow = arms[0].joint;
  const thigh = unit(hip, knee), shin = unit(knee, legs[0].end), front = ([x, y], k) => [y * k, -x * k], bell = add(hand, p.grip), arm = limb({...arms[0], end: mix(elbow, hand, .9)}, -.7);
  return {
    // Highlighter strokes, in the direction a hand would swipe them.
    marks: {
      thighs: ink([add(hip, thigh, -4), mix(hip, knee, .4), add(knee, thigh, -2)]), back: ink(quad(side(.46, -4.4), side(.8, -7), side(1, -2.4), 8)), chest: ink(quad(side(.96, 3.6), side(.8, 6.4), side(.44, 4.6), 8)),
      middle: ink([side(.14, .4), side(.42, .4)]), shoulders: ink([add(shoulder, unit(shoulder, elbow), -6), mix(shoulder, elbow, .42)]), arms: ink(arm.slice(4)), grip: ink([add(hand, [-5.4, .8]), add(hand, [5.4, -.8])])
    },
    tips: {thighs: add(mix(hip, knee, .5), front(thigh, 6)), back: side(.74, -7.4), chest: side(.68, 7.4), middle: side(.24, 6.6), shoulders: add(shoulder, [0, -4]), arms: elbow, grip: hand},
    d: {
      ground: step ?? 'M4 112.4C40 111.6 80 113 116 112', bench: 'M16 89L98 89M27 89.4L25 112M88 89.4L90 112',
      farArm: d.arm[1], farHand: d.hand[1], farSleeve: d.sleeve[1], farLeg: d.leg[1], farShoe: d.shoe[1], leg: d.leg[0], shoe: d.shoe[0], neck: d.neck, shirt: d.shirt, head: d.head, hair: d.hair, arm: d.arm[0], sleeve: d.sleeve[0], hand: d.hand[0],
      bell: stamp(PLATES, bell, p.turn),
      // Light strokes inside the outlines: folds, seams, laces and hair.
      folds: ink(quad(side(.1, -4.6), side(.17, -2.4), side(.19, .4), 5)) + ink(quad(side(.2, -4.6), side(.27, -2.6), side(.28, -.6), 5)) + ink(quad(side(.92, -4.6), side(.9, .6), side(.93, 4), 6)),
      creases: ink([add(add(hip, front(thigh, 1.6)), thigh, 8), add(add(hip, front(thigh, 3.6)), thigh, 14)]) + (thigh[0] * shin[0] + thigh[1] * shin[1] > .75 ? ink([add(add(knee, front(shin, -3.4)), shin, -1), add(add(knee, front(shin, .2)), shin, .6)]) + ink([add(add(knee, front(shin, -3.4)), shin, 2.4), add(add(knee, front(shin, -.6)), shin, 3.4)]) : ''),
      laces: [0, 1].map(i => stamp('M-4.4 2.4L10.4 2.6M3.6 -1L2.2 .6M5.2 -.2L3.8 1.2', sk.feet[i].ankle, sk.feet[i].turn)).join(''),
      sleeves: ink([mix(arm[3], arm[4], .5), add(mix(arm[3], arm[4], .5), [2.4, 1.6])]), fingers: open[0] === undefined ? stamp('M-1.1 -.2L-1 2.9M.8 -.2L.8 2.9M-2.8 .2C-1 -.9 1.4 -.9 2.8 .2', hand) : '',
      strands: stamp(who.strands, face, p.t, SIZE), features: d.face
    }
  };
}

// Every stroke of the drawing, from the back to the front: what to draw, how, and how wide.
// The highlighter lies over the ink, as it does on paper, and is itself covered by nearer limbs.
const LAYERS = [
  ['ground', 'line', 1.1], ['bench', 'line bench', 1.1],
  ['farArm', 'shade', 1.1], ['farHand', 'shade', 1.1], ['farSleeve', 'shade', 1.1], ['farLeg', 'far', 1.1], ['farShoe', 'shade', 1.1],
  ['leg', 'cloth', 1.2], ['creases', 'light', .8], ['shoe', 'paper', 1.2], ['laces', 'light', .8], ['neck', 'paper', 1.1], ['shirt', 'paper', 1.2], ['folds', 'light', .8],
  ['thighs', 'mark', 14], ['back', 'mark', 11.4], ['chest', 'mark', 10], ['middle', 'mark', 13.4],
  ['head', 'paper', 1.1], ['features', 'line', .9], ['hair', 'hair', 1.1], ['strands', 'light', .8], ['bell', 'solid', .8],
  ['arm', 'paper', 1.2], ['sleeve', 'paper', 1.2], ['sleeves', 'light', .8], ['shoulders', 'mark', 11], ['arms', 'mark', 9.4], ['hand', 'paper', 1.1], ['fingers', 'light', .8], ['grip', 'mark', 9.6]
];

// ---- Notes ---------------------------------------------------------------------------------------
// Two layouts share the figure's own units: beside it on a wide page, around it on a phone.
const FRAMES = {wide: [-66, -7, 220, 132], narrow: [-27, -27, 168, 155]};
// Where each note stands for each movement: [x, y, which side of the figure it is on, how much the arrow bows].
const NOTES = {
  wide: {
    all: {shoulders: [26, 24, 'l', .2], back: [20, 42, 'l', .12], arms: [16, 60, 'l', -.1], grip: [14, 86, 'l', -.2], chest: [96, 36, 'r', -.12], middle: [98, 54, 'r', -.08], thighs: [88, 78, 'r', .12]},
    squat: {thighs: [8, 92, 'l', -.2, [-4, 11]]},
    pull: {back: [28, 26, 'l', .22], arms: [18, 44, 'l', .12]},
    push: {shoulders: [6, 76, 'l', .2], arms: [66, 50, 'r', -.2, [3, -2]], chest: [80, 70, 'r', -.18, [4, -1]]},
    carry: {shoulders: [22, 26, 'l', .2], grip: [10, 84, 'l', -.2], middle: [96, 56, 'r', .1]}
  },
  narrow: {
    all: {shoulders: [36, 22, 'l', .2], back: [33, 39, 'l', .12], arms: [30, 56, 'l', -.1], grip: [27, 84, 'l', -.2], chest: [92, 36, 'r', -.12], middle: [94, 53, 'r', -.08], thighs: [92, 80, 'r', .12]},
    squat: {thighs: [24, 95, 'l', -.2, [-4, 11]]},
    pull: {back: [36, 20, 'l', .22], arms: [26, 38, 'l', .12]},
    push: {shoulders: [21, 81, 'l', .16], arms: [70, 46, 'r', -.2, [3, -2]], chest: [84, 66, 'r', -.18, [4, -1]]},
    carry: {shoulders: [34, 22, 'l', .2], grip: [22, 84, 'l', -.2], middle: [94, 56, 'r', .1]}
  }
};
const SIDES = {l: [-100, 2, 0], r: [0, -2, 0], u: [-50, 0, 4], d: [-50, 0, -4]};
const WAYS = Object.keys(FRAMES), NAMES = Object.keys(PARTS);
/** Where a note stands, as plain numbers, x, y, shift, arrow start, bow, and a nudge for its tip. */
const spotOf = (layout, move, part) => { const [x, y, side, bow, [ox, oy] = [0, 0]] = NOTES[layout][move][part] ?? NOTES[layout].all[part]; return [x, y, ...SIDES[side], bow, ox, oy]; };
const pointer = ([x, y, , dx, dy, bow, ox, oy], joint) => {
  const tip = add(joint, [ox, oy]), from = [x + dx, y + dy], way = unit(from, tip), end = add(tip, way, -1.4), length = Math.hypot(end[0] - from[0], end[1] - from[1]);
  const middle = add(mix(from, end, .5), [way[1], -way[0]], bow * length), u = unit(middle, end), n = [u[1], -u[0]];
  return `${ink(quad(from, middle, end, 9))}L${at(end)}${ink([add(add(end, u, -3.2), n, 1.9), end, add(add(end, u, -3.2), n, -1.9)])}`;
};
const place = ([x, y, shift], [left, top, width, height]) => [`${((x - left) / width * 100).toFixed(2)}%`, `${((y - top) / height * 100).toFixed(2)}%`, `${shift.toFixed(1)}%`];
/** The arrows of one layout, as markup. */
export const arrows = (move, layout, extra = '') => { const {tips} = person(moment(move, 0), MOVES[move].kind.open); return `<svg class="gb-arrows gb-${layout}" viewBox="${FRAMES[layout].join(' ')}" aria-hidden="true" focusable="false">${NAMES.map(part => `<path data-arrow="${part}" pathLength="1" d="${pointer(spotOf(layout, move, part), tips[part])}"/>`).join('')}${extra}</svg>`; };
/** Where a note starts out, as custom properties for both layouts. */
export const spot = (move, part) => WAYS.map(layout => place(spotOf(layout, move, part), FRAMES[layout]).map((value, i) => `--${layout}-${'xys'[i]}:${value}`).join(';')).join(';');

const inkOf = drawing => LAYERS.map(([key, look]) => look.startsWith('mark') ? drawing.marks[key] : drawing.d[key]);

/** The whole drawing as markup. */
export const picture = move => `<svg class="gb-person" viewBox="0 0 120 120" aria-hidden="true" focusable="false">${inkOf(person(moment(move, 0), MOVES[move].kind.open)).map((d, i) => { const [key, look, width] = LAYERS[i]; return `<path class="${look.split(' ').map(x => `gb-${x}`).join(' ')}"${look.startsWith('mark') ? ` data-mark="${key}" pathLength="1"` : ''}${width ? ` stroke-width="${width}"` : ''} d="${d}"/>`; }).join('')}</svg>`;

export const SAYS = {
  all: ['All four at once', 'each colour is one movement'], squat: ['Goblet squat', 'works your thighs and hips'], pull: ['One-arm row', 'works your upper back and arms'],
  push: ['Floor press', 'works your chest, shoulders and arms'], carry: ['Suitcase carry', 'works your grip, shoulders and middle']
};
export function start(root = document) {
  const body = root.querySelector('[data-body]');
  if (!body) return;
  const stage = body.querySelector('.gb-stage'), tabs = [...body.querySelectorAll('[data-move]')], now = body.querySelector('[data-now]');
  const strokes = [...body.querySelectorAll('.gb-person path')], notes = NAMES.map(part => body.querySelector(`[data-note=${part}]`));
  const lines = Object.fromEntries(WAYS.map(layout => [layout, NAMES.map(part => body.querySelector(`.gb-${layout} [data-arrow=${part}]`))]));
  const phone = matchMedia('(max-width:900px)');
  let move = 'all', pose = moment('all', 0), frame = 0, since = 0, tour = [];

  const show = (next, on, ways = [phone.matches ? 'narrow' : 'wide'], step = null) => {
    const drawing = person(pose = next, MOVES[on].kind.open, step);
    inkOf(drawing).forEach((d, i) => { if (strokes[i].getAttribute('d') !== d) strokes[i].setAttribute('d', d); });
    for (const layout of ways) NAMES.forEach((part, i) => lines[layout][i].setAttribute('d', pointer(spotOf(layout, move, part), drawing.tips[part])));
  };
  const parts = NAMES.map(part => body.querySelectorAll(`[data-mark=${part}],[data-arrow=${part}],[data-note=${part}]`));
  const draw = (element, delay, duration = 480) => element.animate([{strokeDashoffset: 1.05}, {strokeDashoffset: 0}], {duration, delay, easing: 'cubic-bezier(.4,.1,.3,1)', fill: 'backwards'});
  const write = (element, delay, duration = 340) => element.animate([{clipPath: 'inset(-20% 100% -20% -4%)'}, {clipPath: 'inset(-20% -4% -20% -4%)'}], {duration, delay, easing: 'cubic-bezier(.4,.1,.3,1)', fill: 'backwards'});

  // The old notes go at once, the person moves, and only then are the new notes written and their arrows drawn.
  function go(next, again = false, inked = false) {
    if (next === move && !again) return;
    const last = move, from = pose, target = moment(next, 0), {kind, walks} = MOVES[next], moving = next !== move, glide = moving ? 620 : 0, start = moving ? 860 : 0, works = NAMES.filter(part => next === 'all' || PARTS[part].includes(next));
    cancelAnimationFrame(frame); move = next; body.dataset.show = next; [...now.children].forEach((line, i) => { line.textContent = SAYS[next][i]; });
    for (const tab of tabs) tab.setAttribute('aria-pressed', String(tab.dataset.move === next));
    NAMES.forEach((part, i) => {
      for (const item of parts[i]) if (next === 'all') delete item.dataset.on; else item.dataset.on = works.includes(part);
      for (const layout of WAYS) place(spotOf(layout, next, part), FRAMES[layout]).forEach((value, j) => notes[i].style.setProperty(`--${layout}-${'xys'[j]}`, value));
    });
    if (calm()) return show(target, next, WAYS);
    if (!inked) works.forEach((part, i) => {
      for (const mark of body.querySelectorAll(`[data-mark=${part}]`)) draw(mark, moving ? 420 + i * 90 : 60 + i * 90);
      if (!moving) return;
      write(notes[NAMES.indexOf(part)], 400 + i * 100);
      for (const layout of WAYS) draw(lines[layout][NAMES.indexOf(part)], 640 + i * 100, 420);
    });
    if (moving) write(now, 0, 420);
    let began;
    const tick = time => {
      began ??= time;
      const t = time - began, u = (t - start) / (kind.time * 1000), k = glide ? smooth(Math.min(1, t / glide)) : 1;
      if (u >= 1 || !body.isConnected) return show(target, next, WAYS);
      if (u < 0) show(between(from, target, k), k < .5 ? last : next); else show(moment(next, u), next, undefined, walks ? passing({u}) : null);
      frame = requestAnimationFrame(tick);
    };
    since = performance.now(); frame = requestAnimationFrame(tick);
  }

  // A visitor's own choice ends the walk-through for good.
  const chosen = next => { settle(); now.setAttribute('aria-live', 'polite'); if (next !== move || performance.now() - since > 400) go(next, true); };
  const settle = () => { tour.forEach(clearTimeout); tour = []; watcher.disconnect(); };
  const watcher = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) { if (tour.length) { settle(); go('all'); } return; }
    if (tour.length || calm()) return;
    go('all', true, true);
    ['squat', 'pull', 'push', 'carry', 'all'].forEach((next, i) => tour.push(setTimeout(() => { go(next); if (next === 'all') settle(); }, 3000 + i * 3900)));
  }, {threshold: .6});
  watcher.observe(stage);
  for (const tab of tabs) {
    tab.addEventListener('click', () => chosen(tab.dataset.move));
    if (!tab.classList.contains('gb-tab')) continue;
    // Only a mouse that really moves counts: a tab that scrolls in under a resting mouse stays quiet.
    let over = false;
    tab.addEventListener('pointermove', event => { if (event.pointerType === 'mouse' && !over && (event.movementX || event.movementY)) { over = true; chosen(tab.dataset.move); } });
    tab.addEventListener('pointerleave', () => { over = false; });
    tab.addEventListener('focus', () => { if (tab.matches(':focus-visible')) chosen(tab.dataset.move); });
  }
  body.addEventListener('pointerdown', settle);
}
