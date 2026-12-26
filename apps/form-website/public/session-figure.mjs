// Illustrated people drawn from a small joint rig. Pure string building, so the
// static build and the browser share one drawing; only mountFigure touches a page.
export const MOVES = ['hinge', 'squat', 'row', 'press', 'carry', 'breathe'];

// One unit is the same body scale in every view, so width and height can be sized together.
export const VIEW = {hinge: [340, 420], squat: [340, 420], row: [340, 420], press: [440, 250], carry: [340, 420], breathe: [340, 316]};
const FLOOR = {hinge: 396, squat: 396, row: 396, press: 224, carry: 396, breathe: 286};
// The two floor moves lie on a mat, so their ground line is the underside of it.
const MAT = {press: [14, 412], breathe: [18, 304]}, MAT_DEEP = 9;
export const GROUND = Object.fromEntries(MOVES.map(move => [move, (FLOOR[move] + (MAT[move] ? MAT_DEEP : 0)) / VIEW[move][1]]));
// Distance covered by one walk cycle, as a fraction of the carry view's width.
const CYCLE = 212;
export const STRIDE = CYCLE / VIEW.carry[0];

const CAST = {hinge: 'one', squat: 'one', row: 'two', carry: 'two', press: 'three', breathe: 'three'};
const START_KG = 12;

// ---- small geometry -------------------------------------------------------
const RAD = Math.PI / 180;
const n1 = value => Math.round(value * 10) / 10;
const xy = p => `${n1(p[0])},${n1(p[1])}`;
const mix = (a, b, t) => a + (b - a) * t;
const at = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t)];
const plus = (p, d, k = 1) => [p[0] + d[0] * k, p[1] + d[1] * k];
const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
const smooth = u => { const v = clamp(u, 0, 1); return v * v * (3 - 2 * v); };
const turn = (p, deg) => { const c = Math.cos(deg * RAD), s = Math.sin(deg * RAD); return [p[0] * c - p[1] * s, p[0] * s + p[1] * c]; };
const place = (p, deg = 0) => `translate(${xy(p)}) rotate(${n1(deg)})`;

function bones(a, c, l1, l2, side) {
  const dx = c[0] - a[0], dy = c[1] - a[1];
  const far = Math.hypot(dx, dy) || 1, d = clamp(far, Math.abs(l1 - l2) + 1, l1 + l2 - .3);
  const along = (l1 * l1 - l2 * l2 + d * d) / (2 * d), off = Math.sqrt(Math.max(0, l1 * l1 - along * along));
  const u = [dx / far, dy / far];
  return [a[0] + u[0] * along - u[1] * off * side, a[1] + u[1] * along + u[0] * off * side];
}

// A tapered limb piece: round ends (or a cut hem), with a little muscle on each side.
function limb(a, b, ra, rb, back = 0, front = 0, cut = false) {
  const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy) || 1;
  const u = [dx / len, dy / len], n = [-u[1], u[0]], k = len * .36;
  const p1 = plus(a, n, ra), p2 = plus(b, n, rb), p3 = plus(b, n, -rb), p4 = plus(a, n, -ra);
  const end = cut ? `Q${xy(plus(b, u, 3))} ${xy(p3)}` : `A${n1(rb)},${n1(rb)} 0 0 0 ${xy(p3)}`;
  return `M${xy(p1)}C${xy(plus(plus(p1, u, k), n, back))} ${xy(plus(plus(p2, u, -k), n, back))} ${xy(p2)}${end}`
    + `C${xy(plus(plus(p3, u, -k), n, -front))} ${xy(plus(plus(p4, u, k), n, -front))} ${xy(p4)}A${n1(ra)},${n1(ra)} 0 0 0 ${xy(p1)}Z`;
}

function blob(points) {
  const size = points.length, get = i => points[(i + size) % size];
  let d = `M${xy(points[0])}`;
  for (let i = 0; i < size; i++) {
    const p0 = get(i - 1), p1 = get(i), p2 = get(i + 1), p3 = get(i + 2);
    d += `C${xy([p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6])} ${xy([p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6])} ${xy(p2)}`;
  }
  return `${d}Z`;
}

