// The Field Guide: what each movement works. One large pen drawing takes up each movement in turn,
// a highlighter marks the body parts it works, and the notes around it keep pointing at them.
// The server draws the same picture through picture(), so the page is complete without this script.
import {calm} from './variant-guide-pen.mjs';
import {add, at, EAR, HAIR, HEAD, ink, limb, loop, mix, passing, pick, quad, smooth, solve, stamp, unit} from './variant-guide-figures.mjs';

/** The body parts, in the words used on the page, and the movements that work them. */
export const PARTS = {
  shoulders: ['shoulders', 'push', 'carry'], back: ['upper back', 'pull'], chest: ['chest', 'push'], arms: ['arms', 'pull', 'push'],
  middle: ['middle', 'carry'], grip: ['grip', 'carry'], thighs: ['thighs and\u00a0hips', 'squat']
};
const standing = {h: [58, 62.6], l: 1, c: 0, t: 2, a: [46, 67.5], b: [84, 25], f: [52, 110, 0], g: [63, 110, 0], turn: 0};
const wave = {time: 1.7, pose: u => ({...standing, b: [84 + 5 * Math.sin(u * 4 * Math.PI) * Math.sin(u * Math.PI), 25 + Math.abs(Math.sin(u * 4 * Math.PI)) * 1.2], t: 2 - 4 * Math.sin(u * Math.PI)})};
export const MOVES = {
  all: {kind: wave, world: true},
  squat: {kind: pick('squat', 'dumbbells'), turn: 90, grip: [3.4, 4.6]},
  pull: {kind: pick('pull', 'dumbbells'), bench: true},
  push: {kind: pick('push', 'dumbbells')},
  carry: {kind: pick('carry', 'dumbbells'), grip: [0, 1.6], walks: true}
};
/** One moment of a movement, with the hands as places on the page so any two poses can be blended. */
export function moment(move, u) {
  const {kind, world, turn = 0, grip = [0, 0]} = MOVES[move], pose = kind.pose(u), {arms} = world ? {arms: [{end: pose.a}, {end: pose.b}]} : solve(kind, pose), {h, l, c, t, f, g} = pose;
  return {h, l, c, t, f, g, a: arms[0].end, b: arms[1].end, turn, grip, open: world ? 1 : 0};
}

const SHOE = 'M-3.7 -1.8C-4.6 1 -4.6 3.4 -3.8 4.4L9.4 4.4C10.8 4 10.4 1.4 7.2 .6C4.8 0 3.6 -1.2 3 -2.6Z';
const FIST = 'M-2.6 -2.4C-1 -3.8 1.6 -3.6 2.8 -2.2C3.8 -.8 3.6 1.6 2.4 2.6C.8 3.8 -1.8 3.6 -2.8 2.4C-3.8 1 -3.8 -1.2 -2.6 -2.4Z';
const OPEN = 'M-2.4 3C-4 1 -5.6 -.6 -4.8 -1.4C-4 -2 -3.2 -1 -2.6 -.6C-2.6 -2.6 -3.4 -6 -2.2 -6.2C-1.2 -6.2 -1.2 -4 -1 -3C-1 -4.6 -1 -7.2 .2 -7.2C1.4 -7.2 1 -4.6 1 -3C1.4 -4.2 1.8 -6.4 2.8 -6.2C3.8 -5.8 2.8 -3.4 2.8 -2C3.2 -2.8 3.8 -4 4.6 -3.6C5.4 -3 4.2 -.6 3.4 1.2C3 2.4 2.4 3 2.4 3Z';
const PLATES = 'M-5.6 -5.4C-5.6 -6.4 -9 -6.4 -9 -5.4L-9 5.4C-9 6.4 -5.6 6.4 -5.6 5.4ZM5.6 -5.4C5.6 -6.4 9 -6.4 9 -5.4L9 5.4C9 6.4 5.6 6.4 5.6 5.4ZM-9.6 -3.4L-11.8 -3L-11.8 3L-9.6 3.4ZM9.6 -3.4L11.8 -3L11.8 3L9.6 3.4ZM-5.6 -1.2L5.6 -1.2L5.6 1.2L-5.6 1.2Z';
/** A sleeve or a trouser leg: round at the joint, cut straight at the hem. */
const cuff = (a, b, top, hem) => {
  const [x, y] = unit(a, b), n = [y, -x], r = Math.round(top * 10) / 10;
  return `M${at(add(a, n, top))}L${at(add(b, n, hem))}L${at(add(b, n, -hem))}L${at(add(a, n, -top))}A${r} ${r} 0 0 ${1} ${at(add(a, n, top))}Z`;
};

