// A person who shows one movement for each area of the body. It is Form's own paper figure: pivots,
// limits and solver are copied from apps/form/src/features/shared/figure/rig.ts, timing from clip.ts.
// Squat and hinge poses come from exercises/squat.json and romanian-deadlift.json there; the push-up
// is push-up.json with the hands on a bench. Row, carry and reach are authored here in the same limits.
import { calm, clamp, mix, onArrive, onCalmChange } from './variant-guided-motion.mjs';

// Cards, parents first: parent, direction, pivot x, pivot y. Each card has the joint of the same number:
// pelvis, spine, neck, then shoulder, elbow, wrist (near, far), then hip, knee, ankle (near, far).
const CARDS = [[-1, 1, 0, 0], [0, 1, 0, -6], [1, 1, 0, -56], [1, -1, 0, -52], [3, -1, 0, -18], [4, -1, 0, 12], [1, -1, 0, -52], [6, -1, 0, -18], [7, -1, 0, 12], [0, -1, 0, 2], [9, 1, 0, 48], [10, -1, 0, 92], [0, -1, 0, 2], [12, 1, 0, 48], [13, -1, 0, 92]];
export const LIMITS = [[-30, 100], [-25, 45], [-45, 50], [-60, 180], [0, 150], [-90, 90], [-60, 180], [0, 150], [-90, 90], [-30, 140], [0, 150], [-50, 45], [-30, 140], [0, 150], [-50, 45]];
const turn = Math.PI / 180;
const spin = (x, y, degrees) => { const c = Math.cos(degrees * turn), s = Math.sin(degrees * turn); return [x * c - y * s, x * s + y * c]; };

/** The tip of a shoe on the ground, or with -7 its heel. */
const tip = ([x, y, r], along = 24) => { const [dx, dy] = spin(along, 6, r); return [x + dx, y + dy]; };

/** Pivot x, pivot y and rotation of every card, with the tip of the near shoe standing at `x`, `y`. */
export function solve({angles, x, y}) {
  const out = [];
  CARDS.forEach(([parent, sign, px, py], i) => {
    const turned = sign * clamp(angles[i], ...LIMITS[i]), [fx, fy, r] = out[parent] ?? [0, 0, 0], [, , ox, oy] = CARDS[parent] ?? CARDS[0];
    const [dx, dy] = spin(px - ox, py - oy, r);
    out.push([fx + dx, fy + dy, r + turned]);
  });
  const [tx, ty] = tip(out[11]);
  return out.map(([cx, cy, r]) => [cx + x - tx, cy + y - ty, r]);
}

/** Two hinges that reach from one point to another. Returns the rotation of both halves. */
function reach([ax, ay], [bx, by], one, two, bend) {
  const dx = bx - ax, dy = by - ay, d = Math.min(Math.hypot(dx, dy), one + two - .01), way = Math.atan2(-dx, dy) / turn;
  const open = (near, far) => Math.acos(clamp((near * near + d * d - far * far) / (2 * near * d), -1, 1)) / turn;
  return [way + bend * open(one, two), way - bend * open(two, one)];
}

export const TOE = 128, FLOOR = 226, LOOP = 160;
const EASE = [u => u, u => u ** 3, u => 1 - (1 - u) ** 3, u => u < .5 ? 4 * u ** 3 : 1 - (2 - 2 * u) ** 3 / 2];
const both = (...part) => [...part, ...part];
const key = (hold, travel, ease, body, arms, legs) => ({hold, travel, ease, angles: [...body, ...arms, ...legs]});
const cup = [22, 139, 0, 19, 141, 0], hang = [2, 0, 0, -2, 0, 0], flat = both(0, 0, 0);