// ---- the cast -------------------------------------------------------------
// torso rows: [height along the spine, back depth, front depth]
const PEOPLE = {
  one: {
    thigh: 84, shin: 80, spine: 104, upper: 58, fore: 52, leg: [26, 15.5, 15.2, 8.5], calf: 5, arm: [13.5, 10, 7.5], hand: .95, hem: .23, waist: 21.7,
    torso: [[-.1, 15, 11], [.02, 23, 20], [.27, 20.5, 23], [.55, 23, 27], [.8, 25, 26], [1, 14, 12]]
  },
  two: {
    thigh: 87, shin: 83, spine: 112, upper: 62, fore: 55, leg: [28, 17.5, 17.2, 10], calf: 6, arm: [18.5, 14, 10], hand: 1.12, hem: .08, waist: 25,
    torso: [[-.16, 18, 16], [.04, 29, 28], [.28, 27, 33], [.55, 30, 33], [.8, 32, 32], [1.02, 18, 15]]
  },
  three: {
    thigh: 85, shin: 81, spine: 104, upper: 59, fore: 53, leg: [23.5, 14.5, 14.2, 8.5], calf: 4.5, arm: [13, 9.5, 7.5], hand: .95, hem: .22, waist: 18.6,
    torso: [[-.1, 14, 10], [.02, 21, 18], [.27, 18, 19], [.55, 22, 24], [.8, 24, 25], [1, 14, 12]]
  }
};
const ANKLE = 18;

const part = (name, cls) => `<path data-p="${name}" class="${cls}" d="@${name}@"/>`;
const group = (name, inside, cls = '') => `<g data-p="${name}"${cls ? ` class="${cls}"` : ''} transform="@${name}@">${inside}</g>`;
const shape = (cls, d) => `<path class="${cls}" d="${d}"/>`;

const dots = list => list.map(([x, y, r]) => `M${x - r},${y}a${r},${r} 0 1 0 ${2 * r},0a${r},${r} 0 1 0 ${-2 * r},0z`).join('');
const shoe = far => shape(far ? 'f-shoe-far' : 'f-shoe', 'M-11-7Q-15-9-15-4C-14 3-18 8-17 14H45C46 6 38 3 30 1C22-1 17-5 12-9Q9-5 0-5T-11-7Z')
  + shape('f-sole', 'M-18 11.500H44Q48 12 47 15Q46 18 41 18H-13Q-18 18-18 11.500Z') + shape('f-lace', 'M15-2l5-4M22 1l4-4');
// Handle along x with the forearm coming from above; an open hand points down.
const fist = far => shape(`f-skin${far}`, 'M-10-9Q0-13 10-9Q13-2 11 6Q9 11 4 10H-6Q-12 10-12 4Q-13-4-10-9Z') + shape('f-knuckle', 'M-5 3V9M1 3V9M7 3V8');
const mitt = far => shape(`f-skin${far}`, 'M-8-7Q0-10 8-7Q12 0 10 9Q7 20 0 19Q-8 19-9.500 8Q-11 0-8-7Z') + shape('f-knuckle', 'M8-1Q5 3 6 9');

