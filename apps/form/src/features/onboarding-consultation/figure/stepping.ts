// Movements that carry the body from two feet to one: marching, a supported stand on one leg, and a low step up and down.
// Feet stay where they are planted, the body's weight is kept above the foot that carries it, and knees and hips follow.
import type { Body, Side } from '../../shared/figure3d/body';
import { SIDES } from '../../shared/figure3d/body';
import { read, type Exercise } from '../../shared/figure3d/exercise';
import { add, clamp, unit, type Vec } from '../../shared/figure3d/math';
import { createClip, phaseAt, type Clip } from '../../shared/figure3d/motion';
import { at, centreOfMass, createGrasp, kneeDistance, solveArm, solveFoot, solveLeg, solveTrunk, type Bones, type FootContact } from '../../shared/figure3d/solve';
import { finish, hang, openHands, shoulderOf, sideOf } from './arms';
import { COUNTER, STEP } from './furniture';

const ease = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * t * (t * (6 * t - 15) + 10); };
/** The smaller of two heights, rounded where they cross. */
const lower = (a: number, b: number) => (a + b - Math.hypot(a - b, 0.006)) / 2;
const soft = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
type Stance = { feet: Record<Side, FootContact>; /** Where the weight belongs, left to right and front to back. */ over: [number, number]; /** Height of the hips. */ hips: (bones: Bones, x: number, z: number) => number };

/** Trunk and legs above two placed feet, with the hips moved until the whole body balances over `over`. */
function balance(body: Body, e: Exercise, d: number, s: Stance, arms: (bones: Bones) => void, guess: { x: number; z: number }): Bones {
  const trunk = { pelvisTilt: read(e.pose.pelvis, d), lumbar: read(e.pose.lumbar, d), neck: read(e.pose.neck, d) };
  let { x, z } = guess, bones: Bones = {};
  for (let i = 0; i < 12; i += 1) {
    const feet: Bones = {}, ankle = { L: solveFoot(body, feet, 'L', s.feet.L), R: solveFoot(body, feet, 'R', s.feet.R) };
    bones = solveTrunk(body, [x, 0, z], trunk); const y = s.hips(bones, x, z); bones = solveTrunk(body, [x, y, z], trunk); Object.assign(bones, feet);
    for (const S of SIDES) { const turnOut = s.feet[S].yaw * Math.PI / 180; solveLeg(body, bones, S, ankle[S], unit([Math.sin(turnOut), 0, Math.cos(turnOut)])); }
    arms(bones);
    const c = centreOfMass(body, bones), dx = s.over[0] - c[0], dz = s.over[1] - c[2]; if (Math.hypot(dx, dz) < 1e-5) break; x += dx * 1.1; z += dz * 1.1;
  }
  guess.x = x; guess.z = z; return bones;
}
/** Hip height at which a leg on `ankle` has its knee bent by `knee` degrees. */
function above(body: Body, bones: Bones, S: Side, ankle: Vec, knee: number): number {
  const hip = at(body, bones, 'pelvis', body.leg[S].hip), reach = kneeDistance(body, S, knee), dx = hip[0] - ankle[0], dz = hip[2] - ankle[2];
  return ankle[1] + Math.sqrt(Math.max(0.01, reach * reach - dx * dx - dz * dz)) - (hip[1] - bones.pelvis.p[1]);
}
/** An arm that hangs beside the body, `ahead` metres in front of the shoulder. */
function relaxed(body: Body, e: Exercise, bones: Bones, S: Side, d: number, ahead: number): void {
  const g = at(body, bones, 'thorax', body.rest['hum' + S]), k = sideOf(S);
  hang(body, bones, S, (drop) => ({ at: [g[0] + k * 0.085, g[1] - drop, g[2] + ahead], bar: [0, 0, -k], wristExtension: 6, bend: 16 }), shoulderOf(bones, e, S, d));
}