/** The large drawing: path data for every layer, and where each note should point. */
export function person(p, step = null) {
  const sk = solve({fixed: true}, p), {side, shoulder, legs, arms, feet, face, neck} = sk, hand = arms[0].end, {t} = p;
  const tube = (l, bow) => { const line = limb(l, bow); return [ink(line.slice(0, 12)), ink(line.slice(10))]; };
  const [leg, farLeg] = legs.map(l => tube(l, 1)), [arm, farArm] = arms.map(l => tube(l, -.6)), armLine = limb(arms[0], -.6);
  const trunk = ink(loop([side(-.03, -6.4), side(.4, -6.6), side(.8, -7.6), side(1, -3.4), side(1, 3), side(.8, 7), side(.4, 6.4), side(-.03, 6.2)])) + 'Z';
  const hem = legs.map(({from, joint}) => cuff(from, mix(from, joint, .6), 6.6, 7)), sleeve = arms.map(({from, joint}) => cuff(from, mix(from, joint, .56), 4.5, 4.9));
  const thigh = unit(legs[0].from, legs[0].joint), knee = legs[0].joint, elbow = arms[0].joint;
  const marks = {
    thighs: ink([add(legs[0].from, thigh, -5), mix(legs[0].from, knee, .4), mix(legs[0].from, knee, .92)]),
    back: ink(quad(side(.5, -4.2), side(.86, -5.6), side(.98, -1), 8)), chest: ink(quad(side(.96, 2), side(.8, 5.4), side(.34, 3.8), 8)),
    middle: ink([side(.06, .2), side(.4, .2)]), shoulders: ink([add(shoulder, unit(shoulder, elbow), -3.4), mix(shoulder, elbow, .34)]),
    arms: ink(armLine.slice(5, 21)), grip: ink([add(hand, [-3.2, .6]), add(hand, [3.2, -.4])])
  };
  const tips = {thighs: add(mix(legs[0].from, knee, .5), [thigh[1], -thigh[0]], 5.6), back: side(.72, -7), chest: side(.68, 7), middle: side(.24, 6), shoulders: add(shoulder, [0, -2]), arms: elbow, grip: hand};
  const hatch = ({from, joint}, a, b, w, count) => Array.from({length: count}, (_, i) => { const u = unit(from, joint), n = [u[1], -u[0]], m = mix(from, joint, a + (b - a) * i / (count - 1)); return `M${at(add(m, n, -w))}L${at(add(add(m, n, -w * .25), u, 2.4))}`; }).join('');
  return {
    sk, tips, marks,
    d: {
      ground: step ?? 'M6 112.4C40 111.4 76 113.2 114 112', bench: 'M18 89.4L98 89.4M28 89.6L26 112M88 89.6L90 112',
      farThigh: farLeg[0], farShin: farLeg[1], farShoe: stamp(SHOE, feet[1].ankle, Math.atan2(feet[1].u[1], feet[1].u[0]) * 180 / Math.PI), farHem: hem[1],
      farUpper: farArm[0], farFore: farArm[1], farSleeve: sleeve[1], farHand: p.open ? stamp(OPEN, arms[1].end, 24) : stamp(FIST, arms[1].end),
      trunk, trunkLine: trunk + `M${at(side(.12, -5.6))}L${at(side(.2, -3.4))}M${at(side(.2, -5.8))}L${at(side(.28, -3.6))}M${at(side(.28, -5.8))}L${at(side(.36, -3.8))}`,
      neck: ink([side(.96, 0), add(face, unit(neck, face), -6)]),
      thigh: leg[0], shin: leg[1], shoe: stamp(SHOE, feet[0].ankle, Math.atan2(feet[0].u[1], feet[0].u[0]) * 180 / Math.PI), hem: hem[0], hemLine: hem[0] + hatch(legs[0], .1, .5, 6, 5),
      head: stamp(HEAD, face, t) + 'Z', headLine: stamp(HEAD, face, t), cheek: stamp('M2.6 2.4L4.4 2.4', face, t), hair: stamp(HAIR.curls, face, t), strands: stamp('M-10.4 .4C-11.4 -1 -11 -2.4 -9.8 -2.8M-9.4 -6.4C-9 -7.6 -7.6 -8 -6.6 -7.4M-5.2 -11C-4.4 -12 -2.8 -11.8 -2.2 -10.8M1.4 -11.6C2.4 -12.4 4 -11.6 4 -10.4M-3.4 -6.8C-2.4 -7.8 -.8 -7.6 0 -6.6M5.4 -7.8C6.6 -8.2 7.6 -7.6 7.6 -6.6', face, t),
      features: stamp(`M4.8 -2L4.8 -.9M3.6 -4.6C4.4 -5.2 5.6 -5.2 6.4 -4.8M2.4 5C3.6 6.6 5.4 6.6 6.8 5.2${EAR}`, face, t),
      upper: arm[0], fore: arm[1], sleeve: sleeve[0], sleeveLine: sleeve[0], bell: stamp(PLATES, add(hand, p.grip), p.turn), shine: stamp('M-7.8 -3.4L-7.8 .4M6.8 -3.4L6.8 .4', add(hand, p.grip), p.turn),
      fist: stamp(FIST, hand), fistLine: stamp(`${FIST}M-.8 .2L-.8 3M1 .2L1 2.8`, hand)
    }
  };
}

