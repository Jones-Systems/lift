// node design/form-figure-engine/match/wreck.mjs [lift ...] : bends good movements on purpose and shows whether the score
// notices, and which limb it blames. First on the average athlete, which is right by definition, then on our figure through
// its own exercise settings.
import { fileURLToPath } from 'node:url';
import { EXERCISES, LIMBS, references, score } from './lib.mjs';

const RAD = Math.PI / 180, add = (a, b, k = 1) => a.map((x, i) => x + b[i] * k), size = (a) => Math.hypot(...a), unit = (a) => a.map((x) => x / (size(a) || 1)), dot = (a, b) => a.reduce((s, x, i) => s + x * b[i], 0);
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const turn = (v, axis, deg) => { const c = Math.cos(deg * RAD), s = Math.sin(deg * RAD), x = cross(axis, v), k = dot(axis, v) * (1 - c); return v.map((q, i) => q * c + x[i] * s + axis[i] * k); };
// Upper arm and forearm in metres. Only their ratio matters here.
const UPPER = 0.28, FORE = 0.26, reach = (L, s) => add(L.upperArm[s].map((x) => x * UPPER), L.forearm[s], FORE);
const arms = (L, change) => { const out = { ...L, upperArm: [...L.upperArm], forearm: [...L.forearm], hand: [...L.hand] }; for (const s of [0, 1]) if (L.upperArm[s] && L.forearm[s]) change(out, s, s ? -1 : 1); return out; };

/** Swings both elbows round the line from shoulder to hand, outward for a positive angle. The hands stay where they are. */
export const flare = (deg, when = () => 1) => (L, at) => arms(L, (o, s, side) => {
  const axis = unit(reach(L, s)), a = deg * when(at);
  const pick = [a, -a].map((d) => turn(L.upperArm[s], axis, d)), out = (pick[0][0] - pick[1][0]) * side * Math.sign(a || 1) >= 0 ? a : -a;
  o.upperArm[s] = turn(L.upperArm[s], axis, out); o.forearm[s] = turn(L.forearm[s], axis, out);
});
/** Moves each hand toward the middle by so many metres and lets the elbow follow in the plane it was in. */
export const narrow = (metres) => (L) => arms(L, (o, s, side) => {
  const was = reach(L, s), to = add(was, [-side, 0, 0], metres), far = Math.min(size(to), (UPPER + FORE) * 0.999), axis = unit(to);
  const along = (UPPER ** 2 - FORE ** 2 + far ** 2) / (2 * far), off = Math.sqrt(Math.max(0, UPPER ** 2 - along ** 2)), u = L.upperArm[s], bend = unit(add(u, axis, -dot(u, axis)));
  const elbow = add(axis.map((x) => x * along), bend, off);
  o.upperArm[s] = unit(elbow); o.forearm[s] = unit(add(axis.map((x) => x * far), elbow, -1));
});
/** Tips the trunk forward, and leaves the arms and legs as they were. */
export const tip = (deg) => (L) => ({ ...L, trunk: L.trunk.map((d) => d && turn(d, [1, 0, 0], deg)) });
/** Tips both forearms, and the hands with them, outward from the elbow. */
export const lean = (deg) => (L) => arms(L, (o, s, side) => { for (const n of ['forearm', 'hand']) if (L[n][s]) o[n][s] = turn(L[n][s], [0, 0, 1], side * deg * (L[n][s][1] < 0 ? 1 : -1)); });
/** Only between 35% and 65% of the way out. */
export const midway = ({ way, p }) => (way === 0 && p > 0.35 && p < 0.65 ? 1 : 0);