const face = shape('f-skin', 'M-21-4C-22-24-6-31 6-30C18-29 25-20 25-9C25-6 25-4 27-1Q33 5 31 7Q30 9 27 9C27 18 23 26 12 27C1 28-8 22-12 14Z');
const ear = '<ellipse class="f-ear" cx="-4" cy="3" rx="5" ry="7"/>';
const eye = '<ellipse class="f-eye" cx="18.500" cy="-3" rx="2.200" ry="3"/>', cheek = '<circle class="f-cheek" cx="12" cy="9" r="5"/>';
const smile = shape('f-line', 'M15 14.500Q19 20 24.500 15');
const HEADS = {
  one: group('lag', shape('f-hair', dots([[-26, -23, 14]])) + shape('f-hair-line', 'M-33-25Q-27-33-20-28')) + face + cheek + smile
    + shape('f-hair', 'M22-18C15-34-6-37-18-26C-30-15-26 6-14 14C-8 12-8 4-9-3C1-3 15-8 22-18Z') + ear + shape('f-specs', 'M12-2a7 7.500 0 1 0 14 0a7 7.500 0 1 0-14 0M12-3L-3-1') + eye,
  two: face + shape('f-hair', 'M27 10C28 22 24 32 11 32C-3 32-11 23-13 10L-10-2C-6 4-2 10 6 11C12 12 18 7 27 10Z')
    + shape('f-smile', 'M14.500 16.500Q20 22 24.500 16') + eye
    + shape('f-hair', 'M25-13C24-27 12-35-2-34C-18-33-26-20-23-6C-22 2-18 8-13 12L-9-1C-9-6-8-10-4-13C6-17 16-12 25-13Z') + ear,
  three: group('lag', shape('f-hair', dots([[-24, -18, 15], [-9, -31, 15], [9, -31, 12], [-30, -1, 12], [-24, 13, 11], [-14, -10, 21]]))) + face + cheek + smile + eye
    + shape('f-hair', dots([[-17, -9, 13], [-13, 6, 9], [-5, -20, 12], [9, -23, 9], [19, -20, 6]])) + shape('f-band', 'M25-13Q6-19-15-2') + ear,
  front: group('lag', shape('f-hair', dots([[-24, -18, 15], [-10, -31, 15], [10, -31, 15], [24, -18, 15], [-30, 0, 12], [30, 0, 12], [0, -18, 22]])))
    + '<ellipse class="f-ear" cx="-25" cy="5" rx="5" ry="7"/><ellipse class="f-ear" cx="25" cy="5" rx="5" ry="7"/>'
    + shape('f-skin', 'M-25-4C-25-24-12-30 0-30C12-30 25-24 25-4C25 17 13 28 0 28C-13 28-25 17-25-4Z')
    + shape('f-hair', dots([[-18, -21, 9], [-6, -26, 10], [7, -26, 10], [18, -21, 9]])) + shape('f-band', 'M-25-9Q0-22 25-9')
    + shape('f-cheek', dots([[-15, 11, 5], [15, 11, 5]])) + shape('f-line', 'M-15 2Q-10.500 6.500-6 2M6 2Q10.500 6.500 15 2M-6 14Q0 20 6 14')
};

// ---- the weight -----------------------------------------------------------
const load = kg => clamp((kg - 4) / 26, -.1, 1.05);
const heavy = kg => ({r: 14 + 19 * load(kg), w: 12 + 13 * load(kg)});
function plates(kg, shine) {
  const {r, w} = heavy(kg), c = 5 + 3 * load(kg), g = 17;
  const box = (x, y, bw, bh, q) => `M${n1(x + q)},${n1(y)}h${n1(bw - 2 * q)}q${n1(q)},0 ${n1(q)},${n1(q)}v${n1(bh - 2 * q)}q0,${n1(q)} ${n1(-q)},${n1(q)}h${n1(2 * q - bw)}q${n1(-q)},0 ${n1(-q)},${n1(-q)}v${n1(2 * q - bh)}q0,${n1(-q)} ${n1(q)},${n1(-q)}z`;
  if (shine) return box(g + 3, 5 - r, 4, r * .9, 2) + box(-g - w + 3, 5 - r, 4, r * .9, 2);
  return box(g, -r, w, 2 * r, c) + box(-g - w, -r, w, 2 * r, c) + box(g + w - 1, -r * .72, w * .55, r * 1.44, c * .7) + box(-g - w * 1.55 + 1, -r * .72, w * .55, r * 1.44, c * .7);
}
const dumbbell = far => group(far ? 'weightF' : 'weight', '<rect class="f-bar" x="-22" y="-4" width="44" height="8" rx="3"/>' + part('plates', 'f-weight') + (far ? part('plates', 'f-weight-dim') : part('shine', 'f-weight-shine')));

