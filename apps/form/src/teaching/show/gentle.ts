// The easier way of each lesson, for the person to do as well: sitting, one small movement at a time. They join the shared person's
// movements by name, like the lesson movements do.
import type { Clip, Pose } from '../../movements/figure/athlete/contract';
import { athlete, direction, foot, hold, offset, reach, shin, thigh, toeHeight, along } from '../../movements/figure/athlete/kinematics';
import { chairs } from '../../movements/figure/body/setup';
import { clips, stillPhase, swaps } from '../../movements/figure/clips';
import { ease, legOf, mix, type Side } from '../../movements/figure/poses';
import type { Show } from '../figure/clips';

const SEAT = 0.5, seat = { center: [-0.34, SEAT / 2, 0] as const, size: [0.46, SEAT, 0.5] as const };
const sole = direction(97), flat = Math.sqrt(foot ** 2 - (0.078 - toeHeight) ** 2);
/** Sitting tall with both feet down and the hands on the thighs. `leg` moves one of them. */
function sitting(lean: number, gaze: number, leg?: (side: Side, hip: readonly [number, number, number]) => ReturnType<typeof legOf> | null, /** How far one arm is lifted, if it is. */ arm?: (side: Side) => number | null): Pose {
  const pose = athlete([-0.3, SEAT + 0.135, 0], lean, (s, hip, shoulder) => {
    const mine = leg?.(s, hip) ?? legOf(hip, direction(95), [0.02, -0.9998, 0], sole), grip = offset(along(hip, direction(95), 0.25), 0, 0.085, s * 0.01);
    const up = arm?.(s) ?? null; if (up !== null) return { ...mine, ...reach(shoulder, direction(mix(168, 68, up), s * 6), direction(mix(150, 62, up), s * 4)) };
    return { ...mine, ...(Math.hypot(grip[0] - shoulder[0], grip[1] - shoulder[1], grip[2] - shoulder[2]) < 0.6 ? hold(shoulder, grip, [-0.6, -0.4, s]) : reach(shoulder, direction(150, s * 6), direction(110))) };
  }, gaze);
  pose.support = { center: [...seat.center], size: [...seat.size] }; return pose;
}
/** One foot slides back under the knee with its heel down. */
const footBack = (t: number, side: Side) => sitting(3, 6, (s, hip) => {
  if (s !== side) return null;
  const knee = along(hip, direction(95), thigh), back = mix(0.02, -0.235, t), ankle = along(knee, [back, -Math.sqrt(1 - back ** 2), 0], shin); return { knee, ankle, toe: [ankle[0] + flat, ankle[1] - (0.078 - toeHeight), ankle[2]] };
});
/** One knee slowly straightens. */
const kneeStraight = (t: number, side: Side) => sitting(1, 3, (s, hip) => (s === side ? legOf(hip, direction(mix(95, 92, t)), direction(mix(178, 102, t)), direction(mix(97, 28, t))) : null));
/** From sitting easily to sitting a little taller. */
const sitTall = (t: number) => sitting(mix(13, 0, t), mix(22, 1, t));
/** The chest tips forward from the hips, and comes back up. */
const tipForward = (t: number) => sitting(mix(1, 36, t), mix(2, 20, t));
/** One empty arm floats up in front. */
const armUp = (t: number, side: Side) => sitting(1, 2, undefined, (s) => (s === side ? t : null));

const OUT = 0.44, amount = (t: number) => (t < 0.5 ? ease(t, 0.03, 0.03 + OUT) : 1 - ease(t, 0.53, 0.53 + OUT));
const both = (ms: number, azimuth: number, sample: (t: number, side: Side) => Pose): Clip => ({ durationMs: ms, azimuth, span: 2, target: [-0.05, 0.74, 0], pose: (p) => { const t = (p - Math.floor(p)) * 2; return sample(amount(t % 1), t < 1 ? 1 : -1); } });
// The shared cast picks one of its six people by the length of a new name, so each lesson keeps its own person.
const named = (name: string, who: 'a' | 'b' | 'c' | 'd' | 'e' | 'f') => { let id = `show-${name}`; while (id.length % 6 !== 'abcdef'.indexOf(who)) id += '_'; return id as Show; };
export const gentle = { footBack: named('foot-back', 'f'), kneeStraight: named('knee', 'e'), sitTall: named('sit-tall', 'b'), tip: named('tip', 'c'), armUp: named('arm-up', 'a') };
export const gentleBoth = new Set<Show>([gentle.footBack, gentle.kneeStraight, gentle.armUp]);
let ready = false;
export function keepGentle() {
  if (ready) return; ready = true;
  clips[gentle.footBack] = both(7600, 16, footBack); clips[gentle.kneeStraight] = both(8000, 28, kneeStraight); clips[gentle.sitTall] = { durationMs: 5600, azimuth: 22, span: 2, target: [-0.05, 0.74, 0], pose: (p) => sitTall(amount(p - Math.floor(p))) };
  clips[gentle.tip] = { durationMs: 5600, azimuth: 18, span: 2, target: [-0.05, 0.74, 0], pose: (p) => tipForward(amount(p - Math.floor(p))) }; clips[gentle.armUp] = both(8000, 34, armUp);
  for (const id of Object.values(gentle)) { chairs.add(id); stillPhase[id] = gentleBoth.has(id) ? 0.25 : 0.47; if (gentleBoth.has(id)) swaps.add(id); }
}