export const WRECKS = [
  ['elbows flared 25°', flare(25), ['upperArm', 'forearm']],
  ['elbows tucked 25°', flare(-25), ['upperArm', 'forearm']],
  ['hands 8 cm too narrow, each side', narrow(0.08), ['upperArm', 'forearm']],
  ['trunk tipped 15° forward', tip(15), ['trunk']],
  ['trunk tipped 15° back', tip(-15), ['trunk']],
  ['forearms leaning 15° out', lean(15), ['forearm', 'hand']],
  ['elbows swung 60° mid-rep only', flare(60, midway), ['upperArm', 'forearm']],
];
/** The same kind of harm done to our own figure through its exercise file, as a careless tuner might. */
const set = (id, change) => { const raw = structuredClone(EXERCISES[id]); change(raw); return raw; };
export const SETTINGS = [
  ['bench-press', 'grip narrowed to shoulder width', (e) => { e.hands.grip = 1.1; }, ['upperArm', 'forearm']],
  ['bent-over-row', 'trunk 15° more upright', (e) => { e.pose.pelvis -= 15; }, ['trunk']],
  ['back-squat', 'only half as deep', (e) => { e.pose.knee = [4, 62]; e.pose.pelvis = [8, 17]; }, ['thigh', 'shin']],
  ['romanian-deadlift', 'stands still', (e) => { for (const [k, v] of Object.entries(e.pose)) if (Array.isArray(v)) e.pose[k] = Array.isArray(v[0]) ? v.map(([depth]) => [depth, v[0][1]]) : v.map(() => v[0]); }, ['trunk', 'thigh', 'neck']],
];
export function resettle([lift, , change]) {
  const before = score(EXERCISES[lift]), after = score(set(lift, change));
  return { before, after, rise: after.total - before.total, worse: ranked(before, after) };
}
const ranked = (before, after) => Object.keys(LIMBS).map((n) => [n, (after.limbs[n] ?? 0) - (before.limbs[n] ?? 0)]).sort((a, b) => b[1] - a[1]);
/** The furthest any limb is turned by a wreck, in degrees. Swinging the elbow of a straight arm hardly moves it at all. */
function moved(lift, spoil) {
  let most = 0;
  const watch = (L, at) => { const out = spoil(L, at); for (const n of Object.keys(L)) L[n].forEach((d, s) => { if (d && out[n][s]) most = Math.max(most, Math.acos(Math.min(1, dot(d, out[n][s]))) / RAD); }); return out; };
  score(EXERCISES[lift], undefined, { ideal: true, spoil: watch });
  return most;
}
/** Total before and after, and the limbs in order of how much worse they got. */
export function wreck(lift, spoil, options = {}) {
  const before = score(EXERCISES[lift], undefined, options), after = score(EXERCISES[lift], undefined, { ...options, spoil });
  return { before, after, rise: after.total - before.total, worse: ranked(before, after), phase: after.phase.map((v, i) => v - before.phase[i]) };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const lifts = process.argv.length > 2 ? process.argv.slice(2) : references(); let missed = 0;
  console.log('The average athlete, spoiled on purpose. The score should rise, and blame the limb that was moved.\n');
  for (const lift of lifts) for (const [name, spoil, blame] of WRECKS) {
    const { before, after, rise, worse, phase } = wreck(lift, spoil, { ideal: true }), far = moved(lift, spoil), ok = rise > 0.3 && blame.includes(worse[0][0]), slight = far < 15;
    if (!ok && !slight) missed += 1;
    const peak = phase.indexOf(Math.max(...phase));
    console.log(`${ok ? 'caught' : slight ? 'slight' : 'MISSED'}  ${lift.padEnd(18)} ${name.padEnd(34)} limb turned ${far.toFixed(0).padStart(2)}°  ${before.total.toFixed(1).padStart(5)} -> ${after.total.toFixed(1).padStart(5)}   ${worse.slice(0, 2).map(([n, d]) => `${n} +${d.toFixed(1)}`).join(', ').padEnd(30)} most at ${peak < 10 ? `${peak * 10 + 5}% out` : `${(peak - 10) * 10 + 5}% back`} (+${Math.max(...phase).toFixed(1)})`);
  }
  console.log('\nOur own figure, made worse through its exercise file.\n');
  for (const [lift, name, change, blame] of SETTINGS.filter(([id]) => lifts.includes(id))) {
    const { before, after, rise, worse } = resettle([lift, name, change]), ok = rise > 0.3 && blame.includes(worse[0][0]);
    if (!ok) missed += 1;
    console.log(`${ok ? 'caught' : 'MISSED'}  ${lift.padEnd(18)} ${name.padEnd(34)} ${before.total.toFixed(1).padStart(5)} -> ${after.total.toFixed(1).padStart(5)}   ${worse.slice(0, 3).map(([n, d]) => `${n} +${d.toFixed(1)}`).join(', ')}`);
  }
  console.log(`\n"slight": the change turned no limb by as much as 15 degrees, because the arm is straight there.\n${missed ? `${missed} missed` : 'Every other one was caught and blamed on the right limb'}.`);
}