// Every stroke of the drawing, from the back to the front: what to draw, how, and how wide.
// A limb is an ink stroke with a narrower paper stroke on top, so its outline follows any bend.
const LAYERS = [
  ['ground', 'line', 1.1], ['bench', 'line bench', 1.1],
  ['farThigh', 'line', 12.4], ['farShin', 'line', 9.2], ['farThigh', 'shade', 10.2], ['farShin', 'shade', 7], ['farShoe', 'solid', 1], ['farHem', 'line shaded', 1.1],
  ['farUpper', 'line', 8.4], ['farFore', 'line', 7.2], ['farUpper', 'shade', 6.2], ['farFore', 'shade', 5], ['farHand', 'line shaded', 1.1], ['farSleeve', 'line shaded', 1.1],
  ...Object.keys(PARTS).map(part => [part, 'mark spill', {thighs: 14, back: 10, chest: 10, middle: 16, shoulders: 11, arms: 9.4, grip: 12}[part]]),
  ['neck', 'line', 7.6], ['neck', 'paper', 5.4], ['trunk', 'fill', 0], ['back', 'mark', 7.4], ['chest', 'mark', 7.4], ['middle', 'mark', 11.4], ['trunkLine', 'line', 1.1],
  ['thigh', 'line', 12.4], ['shin', 'line', 9.2], ['thigh', 'paper', 10.2], ['shin', 'paper', 7], ['shoe', 'solid', 1], ['hem', 'fill', 0], ['thighs', 'mark', 9.4], ['hemLine', 'line', 1.1],
  ['head', 'fill', 0], ['cheek', 'cheek', 3.4], ['headLine', 'line', 1.1], ['hair', 'solid', .8], ['strands', 'shine', .8], ['features', 'line', 1.1],
  ['upper', 'line', 8.4], ['fore', 'line', 7.2], ['upper', 'paper', 6.2], ['fore', 'paper', 5], ['sleeve', 'fill', 0], ['arms', 'mark', 5], ['shoulders', 'mark', 8], ['sleeveLine', 'line', 1.1],
  ['bell', 'solid', .8], ['shine', 'shine', .8], ['fist', 'fill', 0], ['grip', 'mark', 6], ['fistLine', 'line', 1.1]
];