// ---- the movements --------------------------------------------------------
// Each returns a side-view pose: hips, trunk angle, feet, hands and the weight.
const POSES = {
  squat(t, kg, body) {
    const x = 158, y = FLOOR.squat, {r} = heavy(kg);
    const hip = [x - 46 * Math.sin(clamp(t, -.2, 1.1) * 90 * RAD), mix(y - ANKLE - 162.6, y - 96, t)];
    const lean = mix(3, 30, Math.sin(clamp(t, -.2, 1) * 90 * RAD));
    const top = trunk(hip, lean, body);
    const hold = plus(plus(top.shoulder, top.front, 31 + r * .72), top.up, -34);
    return {
      hip, lean, look: mix(0, 4, t), near: [x, y - ANKLE, 0], far: [x + 13, y - ANKLE - 5, 0],
      weight: [hold[0], hold[1] + 18, 90 + lean * .25], grip: -84, handN: plus(hold, [-3, 5]), handF: plus(hold, [6, 9]), shadow: [x + 10, 1 + t * .14], puff: 1 + .08 * t
    };
  },
  hinge(t, kg, body) {
    const x = 158, y = FLOOR.hinge, k = clamp(t, -.1, 1.05);
    const hip = [x - 50 * Math.sin(k * 90 * RAD), mix(y - ANKLE - 162.6, y - ANKLE - 146, k)], lean = mix(2, 72, k);
    const knee = bones(hip, [x, y - ANKLE], body.thigh, body.shin, -1);
    const slide = plus(at(hip, knee, mix(.26, 1.02, k)), [mix(12, 6, k), 0]);
    return {hip, lean, look: mix(0, 56, k), near: [x, y - ANKLE, 0], far: [x + 13, y - ANKLE - 5, 0], handN: slide, handF: plus(slide, [mix(13, 15, k), -4]), shadow: [x + 12 + 8 * k, 1 + k * .14]};
  },
  row(t, kg, body) {
    const y = FLOOR.row, k = clamp(t, -.1, 1.08), hip = [118, y - 158], lean = mix(64, 60, k);
    const top = trunk(hip, lean, body), s = top.shoulder;
    const elbow = plus(s, turn([0, body.upper], mix(-4, 118, k)));
    const hand = plus(elbow, turn([0, body.fore + 4], mix(-2, 6, k)));
    return {
      hip, lean, look: 34, near: [96, y - ANKLE, 0], far: [188, y - ANKLE - 5, 0], elbowN: elbow, handN: hand, weight: [...hand, mix(0, -6, k)], grip: 0,
      handF: [198, y - 114], shadow: [146, 1.25], puff: 1 + .07 * k
    };
  },
  press(t, kg, body) {
    const y = FLOOR.press, k = clamp(t, -.05, 1.06), s = [128, y - 27];
    const open = mix(4, 89, k), reach = mix(44, body.upper, Math.sin(clamp(k, 0, 1) * 90 * RAD));
    const elbow = [s[0] + Math.cos(open * RAD) * reach, s[1] + 14 * (1 - k) - Math.sin(open * RAD) * reach];
    const hand = [elbow[0] + 2 * (1 - k), elbow[1] - body.fore - 4];
    return {
      hip: [s[0] + body.spine, y - 27], lean: -90, look: -80, near: [336, y - ANKLE - 1, 0], far: [349, y - ANKLE - 4, 0],
      elbowN: elbow, handN: hand, elbowF: plus(elbow, [17, -5]), handF: plus(hand, [17, -8]), weight: [...hand, 0], weightF: [hand[0] + 17, hand[1] - 8, 0], grip: 180, shadow: [212, 2.1]
    };
  },
  carry(t, kg, body) {
    const y = FLOOR.carry, p = t - Math.floor(t), x = 158;
    const bob = Math.cos((p - .28) * 720 * RAD);
    const hip = [x, y - ANKLE - 164.8 - bob * 4.4], lean = 3 + bob * .5, top = trunk(hip, lean, body);
    const near = step(p, x, y), far = step((p + .5) % 1, x + 8, y - 4);
    const hand = [top.shoulder[0] + 3, top.shoulder[1] + body.upper + body.fore + 1];
    const swing = Math.cos((p - .02) * 360 * RAD);
    const elbowF = plus(top.far, turn([0, body.upper], -swing * 27 + 6)), handF = plus(elbowF, turn([0, body.fore], -swing * 25 - 16));
    return {hip, lean, look: 0, near, far, handN: hand, weight: [...hand, 0], grip: 0, elbowF, handF, shadow: [x + 8, 1.15 - bob * .06]};
  }
};

