// The figure in "part by part": one adult, seen from the side, drawn from joints. Hands and
// feet are placed first and the elbows and knees follow, so nothing slides while it moves.
// Shared by the static build and the browser, like the example session itself.
const GROUND = 350, rad = degrees => degrees * Math.PI / 180;
const THIGH = 86, SHIN = 84, UPPER = 62, FORE = 57, SPINE = 34;

/** Each movement runs between `a` and `b`. Points are hip, hands and ankles; angles are the lower and upper spine and the neck. */
export const MOVES = {
  legs: {light: [['knee', 'hip', 46]], tint: 'warm', elbow: 1, knee: -1, hold: 'upright',
    a: {hip: [158, 173], spine: [-90, -88], neck: -88, hand: [193, 96], far: [195, 98], foot: [154, 340], farFoot: [166, 340]},
    b: {hip: [106, 257], spine: [-54, -64], neck: -76, hand: [192, 184], far: [194, 186], foot: [154, 340], farFoot: [166, 340]}},
  back: {light: [['chest', 'waist', 40]], tint: 'gold', elbow: 1, knee: -1, prop: 'bench', hold: 'level',
    a: {hip: [106, 184], spine: [-24, -14], neck: -16, hand: [196, 262], far: [240, 254], foot: [124, 340], farFoot: [92, 340]},
    b: {hip: [106, 183], spine: [-26, -18], neck: -18, hand: [146, 206], far: [240, 254], foot: [124, 340], farFoot: [92, 340]}},
  chest: {light: [['chest', 'shoulder', 36], ['elbow', 'shoulder', 24]], tint: 'rose', elbow: 1, knee: -1, hold: 'end',
    a: {hip: [186, 327], spine: [-181, -181], neck: -181, hand: [108, 268], far: [116, 268], foot: [280, 340], farFoot: [292, 340]},
    b: {hip: [186, 327], spine: [-181, -181], neck: -181, hand: [90, 210], far: [98, 212], foot: [280, 340], farFoot: [292, 340]}},
  spine: {light: [['waist', 'chest', 34], ['hip', 'waist', 28], ['chest', 'shoulder', 28]], tint: 'water', elbow: 1, knee: -1, kneel: true,
    a: {hip: [112, 256], spine: [10, -34], neck: -44, hand: [203, 343], far: [211, 343], foot: [34, 340], farFoot: [42, 340]},
    b: {hip: [118, 257], spine: [-54, 20], neck: 52, hand: [203, 343], far: [211, 343], foot: [34, 340], farFoot: [42, 340]}},
  hips: {light: [['hip', 'hip', 44]], tint: 'warm', elbow: 1, knee: -1, prop: 'chair',
    a: {hip: [156, 173], spine: [-84, -76], neck: -84, hand: [256, 168], far: [259, 168], foot: [144, 340], farFoot: [156, 340]},
    b: {hip: [96, 266], spine: [-58, -64], neck: -80, hand: [256, 168], far: [259, 168], foot: [144, 340], farFoot: [156, 340]}},
  shoulders: {light: [['shoulder', 'shoulder', 38]], tint: 'gold', elbow: 1, knee: -1, prop: 'wall',
    a: {hip: [158, 173], spine: [-88, -88], neck: -88, hand: [222, 62], far: [226, 62], foot: [152, 340], farFoot: [164, 340]},
    b: {hip: [160, 172], spine: [-88, -86], neck: -90, hand: [222, -26], far: [226, -26], foot: [152, 340], farFoot: [164, 340]}}
};

const blend = (from, to, t) => Array.isArray(from) ? from.map((value, index) => blend(value, to[index], t)) : from + (to - from) * t;
/** A pose part of the way between two others. */
export const mix = (from, to, t) => Object.fromEntries(Object.keys(from).map(key => [key, blend(from[key], to[key], t)]));

const along = ([x, y], angle, length) => [x + Math.cos(rad(angle)) * length, y + Math.sin(rad(angle)) * length];
/** Two bones from `start` towards `end`; returns the middle joint and where the end can really reach. */
function bend(start, end, first, second, side) {
  const dx = end[0] - start[0], dy = end[1] - start[1], span = Math.min(Math.max(Math.hypot(dx, dy), 12), first + second - .5);
  const base = Math.atan2(dy, dx), open = Math.acos((first * first + span * span - second * second) / (2 * first * span));
  return [[start[0] + Math.cos(base + side * open) * first, start[1] + Math.sin(base + side * open) * first], [start[0] + Math.cos(base) * span, start[1] + Math.sin(base) * span]];
}