// `still`: the key that shows the exercise best; the figure also `rests` there unless that is a strain.
// `held`: a dumbbell, and whether it is cupped at the chest.
export const MOVES = {
  lower: {still: 2, rests: 1, held: [1, 1], keys: [
    key(350, 800, 1, [0, 0, 0], cup, flat),
    key(0, 800, 2, [17, 3, -9], cup, both(59, 62, 20)),
    key(300, 1100, 3, [36, 4, -21], cup, both(111, 110, 35))]},
  hips: {still: 2, rests: 1, keys: [
    key(350, 900, 1, [0, 0, 0], hang, flat),
    key(0, 700, 2, [40, 0, -8], [40, 0, 0, 38, 0, 0], both(50, 15, 5)),
    key(300, 1250, 3, [78, 2, -18], [80, 0, 0, 78, 0, 0], both(90, 20, 8))]},
  shoulders: {still: 1, rests: 1, keys: [
    key(300, 1250, 3, [0, 0, 0], [4, 4, 0, -3, 4, 0], flat),
    key(450, 1250, 3, [0, -4, -7], [161, 8, 0, 152, 11, 0], flat)]},
  // Hands that stay on the bench are placed first, and the arms are solved to reach them.
  pull: {still: 1, held: [1, 0], bench: 31, far: 42, keys: [
    key(350, 750, 3, [66, 2, -22], both(68, 0, 0), both(79, 24, 11)),
    key(300, 950, 3, [66, 1, -22], both(-32, 99, 0), both(79, 24, 11))]},
  push: {still: 1, x: TOE - 62, bench: 98, far: 111, near: 111, keys: [
    key(300, 900, 3, [49, 0, -5], both(50, 0, 0), flat),
    key(200, 900, 3, [68, 0, -9], both(0, 100, 0), flat)]},
  carry: {held: [1, 0], walk: 3200}
};
export const BENCH = 50;
/** How long the keys take up to one of them, or all of them. */
export const span = (name, count) => MOVES[name].keys.slice(0, count).reduce((sum, part) => sum + part.hold + part.travel, 0);
export const stillTime = name => MOVES[name].walk * .59 || span(name, MOVES[name].still);
export const restTime = name => MOVES[name].rests ? stillTime(name) : 0;

const smooth = u => u * u * (3 - 2 * u);
/** Where one foot is: planted, rolling onto its toes, or swinging to its next place. */
function step(plan, s) {
  let at = 0, tilt = 0, lift = 0;
  for (const [start, from, to] of plan) {
    const u = s - start, early = start ? 18 : 0;
    if (u >= 1) { at = to; continue; }
    const rolled = angle => { const [x, y] = spin(24, 6, angle); return [from + 24 - x, y - 6]; };
    if (u < 0) { if (u > -.35 && start) { tilt = early * smooth(1 + u / .35); [at, lift] = rolled(tilt); } break; }
    tilt = u < .2 ? mix(early, 30, smooth(u / .2)) : u < .85 ? mix(30, -7, smooth((u - .2) / .65)) : mix(-7, 0, (u - .85) / .15);
    const [x, y] = rolled(early);
    at = mix(x, to, smooth(u)); lift = Math.max(mix(y, 0, u) + 7 * Math.sin(Math.PI * u), 24 * Math.sin(tilt * turn) + .5 * Math.sin(Math.PI * u));
    break;
  }
  return [at, lift, tilt];
}
const L = LOOP / 4, nearPlan = [[0, 0, L], [2, L, 3 * L], [4, 3 * L, LOOP]], farPlan = [[1, 0, 2 * L], [3, 2 * L, LOOP]];
/** Five steps with a dumbbell in one hand. The land passes by at exactly the pace of the planted shoe. */
function walk(amount) {
  // The first and the last step begin and end gently.
  const t = clamp(amount) * 5.6, s = t < .6 ? t * t / 1.2 : t > 5 ? 5 - (5.6 - t) ** 2 / 1.2 : t - .3, on = smooth(Math.min(1, s, 5 - s)), lean = 2 * on;
  const hip = L * (s < 1 ? s * s / 2 : s < 4 ? s - .5 : 4 - (5 - s) ** 2 / 2), high = 130 + on * (1.6 + 1.2 * Math.cos(2 * Math.PI * s));
  const leg = plan => {
    const [at, lift, tilt] = step(plan, s), [thigh, shin] = reach([0, high], [at - hip, 220 - lift], 46, 44, -1);
    return {x: at - hip + 104, y: 220 - lift, tilt, joints: [lean - thigh, shin - thigh, shin - tilt]};
  };
  const near = leg(nearPlan), far = leg(farPlan), [x, y] = tip([near.x, near.y, near.tilt]), sway = Math.cos(Math.PI * s) * on;
  return {angles: [lean, 0, -lean, 2 + 2 * sway, 0, 0, -2 - 15 * sway, 5 + 9 * on, 0, ...near.joints, ...far.joints], x, y, ground: -hip, foot: Math.floor(s) % 2 ? 11 : 14};
}