// ---- Notes ---------------------------------------------------------------------------------------
// Two layouts share the figure's own units: beside it on a wide page, around it on a phone.
const FRAMES = {wide: [-66, -7, 220, 132], narrow: [-27, -27, 168, 155]};
// Where each note stands for each movement: [x, y, which side of the figure it is on, how much the arrow bows].
const NOTES = {
  wide: {
    all: {shoulders: [22, 28, 'l', .2], back: [16, 46, 'l', .15], arms: [12, 64, 'l', -.1], grip: [14, 98, 'l', -.25], chest: [98, 48, 'r', -.15], middle: [96, 64, 'r', -.1], thighs: [92, 84, 'r', .15]},
    squat: {thighs: [10, 99, 'l', -.2, [-6, 11]], shoulders: [30, 42, 'l', .2], back: [20, 60, 'l', .1], middle: [12, 77, 'l', .1], chest: [94, 42, 'r', .15, [5, -7]], grip: [100, 62, 'r', .1, [9, 0]], arms: [96, 90, 'r', .12, [5, 1]]},
    pull: {back: [32, 25, 'l', .25], arms: [22, 41, 'l', .15], shoulders: [68, 8, 'u', .06, [0, -3]], middle: [14, 57, 'l', .1, [-5, -8]], thighs: [8, 76, 'l', .1, [-10, 0]], chest: [104, 66, 'r', .15, [8, -3]], grip: [74, 100, 'd', .14, [1, 3]]},
    push: {shoulders: [0, 72, 'l', .2, [0, -4]], arms: [66, 38, 'r', -.2, [4, -2]], chest: [82, 56, 'r', -.2, [6, -1]], grip: [14, 44, 'l', .25, [-3, -3]], middle: [80, 120, 'd', .1, [0, 13]], back: [38, 120, 'd', .1], thighs: [92, 72, 'r', -.12, [6, -4]]},
    carry: {shoulders: [22, 28, 'l', .2], grip: [12, 90, 'l', -.2, [-1, 3]], middle: [98, 57, 'r', .1], back: [16, 46, 'l', .15], arms: [12, 64, 'l', -.1], chest: [98, 41, 'r', .1], thighs: [94, 84, 'r', .15]}
  },
  narrow: {
    all: {shoulders: [33, 20, 'l', .2], back: [30, 38, 'l', .15], arms: [27, 57, 'l', -.1], grip: [22, 94, 'l', -.25], chest: [94, 47, 'r', -.15], middle: [92, 63, 'r', -.1], thighs: [86, 84, 'r', .15]},
    squat: {thighs: [31, 99, 'l', -.2, [-6, 11]], shoulders: [33, 40, 'l', .2], back: [30, 58, 'l', .1], middle: [24, 76, 'l', .1], chest: [90, 40, 'r', .15, [5, -7]], grip: [98, 60, 'r', .1, [9, 0]], arms: [92, 92, 'r', .12, [5, 1]]},
    pull: {back: [38, 21, 'l', .25], arms: [32, 37, 'l', .15], shoulders: [71, 11, 'u', .06, [0, -3]], middle: [25, 53, 'l', .1, [-5, -8]], thighs: [26, 72, 'l', .1, [-10, 0]], chest: [100, 66, 'r', .15, [8, -3]], grip: [74, 100, 'd', .14, [1, 3]]},
    push: {shoulders: [5, 62, 'u', -.1, [-3, -5]], arms: [66, 30, 'r', -.2, [4, -2]], chest: [80, 48, 'r', -.2, [6, -1]], grip: [30, 38, 'u', .1, [-1, -6]], middle: [84, 121, 'd', .1, [0, 13]], back: [34, 121, 'd', .1], thighs: [117, 71, 'u', .1, [7, -5]]},
    carry: {shoulders: [33, 20, 'l', .2], grip: [20, 94, 'l', -.2, [-1, 3]], middle: [95, 58, 'r', .1], back: [30, 38, 'l', .15], arms: [27, 57, 'l', -.1], chest: [95, 41, 'r', .1], thighs: [92, 86, 'r', .15]}
  }
};
const SIDES = {l: [-100, 2, 0], r: [0, -2, 0], u: [-50, 0, 4], d: [-50, 0, -4]};
const WAYS = Object.keys(FRAMES), NAMES = Object.keys(PARTS);
/** Where a note stands, as plain numbers, so it can glide from one place to the next: x, y, shift, arrow start, bow, and a nudge for its tip. */
const spotOf = (layout, move, part) => { const [x, y, side, bow, [ox, oy] = [0, 0]] = NOTES[layout][move][part]; return [x, y, ...SIDES[side], bow, ox, oy]; };
const pointer = ([x, y, , dx, dy, bow, ox, oy], joint) => {
  const tip = add(joint, [ox, oy]), from = [x + dx, y + dy], way = unit(from, tip), end = add(tip, way, -1.4), length = Math.hypot(end[0] - from[0], end[1] - from[1]);
  const middle = add(mix(from, end, .5), [way[1], -way[0]], bow * length), u = unit(middle, end), n = [u[1], -u[0]];
  return `M${at(from)}Q${at(middle)} ${at(end)}M${at(add(add(end, u, -3.4), n, 2.2))}L${at(end)}L${at(add(add(end, u, -3.4), n, -2.2))}`;
};
const place = ([x, y, shift], [left, top, width, height]) => [`${((x - left) / width * 100).toFixed(2)}%`, `${((y - top) / height * 100).toFixed(2)}%`, `${shift.toFixed(1)}%`];
/** The arrows of one layout, as markup. */
export const arrows = (move, layout) => { const {tips} = person(moment(move, 0)); return `<svg class="gb-arrows gb-${layout}" viewBox="${FRAMES[layout].join(' ')}" aria-hidden="true" focusable="false">${NAMES.map(part => `<path data-arrow="${part}" pathLength="1" d="${pointer(spotOf(layout, move, part), tips[part])}"/>`).join('')}</svg>`; };
/** Where a note starts out, as custom properties for both layouts. */
export const spot = (move, part) => WAYS.map(layout => place(spotOf(layout, move, part), FRAMES[layout]).map((value, i) => `--${layout}-${'xys'[i]}:${value}`).join(';')).join(';');