function trunk(hip, lean, body) {
  const up = turn([0, -1], lean), front = turn([1, 0], lean);
  const shoulder = plus(plus(hip, up, body.spine * .94), front, 1);
  return {up, front, shoulder, far: plus(plus(shoulder, front, 6), up, 2)};
}

// One foot through a walk cycle: heel lands, sole stays planted, toe pushes off, leg swings.
function step(p, x, y) {
  const land = 59, lift = .62, ground = q => {
    const roll = -22 * (1 - smooth(q / .12)) + 44 * Math.pow(clamp((q - .34) / .28, 0, 1), 1.6);
    // The contact point rolls from the ball of the foot to the toe as the heel comes up.
    const pivot = roll < 0 ? [-14, ANKLE] : [30 + 14 * smooth(roll / 40), ANKLE], foot = [x + land - CYCLE * q + pivot[0], y];
    return [...plus(foot, turn(pivot, roll), -1), roll];
  };
  if (p < lift) return ground(p);
  const u = (p - lift) / (1 - lift), a = ground(lift), b = ground(0), e = .002, span = 1 - lift;
  const before = ground(lift - e), after = ground(e);
  return a.map((from, i) => {
    const v0 = (from - before[i]) / e * span * [1, 1, .5][i], v1 = (after[i] - b[i]) / e * span * [1, .4, 0][i];
    return (i === 1 ? -5 * Math.sin(Math.PI * u) ** 2 : 0) + from * (2 * u ** 3 - 3 * u * u + 1) + v0 * (u ** 3 - 2 * u * u + u) + b[i] * (3 * u * u - 2 * u ** 3) + v1 * (u ** 3 - u * u);
  });
}

// ---- turning a pose into attributes ---------------------------------------
function sideView(move, t, kg) {
  const body = PEOPLE[CAST[move]], pose = POSES[move](t, kg, body), {hip, lean} = pose;
  const top = trunk(hip, lean, body), out = {};
  const along = (s, side) => plus(plus(hip, top.up, body.spine * s), top.front, side);
  const rows = body.torso, [r0, r1, r2, r3] = body.leg;
  out.torso = blob([...rows.map(([s, back]) => along(s, -back)), along(1.1, 1), ...[...rows].reverse().map(([s, , front]) => along(s, front * (pose.puff ?? 1)))]);
  // Shares its rounded end with the top of the near leg, so hip and thigh read as one shape.
  out.pelvis = limb(hip, along(body.hem, 1.3), r0, body.waist, 1, 1, true);

  for (const [key, foot, root] of [['N', pose.near, hip], ['F', pose.far, plus(plus(hip, top.front, 8), [0, -2])]]) {
    const ankle = [foot[0], foot[1]], knee = bones(root, ankle, body.thigh, body.shin, -1);
    out[`thigh${key}`] = limb(root, knee, r0, r1, 2, 4);
    out[`shin${key}`] = limb(knee, ankle, r2, r3, body.calf, 1);
    out[`sock${key}`] = limb(ankle, at(knee, ankle, .8), r3 + .4, r3 + 1.4, 0, 0, true);
    if (CAST[move] === 'two') out[`short${key}`] = limb(root, at(root, knee, .8), r0 + 1.5, r1 + 5, 1, 4, true);
    out[`foot${key}`] = place(ankle, foot[2]);
  }
  const [a0, a1, a2] = body.arm;
  for (const [key, root] of [['N', top.shoulder], ['F', top.far]]) {
    const hand = pose[`hand${key}`], elbow = pose[`elbow${key}`] ?? bones(root, hand, body.upper, body.fore, 1);
    out[`arm${key}`] = limb(root, elbow, a0 - 1.5, a1, 1, 2) + limb(elbow, hand, a1, a2, 2, 1);
    out[`hand${key}`] = place(hand, pose.grip !== undefined && (key === 'N' || move === 'squat' || move === 'press') ? pose.grip : Math.atan2(elbow[0] - hand[0], hand[1] - elbow[1]) / RAD) + ` scale(${body.hand})`;
    out[`sleeve${key}`] = limb(root, at(root, elbow, .6), a0 + 1.5, a1 + 3.5, 1, 1, true);
  }
  if (pose.weight) {
    out.weight = place(pose.weight, pose.weight[2]);
    if (pose.weightF) out.weightF = place(pose.weightF);
    out.plates = plates(kg);
    out.shine = plates(kg, true);
  }
  const neck = along(1.02, 1), tilt = mix(lean, pose.look, .5), head = plus(neck, turn([5, -37], tilt));
  out.neck = limb(neck, head, 11, 10);
  out.head = place(head, pose.look);
  out.shadow = `translate(${n1(pose.shadow[0])},${FLOOR[move] + (MAT[move] ? MAT_DEEP : 0) + 1}) scale(${Math.round(pose.shadow[1] * 100) / 100},1)`;
  return out;
}