/**
 * Marching on the spot: the left knee comes up in the first half of the cycle, the right knee in the second, and each arm
 * swings with the opposite leg. The weight sways only as far as such a steady pace asks for, short of the standing foot.
 */
export function marching(body: Body, e: Exercise): Clip {
  const base = createClip(body, e), first = base.pose(0), toe = { L: first.bones.toeL.p, R: first.bones.toeR.p }, ankle = first.bones.footL.p, out = e.feet.toeOut, mid = (toe.L[2] + ankle[2]) / 2, side = (toe.L[0] + ankle[0]) / 2, guess = { x: 0, z: -0.05 };
  return { ...base, pose: (t) => {
    const turnOf = (S: Side) => (((t + (S === 'L' ? 0 : 0.5)) % 1) + 1) % 1 * 2, swing = Math.sin(2 * Math.PI * (t - 0.02)), step = (S: Side): FootContact & { up: number } => {
      // The heel peels off first, the toes follow, and on the way down the ball of the foot lands before the heel.
      const u = turnOf(S), k = sideOf(S); if (u >= 1) return { toe: toe[S], yaw: k * out, heelRaise: 0, up: 0 };
      const up = Math.sin(Math.PI * clamp((u - 0.1) / 0.8, 0, 1)) ** 2, peel = 24 * ease(0, 0.16, u) * (1 - ease(0.16, 0.42, u)) + 14 * ease(0.62, 0.86, u) * (1 - ease(0.86, 1, u));
      return { toe: add(toe[S], [-0.012 * k * up, 0.2 * up, 0.17 * up]), yaw: k * out, heelRaise: peel, hang: 16 * up, up };
    };
    const feet = { L: step('L'), R: step('R') }, on = { L: solveFoot(body, {}, 'L', feet.L), R: solveFoot(body, {}, 'R', feet.R) }, knee = read(e.pose.knee, 0), up = Math.max(feet.L.up, feet.R.up);
    const bones = balance(body, e, up, { feet, over: [-0.55 * side * swing, mid], hips: (b) => lower(above(body, b, 'L', on.L, knee), above(body, b, 'R', on.R, knee)) }, (b) => {
      for (const S of SIDES) {
        const k = sideOf(S), g = at(body, b, 'thorax', body.rest['hum' + S]), fore = -k * swing, bend = 24 + 10 * fore, ahead = 0.05 + 0.15 * fore, lean = Math.atan2(ahead, 0.5) + bend * 0.45 * Math.PI / 180;
        hang(body, b, S, (drop) => ({ at: [g[0] + k * 0.08, g[1] - drop, g[2] + ahead], bar: [0, -k * Math.sin(lean), -k * Math.cos(lean)], wristExtension: 6, bend }), shoulderOf(b, e, S, 0));
      }
    }, guess);
    openHands(body, bones);
    return finish(body, e, { ...first, bones, depth: up, phase: turnOf('L') % 1 < 0.5 ? 'lift' : 'lower', trunk: 0, props: { bar: null, bells: [], bench: null, fixedBar: null } });
  } };
}