/** The whole picture `time` ms into a movement. `soon` starts the next travel without a slow lead-in. */
export function pose(name, time, soon) {
  const move = MOVES[name], props = [...(move.held ?? [0, 0]), Number(name === 'pull'), Number(name === 'push')];
  if (move.walk) return {...walk(time / move.walk), props};
  const {keys, x = TOE} = move;
  let left = time % span(name), i = 0;
  while (left >= keys[i].hold + keys[i].travel) left -= keys[i].hold + keys[i++].travel;
  const {angles: from, hold, travel, ease} = keys[i], to = keys[(i + 1) % keys.length].angles, v = Math.max(0, left - hold) / travel, u = !soon ? EASE[ease](v) : ease < 3 ? v * v : smooth(v ** .75);
  const angles = from.map((angle, joint) => mix(angle, to[joint], u)), solved = solve({angles, x, y: FLOOR});
  for (const [reachTo, first] of [[move.near, 3], [move.far, 6]]) if (reachTo) {
    const [arm, fore] = reach(solved[first], [x + reachTo - 10, FLOOR - BENCH - 4], 34, 30, 1);
    angles.splice(first, 3, solved[1][2] - arm, arm - fore, fore + 90);
  }
  return {angles, x, y: FLOOR, ground: 0, props};
}

/** On the way into a movement. The planted shoe holds its place on the path; the other is lifted and set beside it. */
export function change(from, to, u) {
  const blend = (a, b) => a.map((value, i) => mix(value, b[i], u)), {foot = 11} = from, free = 25 - foot;
  const before = solve(from), [bx, by] = tip(before[foot]), next = {angles: blend(from.angles, to.angles), props: blend(from.props, to.props), x: 0, y: 0, foot};
  const [tx, ty] = tip(solve(next)[foot]);
  next.ground = from.ground + (to.x - bx) * u; next.x = mix(bx, to.x, u) - tx; next.y = mix(by, FLOOR, u) - ty;
  const cards = solve(next), [x, y, r] = cards[free];
  const lift = Math.min(9, Math.abs(tip(before[free])[0] - bx) * .3) * Math.sin(Math.PI * u) + Math.max(0, tip(cards[free])[1] - FLOOR, tip(cards[free], -7)[1] - FLOOR);
  if (lift > .01) {
    const [thigh, shin] = reach(cards[free - 2], [x, y - lift], 46, 44, -1);
    next.angles.splice(free - 2, 3, cards[0][2] - thigh, shin - thigh, shin - r);
    if (free === 11) next.y -= lift;
  }
  return next;
}

/** The cards that take the day's colour for each area. */
export const LIT = {lower: [0, 9, 10, 12, 13], hips: [0, 9, 12], shoulders: [3, 6], pull: [1, 3, 4], push: [1, 3, 4, 6, 7], carry: [0, 3, 4, 9, 10, 12, 13]};