const SHADOW = group('shadow', '<ellipse class="f-shadow" rx="82" ry="8"/>');
const legArt = (key, two) => part(`shin${key}`, two ? `f-skin${key}` : `f-legs${key}`) + part(`sock${key}`, `f-sock${key}`) + part(`thigh${key}`, two ? `f-skin${key}` : `f-legs${key}`)
  + (two ? part(`short${key}`, `f-legs${key}`) : '') + group(`foot${key}`, shoe(key === 'F'));
const armArt = (key, hand) => part(`arm${key}`, `f-skin${key}`) + group(`hand${key}`, hand(key)) + part(`sleeve${key}`, `f-top${key}`);
const matArt = move => { const [x, w] = MAT[move], y = FLOOR[move] - 1; return `<rect class="f-mat-edge" x="${x}" y="${y}" width="${w}" height="10" rx="5"/><rect class="f-mat" x="${x}" y="${y}" width="${w}" height="6.500" rx="3"/>`; };

function sideArt(move) {
  const who = CAST[move], two = who === 'two', head = part('neck', 'f-skinF') + group('head', HEADS[who]);
  const hips = part('pelvis', 'f-legsN'), leg = legArt('N', two), shirt = part('torso', 'f-top');
  const tool = move === 'hinge' ? '' : dumbbell(), arm = armArt('N', tool ? fist : mitt);
  const farArm = armArt('F', move === 'squat' || move === 'press' ? fist : mitt);
  const back = SHADOW + legArt('F', two) + (move === 'press' ? dumbbell(true) : '') + farArm;
  if (two) return back + hips + leg + head + shirt + tool + arm;
  // In the squat the weight hangs between the knees, so the near leg passes in front of it.
  return back + head + shirt + hips + (move === 'squat' ? tool + arm + leg : leg + tool + arm) + (MAT[move] ? matArt(move) : '');
}