const inkOf = drawing => LAYERS.map(([key, look]) => look.startsWith('mark') ? drawing.marks[key] : drawing.d[key]);

/** The whole drawing as markup. */
export const picture = move => `<svg class="gb-person" viewBox="0 0 120 120" aria-hidden="true" focusable="false">${inkOf(person(moment(move, 0))).map((d, i) => { const [key, look, width] = LAYERS[i]; return `<path class="${look.split(' ').map(x => `gb-${x}`).join(' ')}"${look.startsWith('mark') ? ` data-mark="${key}" pathLength="1"` : ''}${width ? ` stroke-width="${width}"` : ''} d="${d}"/>`; }).join('')}</svg>`;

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
  const spots = move => Object.fromEntries(WAYS.map(layout => [layout, NAMES.map(part => spotOf(layout, move, part))]));
  let move = 'all', pose = moment('all', 0), stands = spots('all'), frame = 0, since = 0, tour = [];

  const show = (next, where, ways = [phone.matches ? 'narrow' : 'wide'], step = null) => {
    const drawing = person(pose = next, step);
    stands = where;
    inkOf(drawing).forEach((d, i) => { if (strokes[i].getAttribute('d') !== d) strokes[i].setAttribute('d', d); });
    for (const layout of ways) NAMES.forEach((part, i) => {
      const spot = where[layout][i];
      lines[layout][i].setAttribute('d', pointer(spot, drawing.tips[part]));
      place(spot, FRAMES[layout]).forEach((value, j) => notes[i].style.setProperty(`--${layout}-${'xys'[j]}`, value));
    });
  };
  const parts = NAMES.map(part => body.querySelectorAll(`[data-mark=${part}],[data-arrow=${part}],[data-note=${part}]`));
  const draw = (element, delay) => element.animate([{strokeDashoffset: 1.05}, {strokeDashoffset: 0}], {duration: 460, delay, easing: 'cubic-bezier(.4,.1,.3,1)', fill: 'backwards'});

  function go(next, again = false, inked = false) {
    if (next === move && !again) return;
    const from = pose, before = stands, target = moment(next, 0), after = spots(next), {kind, walks} = MOVES[next], moving = next !== move, glide = moving ? 420 : 0;
    cancelAnimationFrame(frame); move = next; body.dataset.show = next; [...now.children].forEach((line, i) => { line.textContent = SAYS[next][i]; });
    for (const tab of tabs) tab.setAttribute('aria-pressed', String(tab.dataset.move === next));
    NAMES.forEach((part, i) => { for (const item of parts[i]) { if (next === 'all') delete item.dataset.on; else item.dataset.on = PARTS[part].includes(next); } });
    if (calm()) return show(target, after, WAYS);
    if (!inked) NAMES.filter(part => next === 'all' || PARTS[part].includes(next)).forEach((part, i) => {
      for (const mark of body.querySelectorAll(`[data-mark=${part}]`)) draw(mark, 60 + i * 80);
      for (const layout of WAYS) if (moving) draw(lines[layout][NAMES.indexOf(part)], 240 + i * 90);
    });
    if (moving) now.animate([{clipPath: 'inset(-10% 72% -10% 0)'}, {clipPath: 'inset(-10% -4% -10% 0)'}], {duration: 380, easing: 'cubic-bezier(.4,.1,.3,1)'});
    let began;
    const tick = time => {
      began ??= time;
      const t = time - began, u = (t - glide) / (kind.time * 1000);
      if (u >= 1 || !body.isConnected) return show(target, after, WAYS);
      if (u < 0) {
        const k = smooth(t / glide);
        show(Object.fromEntries(Object.keys(target).map(key => [key, mix(from[key], target[key], k)])), Object.fromEntries(WAYS.map(layout => [layout, mix(before[layout], after[layout], k)])));
      } else show(moment(next, u), after, undefined, walks ? passing({u}) : null);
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
    ['squat', 'pull', 'push', 'carry', 'all'].forEach((next, i) => tour.push(setTimeout(() => { go(next); if (next === 'all') settle(); }, 2300 + i * 2700)));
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