const at = value => Math.round(value * 100) / 100;
/** SVG transforms for the cards, then the dumbbell, the two benches and the ground. */
export function place(state) {
  const cards = solve(state).map(([x, y, r], i) => { const [, , px, py] = CARDS[i]; return `translate(${at(x - px)} ${at(y - py)}) rotate(${at(r)} ${px} ${py})`; });
  const [size, cup, ...benches] = state.props;
  return [...cards, `${cards[5]} translate(${at(-4.3 * cup)} ${at(18 - 13.9 * cup)}) rotate(${at(71 * cup)}) scale(${at(size)})`,
    ...['pull', 'push'].map((name, i) => `translate(${at(state.x + MOVES[name].bench)} ${FLOOR}) scale(1 ${at(benches[i])})`),
    `translate(${at((state.ground % LOOP + LOOP) % LOOP)} 0)`];
}

const section = globalThis.document?.querySelector('[data-body]');
if (section) mount(section);

function mount(section) {
  const cards = [...section.querySelectorAll('[data-card]')], buttons = [...section.querySelectorAll('[data-shows]')], now = section.querySelector('[data-body-now]');
  let name = section.dataset.area, state = pose(name, stillTime(name)), frame = 0, met = false;
  const show = next => { state = next; const where = place(next); for (const card of cards) card.setAttribute('transform', where[card.dataset.card]); };
  // The hill climbs a little with every round the figure completes.
  const rise = amount => section.style.setProperty('--rise', amount);
  const rest = (time = restTime(name)) => { cancelAnimationFrame(frame); frame = 0; rise(1); show({...pose(name, time), ground: state.ground}); };
  const freeze = () => rest(stillTime(name));

  // Two rounds from a new area, or two more from the position it is already in. Either way it answers at once.
  function play() {
    met = true; cancelAnimationFrame(frame); rise(.5);
    const from = state, {keys, walk, rests, still} = MOVES[name], away = to => Math.max(...to.angles.map((angle, i) => Math.abs(angle - from.angles[i])));
    const home = restTime(name), again = away(pose(name, home)) < 1, key = keys?.[again && rests ? still : 0];
    const begin = walk ? 0 : key.hold + (again ? home : 0), end = walk ?? home + span(name) * (again || !rests ? 2 : 1), quick = walk ? 0 : begin + key.travel;
    const first = pose(name, begin), lead = again ? 0 : Math.min(560, 160 + 8 * away(first)), {ground} = change(from, first, 1);
    let start = null, rounds = 0;
    const tick = time => {
      start ??= time;
      const passed = time - start - lead, at = Math.min(end, begin + passed);
      if (passed < 0) show(change(from, first, smooth(1 + passed / lead)));
      else {
        const next = pose(name, at, at < quick), done = Math.floor((at - begin) / (end - begin) * 2);
        show({...next, ground: next.ground + ground});
        if (done > rounds) rise([.5, .76, 1][rounds = done]);
      }
      frame = at < end ? requestAnimationFrame(tick) : 0;
    };
    frame = requestAnimationFrame(tick);
  }

  section.addEventListener('click', event => {
    const button = event.target.closest('[data-shows]');
    if (!button) return;
    name = section.dataset.area = button.dataset.area;
    for (const other of buttons) other.setAttribute('aria-pressed', String(other === button));
    if (now.firstChild.textContent !== button.dataset.shows) { now.firstChild.textContent = button.dataset.shows; now.lastChild.textContent = button.dataset.how; }
    for (const card of cards) card.classList.toggle('is-lit', LIT[name].includes(+card.dataset.card));
    if (calm()) { met = true; freeze(); } else play();
  });
  // The hill waits low while it is still below the window. The figure moves once when it is reached.
  onArrive([section.querySelector('[data-body-mark]')], (_, moving) => { if (!met) moving ? play() : rise(1); }, () => { if (!met) rise(.5); });
  new IntersectionObserver(([entry]) => { if (!entry.isIntersecting && frame) rest(); }).observe(section);
  onCalmChange(() => { if (calm()) freeze(); });
}