// Seated and facing us: breath lifts the ribs, then the shoulders and head follow.
function frontView(t) {
  const x = 170, y = FLOOR.breathe, body = PEOPLE.three, k = clamp(t, -.1, 1.1), out = {}, rise = 7 * k, wide = 4 * k;
  const side = (s, dx, py) => [x + s * dx, py];
  const contour = [[22, 262], [31, 250], [25 + wide * .5, 220 - rise * .3], [30 + wide, 192 - rise * .7], [35 + wide, 170 - rise], [15, 154 - rise]];
  out.torso = blob([...contour.map(([dx, py]) => side(-1, dx, py)), ...[...contour].reverse().map(([dx, py]) => side(1, dx, py))]);
  for (const [key, s] of [['N', 1], ['F', -1]]) {
    const hip = side(s, 20, y - 31), knee = side(s, 92, y - 24), ankle = side(s, -44, y - 14);
    const shoulder = side(s, 35 + wide * .7, 172 - rise), hand = side(s, 82, y - 45), elbow = side(s, 51 + wide, y - 66 - rise * .5);
    out[`thigh${key}`] = limb(hip, knee, 25, 17, 3, 3);
    out[`shin${key}`] = limb(knee, ankle, 17, 9, 2, 2);
    out[`foot${key}`] = `translate(${xy(ankle)}) scale(${-s},1) rotate(4)`;
    out[`arm${key}`] = limb(shoulder, elbow, 11, 9.5, 1, 1) + limb(elbow, hand, 9.5, 7.5, 1, 1);
    out[`hand${key}`] = `translate(${xy(hand)}) scale(${s},1) rotate(-66) scale(.95)`;
    out[`sleeve${key}`] = limb(shoulder, at(shoulder, elbow, .66), 14, 13, 1, 1, true);
  }
  out.pelvis = blob([side(-1, 30, 243), side(1, 30, 243), side(1, 40, 262), side(1, 24, 278), side(-1, 24, 278), side(-1, 40, 262)]);
  out.neck = limb([x, 158 - rise], [x, 128 - rise], 12, 11);
  out.head = place([x, 116 - rise * 1.3], 0);
  out.shadow = `translate(${x},${y + MAT_DEEP + 1}) scale(${n1(1.6 + k * .05)},1)`;
  return out;
}

// ---- drawing --------------------------------------------------------------
const solve = (move, t, kg) => move === 'breathe' ? frontView(t) : sideView(move, t, kg);
const frontArt = () => SHADOW + matArt('breathe') + part('neck', 'f-skinF') + part('torso', 'f-top') + part('pelvis', 'f-legsN')
  + part('thighF', 'f-legsN') + part('thighN', 'f-legsN') + group('footF', shoe(true)) + part('shinF', 'f-legsF') + group('footN', shoe(false)) + part('shinN', 'f-legsN f-edge')
  + armArt('N', () => mitt('N')) + armArt('F', () => mitt('N')).replace(/(f-(skin|top))F/g, '$1N') + group('head', HEADS.front);
const art = move => move === 'breathe' ? frontArt() : sideArt(move);

export function figure(move, {t = 0, kg = START_KG, className = ''} = {}) {
  const [w, h] = VIEW[move], values = solve(move, t, kg);
  const inside = art(move).replace(/@(\w+)@/g, (_, name) => values[name] ?? '');
  return `<svg class="fig fig-${move} fig-${CAST[move]}${className ? ` ${className}` : ''}" data-figure="${move}" data-t="${t}" data-kg="${kg}" viewBox="0 0 ${w} ${h}" aria-hidden="true" focusable="false">${inside}</svg>`;
}

// ---- movement -------------------------------------------------------------
const still = () => globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
const ease = u => (1 - Math.cos(Math.PI * u)) / 2;
// Drives past the end by a hair and settles, the way a strong rep finishes.
const drive = u => u < .72 ? 1.045 * ease(u / .72) : 1.045 - .045 * ease((u - .72) / .28);