export function joints(pose, elbow, knee) {
  const waist = along(pose.hip, pose.spine[0], SPINE), chest = along(waist, (pose.spine[0] + pose.spine[1]) / 2, SPINE), shoulder = along(chest, pose.spine[1], SPINE);
  const [near, hand] = bend(shoulder, pose.hand, UPPER, FORE, elbow), [farElbow, farHand] = bend(shoulder, pose.far, UPPER, FORE, elbow);
  const [kneeNear, foot] = bend(pose.hip, pose.foot, THIGH, SHIN, knee), [farKnee, farFoot] = bend(pose.hip, pose.farFoot, THIGH, SHIN, knee);
  return {hip: pose.hip, waist, chest, shoulder, neck: along(shoulder, pose.neck, 20), head: along(shoulder, pose.neck, 41), elbow: near, hand, farElbow, farHand, knee: kneeNear, foot, farKnee, farFoot, tilt: pose.neck};
}

const n = value => Math.round(value * 10) / 10;
const dot = ([x, y], r) => `M${n(x - r)} ${n(y)}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
/** A soft limb through any number of points, each with its own thickness. */
function limb(...stops) {
  let path = '';
  stops.forEach(([point, r], index) => {
    path += dot(point, r);
    const next = stops[index + 1];
    if (!next) return;
    const [end, s] = next, length = Math.hypot(end[0] - point[0], end[1] - point[1]) || 1, x = (end[1] - point[1]) / length, y = -(end[0] - point[0]) / length;
    path += `M${n(point[0] - x * r)} ${n(point[1] - y * r)}L${n(end[0] - x * s)} ${n(end[1] - y * s)}L${n(end[0] + x * s)} ${n(end[1] + y * s)}L${n(point[0] + x * r)} ${n(point[1] + y * r)}Z`;
  });
  return path;
}
const part = (from, to, share, off = 0) => { const dx = to[0] - from[0], dy = to[1] - from[1], length = Math.hypot(dx, dy) || 1; return [from[0] + dx * share - dy / length * off, from[1] + dy * share + dx / length * off]; };
const leg = (hip, knee, foot, side) => limb([hip, 19], [part(hip, knee, .45), 16.5], [knee, 11.5], [part(knee, foot, .32, side * 2.5), 11.5], [foot, 6.5]);
const shoe = (foot, kneel) => kneel ? limb([foot, 6.5], [[foot[0] - 16, foot[1] + 2], 4.5]) : limb([[foot[0] - 5, foot[1] + 3], 6.5], [[foot[0] + 13, foot[1] + 5], 4.8], [[foot[0] + 24, foot[1] + 6], 3.6]);
const arm = (shoulder, elbow, hand) => limb([part(shoulder, elbow, .5), 8.6], [elbow, 7.4], [part(elbow, hand, .3), 7.4], [hand, 5.2], [part(elbow, hand, 1.13), 5.6]);
const sleeve = (shoulder, elbow) => limb([shoulder, 13], [part(shoulder, elbow, .5), 10.4]);

/** Every path in the drawing for one pose of one movement. */
export function shapes(name, pose) {
  const move = MOVES[name], j = joints(pose, move.elbow, move.knee);
  return {
    farArm: sleeve(j.shoulder, j.farElbow) + arm(j.shoulder, j.farElbow, j.farHand), farLeg: leg(j.hip, j.farKnee, j.farFoot, move.knee) + shoe(j.farFoot, move.kneel),
    legs: leg(j.hip, j.knee, j.foot, move.knee) + limb([j.hip, 20], [part(j.hip, j.waist, .5), 18.5]), shoe: shoe(j.foot, move.kneel),
    torso: limb([part(j.hip, j.waist, .3), 18.5], [j.waist, 17.5], [j.chest, 21], [part(j.chest, j.shoulder, .72), 17.5]),
    neck: limb([j.shoulder, 10], [j.neck, 8]), sleeve: sleeve(j.shoulder, j.elbow), arm: arm(j.shoulder, j.elbow, j.hand),
    head: `translate(${n(j.head[0])} ${n(j.head[1])}) rotate(${n(j.tilt + 90)})`,
    weight: `translate(${n(j.hand[0])} ${n(j.hand[1])})`,
    glow: move.light.map(([from, to, r]) => ({cx: n((j[from][0] + j[to][0]) / 2), cy: n((j[from][1] + j[to][1]) / 2), r}))
  };
}
export {GROUND};