/** The left leg stands, the right foot comes up, and the left hand rests on a counter all the while. */
export function onOneLeg(body: Body, e: Exercise): Clip {
  const base = createClip(body, e), first = base.pose(0), palm = createGrasp(body, 'palm'), toe = { L: first.bones.toeL.p, R: first.bones.toeR.p }, ankle = first.bones.footL.p, out = e.feet.toeOut, mid = (toe.L[2] + ankle[2]) / 2, guess = { x: 0, z: -0.05 };
  return { ...base, pose: (t) => {
    const { depth: d, phase } = phaseAt(e, t), go = ease(0, 0.6, d), up = ease(0.35, 1, d), peel = 16 * ease(0.05, 0.5, d);
    const bones = balance(body, e, d, {
      feet: { L: { toe: toe.L, yaw: out, heelRaise: 0 }, R: { toe: add(toe.R, [0.02 * up, 0.15 * up, -0.02 * up]), yaw: -out, heelRaise: peel, hang: 14 * up } },
      over: [lerp(0, (toe.L[0] + ankle[0]) / 2 - 0.012, go), mid], hips: (b) => above(body, b, 'L', ankle, read(e.pose.knee, d)),
    }, (b) => {
      relaxed(body, e, b, 'R', d, 0.02);
      solveArm(body, b, 'L', { at: [HAND[0], COUNTER, HAND[1]], bar: unit([1, 0, 0.12]), wristExtension: 0, hold: 'palm', flat: unit([-0.12, 0.14, -1]) }, shoulderOf(b, e, 'L', d));
    }, guess);
    openHands(body, bones); palm(bones, 'L', [1, 0, 0]);
    const p = finish(body, e, { ...first, bones, depth: d, phase, trunk: 0, props: { bar: null, bells: [], bench: null, fixedBar: null } }); return { ...p, midfoot: [toe.L[0], 0, mid] };
  } };
}
/** Where the hand rests, to the left and in front of the ankles, in metres. */
const HAND = [0.45, 0.17];

/** The left foot goes up first and comes down last. Played backwards it is the way down, right foot first. */
export function ontoStep(body: Body, e: Exercise): Clip {
  const base = createClip(body, e), first = base.pose(0), toe = { L: first.bones.toeL.p, R: first.bones.toeR.p }, ankle = { L: first.bones.footL.p, R: first.bones.footR.p }, out = e.feet.toeOut, H = STEP.height, F = STEP.on, guess = { x: 0, z: -0.05 };
  const mid = (toe.L[2] + ankle.L[2]) / 2, side = (toe.L[0] + ankle.L[0]) / 2 - 0.012, knee = read(e.pose.knee, 0), path = (from: Vec, u: number): Vec => add(from, [0, H * soft(0, 0.58, u) + 0.06 * Math.sin(Math.PI * u) ** 2, F * soft(0.14, 1, u)]);
  const stand = above(body, solveTrunk(body, [0, 0, -0.04], { pelvisTilt: read(e.pose.pelvis, 0), lumbar: 0, neck: 0 }), 'R', ankle.R, knee);
  return { ...base, pose: (t) => {
    const { depth: d, phase } = phaseAt(e, t), lead = soft(0.05, 0.34, d), trail = soft(0.44, 0.9, d), rise = ease(0.36, 0.96, d);
    const feet: Record<Side, FootContact> = { L: { toe: path(toe.L, lead), yaw: out, heelRaise: 0 }, R: { toe: path(toe.R, trail), yaw: -out, heelRaise: 50 * ease(0.26, 0.54, d) * (1 - ease(0.6, 0.84, d)), hang: 18 * ease(0.46, 0.62, d) * (1 - ease(0.68, 0.86, d)) } };
    const on = { L: solveFoot(body, {}, 'L', feet.L), R: solveFoot(body, {}, 'R', feet.R) };
    const bones = balance(body, e, d, {
      feet, over: [0.85 * side * (2 * ease(0.26, 0.6, d) - ease(0, 0.16, d) - ease(0.84, 1, d)), mid + F * ease(0.18, 0.64, d)],
      // The hips rise along one even line, and never higher than either leg can follow without locking.
      hips: (b) => lower(stand + H * rise, lower(above(body, b, 'L', on.L, 2), above(body, b, 'R', on.R, 2))),
    }, (b) => { const swing = 0.09 * Math.sin(Math.PI * d) ** 2; relaxed(body, e, b, 'L', d, 0.02 - swing); relaxed(body, e, b, 'R', d, 0.02 + swing); }, guess);
    openHands(body, bones);
    return finish(body, e, { ...first, bones, depth: d, phase, trunk: 0, props: { bar: null, bells: [], bench: null, fixedBar: null } });
  } };
}