export function mountFigure(svg) {
  const move = svg.dataset.figure, parts = [...svg.querySelectorAll('[data-p]')].map(node => [node, node.dataset.p, node.tagName === 'path' ? 'd' : 'transform', '']);
  let t = Number(svg.dataset.t) || 0, kg = Number(svg.dataset.kg) || START_KG, trail = t, speed = 0, swing = 0, goal = t, slip = 0, drift = 0, pace = 0;
  let frame = 0, last = 0, moving = null, sizing = null;

  function draw() {
    const values = solve(move, t, kg);
    values.lag = `rotate(${n1(clamp(swing, -14, 14))})`;
    for (const entry of parts) {
      const value = values[entry[1]];
      if (value !== undefined && value !== entry[3]) entry[0].setAttribute(entry[2], entry[3] = value);
    }
  }
  function tick(now) {
    const dt = Math.min(50, now - last || 16);
    last = now;
    if (moving) moving(now, dt);
    else if (slip) {
      // A critically damped pull back to the asked-for pose, starting at the speed it already had.
      const s = dt / 1000, w = 15, c = drift + w * slip, fade = Math.exp(-w * s);
      slip = (slip + c * s) * fade;
      drift = (drift - w * c * s) * fade;
      if (Math.abs(slip) < .003 && Math.abs(drift) < .05) slip = drift = 0;
      t = goal + slip;
    }
    if (sizing) sizing(now);
    // Hair trails the head on a small spring.
    pace = (t - trail) / dt * 1000;
    speed = mix(speed, pace, .4);
    trail = t;
    swing = mix(swing, -speed * 5, .16);
    if (!moving && Math.abs(speed) < .02 && Math.abs(swing) < .15) swing = speed = 0;
    draw();
    frame = moving || sizing || slip || swing || speed ? requestAnimationFrame(tick) : 0;
  }
  const wake = () => { if (!frame) { last = performance.now(); frame = requestAnimationFrame(tick); } };
  const cancel = () => { const done = moving?.done; moving = null; svg.classList.remove('is-blinking'); done?.(); };

  function play(steps) {
    cancel();
    slip = drift = 0;
    return new Promise(done => {
      let index = 0, begun = 0, from = t, push = clamp(pace, -5, 5);
      moving = (now, dt) => {
        begun ||= now - dt;
        let step = steps[index], u = (now - begun) / step.ms;
        while (u >= 1) {
          t = from = step.to; push = 0; begun += step.ms;
          if (!(step = steps[++index])) { cancel(); return; }
          u = (now - begun) / step.ms;
        }
        svg.classList.toggle('is-blinking', Boolean(step.blink));
        // The last term keeps whatever speed the figure already had, so an interruption never jumps.
        t = from + (step.to - from) * (step.ease ?? ease)(u) + push * step.ms / 1000 * u * (1 - u) ** 3;
      };
      moving.done = done;
      wake();
    });
  }

  return {
    pose(value) {
      const calm = still();
      // Scrolling during a rep takes over with a short glide; a walk only blends within its own stride.
      if (calm) slip = drift = 0;
      else if (moving) { slip = t - value; drift = pace; if (move === 'carry') slip -= Math.round(slip); }
      cancel();
      goal = value;
      t = goal + slip;
      if (calm) { trail = t; swing = speed = 0; }
      draw();
      if (!calm && (slip || Math.abs(t - trail) > .002)) wake();
    },
    setWeight(value) {
      const from = kg, to = Number(value);
      if (still()) { kg = to; sizing = null; draw(); return; }
      let begun = 0;
      sizing = now => {
        begun ||= now;
        const u = Math.min(1, (now - begun) / 380);
        kg = from + (to - from) * drive(u);
        if (u === 1) sizing = null;
      };
      wake();
    },
    rep({ms = move === 'breathe' ? 4200 : 900, count = 1} = {}) {
      if (still()) return Promise.resolve();
      if (move === 'carry') return play([{to: t + count, ms: ms * count, ease: u => mix(u, ease(u), .5)}]);
      // Lifting toward t = 1 (row, press) is the strong half; for squat and hinge it is the way back up.
      const lifts = move === 'row' || move === 'press', calm = move === 'breathe';
      const slow = {ms: ms * .46}, hold = ms * .08, strong = {ms: ms * .46, ease: calm ? ease : drive};
      const steps = [];
      for (let i = 0; i < count; i++) {
        steps.push({to: 1, ...(lifts ? strong : slow), ms: (lifts ? strong : slow).ms * (i ? 1 : clamp(1 - t, .3, 1))}, {to: 1, ms: hold, blink: true}, {to: 0, ...(lifts ? slow : strong)});
      }
      return play(steps);
    },
    stop() {
      cancel();
      cancelAnimationFrame(frame);
      frame = slip = drift = swing = speed = pace = 0; sizing = null; trail = t;
      draw();
    }
  };
}
