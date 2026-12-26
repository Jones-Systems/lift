// How every movement in the plan looks when it moves. The shared paper rig has clips for a bodyweight squat, a
// weighted hinge and a floor push-up; the rest are authored here as key poses for the same rig, so a movement is
// never shown with a figure doing something else.
import { compileClip, type ClipEase, type CompiledClip, type ExerciseClipData, type FigureMovement, type PlantedContact } from '../../shared/figure/clip';
import { exerciseClips } from '../../shared/figure/exercises';
import { JOINTS, type Joint, type RigAnchor } from '../../shared/figure/rig';
import type { Answers, Move } from '../model';

const SOURCE = 'Hand-authored by Form for this onboarding from each movement\'s coaching cues. Angles were worked out with two-link geometry '
  + 'so feet, seat and hands meet the chair, counter, bench or wall drawn with them, then checked against the rig\'s joint limits and floor contacts. '
  + 'No motion capture, video or third-party animation data.';
const FEET: PlantedContact[] = ['nearToe', 'nearHeel', 'farToe', 'farHeel'];
const TOES: PlantedContact[] = ['nearToe', 'farToe'];
/** Stepping movements: the stage keeps the lower foot on the ground instead (see MoveFigure). */
const NONE: PlantedContact[] = [];

/** Name, hold, travel to the next key, ease, then degrees in the rig's JOINTS order. */
type Key = readonly [id: string, holdMs: number, toNextMs: number, ease: ClipEase, angles: readonly number[]];

function clip(id: string, movement: FigureMovement, label: string, contact: RigAnchor, at: [number, number], planted: PlantedContact[], keys: readonly Key[]): ExerciseClipData {
  return {
    id, version: 1, movement, label, source: SOURCE, anchor: { contact, at }, planted, stillKey: keys[0][0],
    keys: keys.map(([name, holdMs, toNextMs, ease, angles]) => ({
      id: name, holdMs, toNextMs, ease, angles: Object.fromEntries(JOINTS.map((joint, i) => [joint, angles[i]])) as Record<Joint, number>,
    })),
  };
}

/** Raw clips, exported so tooling can validate them. */
export const gardenClipFiles = {
  'sit-to-stand': clip('sit-to-stand', 'stand', 'Sit to stand', 'nearAnkle', [132,220], FEET, [
    ['seated', 500, 650, 'inOut', [2, 0, 0, 28, 48, 8, 24, 52, 8, 82, 79, -1, 81.6, 86.3, 6.8]],
    ['lean', 60, 650, 'in', [40, 6, -22, 78, 18, 0, 72, 22, 0, 118.1, 76.4, -1.7, 117.8, 83.9, 6.1]],
    ['rise', 0, 600, 'out', [38, 4, -18, 74, 14, 0, 68, 18, 0, 93.2, 71.8, 16.6, 90.6, 75.7, 23.1]],
    ['tall', 650, 850, 'in', [0, 0, 0, 6, 8, 0, 0, 10, 0, 5.9, 10.7, 4.8, 1.1, 8.7, 7.7]],
    ['lower', 0, 850, 'out', [36, 4, -16, 72, 14, 0, 66, 18, 0, 93.2, 72.4, 15.1, 90.8, 76.6, 21.9]],
  ]),
  'sit-to-stand-held': clip('sit-to-stand-held', 'stand', 'Sit to stand with a weight', 'nearAnkle', [132,220], FEET, [
    ['seated', 500, 650, 'inOut', [2, 0, 0, -17.7, 132.1, 35.6, -24.1, 135.7, 38.4, 82, 79, -1, 81.6, 86.3, 6.8]],
    ['lean', 60, 650, 'in', [40, 4, -20, -17.7, 132.1, 35.6, -24.1, 135.7, 38.4, 118.1, 77.8, -0.4, 117.7, 85, 7.4]],
    ['rise', 0, 600, 'out', [37, 3, -16, -17.7, 132.1, 35.6, -24.1, 135.7, 38.4, 91.8, 72.6, 17.7, 89.1, 76.3, 24.3]],
    ['tall', 650, 850, 'in', [0, 0, 0, -17.7, 132.1, 35.6, -24.1, 135.7, 38.4, 5.9, 10.7, 4.8, 1.1, 8.7, 7.7]],
    ['lower', 0, 850, 'out', [35, 3, -14, -17.7, 132.1, 35.6, -24.1, 135.7, 38.4, 91.9, 73.2, 16.3, 89.3, 77.3, 23]],
  ]),
  'squat-held': clip('squat-held', 'squat', 'Goblet squat', 'nearAnkle', [118,220], FEET, [
    ['stand', 500, 900, 'in', [0, 0, 0, -17.7, 132.1, 35.6, -24.1, 135.7, 38.4, 7.6, 13, 5.4, 1.4, 10.8, 9.4]],
    ['descent', 0, 800, 'out', [20, 2, -8, -17.7, 132.1, 35.6, -24.1, 135.7, 38.4, 73.6, 75.5, 21.8, 69.2, 79.3, 30.2]],
    ['bottom', 300, 1100, 'inOut', [30, 2, -14, -17.7, 132.1, 35.6, -24.1, 135.7, 38.4, 120.4, 104.9, 14.5, 116.8, 112.3, 25.5]],
  ]),
  'hinge-hands': clip('hinge-hands', 'hinge', 'Hip hinge, hands on thighs', 'nearAnkle', [112,220], FEET, [
    ['stand', 500, 1100, 'inOut', [2, 0, 0, -15, 45.1, -22.1, -21.1, 45.7, -16.6, 11.6, 16.9, 7.3, 7.5, 16.3, 10.9]],
    ['hinge', 0, 700, 'out', [40, 0, -10, 1, 50.4, -5.5, -0.5, 41.8, 4.7, 68.4, 29.1, 0.8, 67.3, 35, 7.6]],
    ['back', 450, 1300, 'inOut', [62, 0, -20, 3.6, 76, -11.6, 1.3, 67.8, -1.1, 99.9, 32, -5.9, 100.3, 40.6, 2.3]],
  ]),
  'counter-push-up': clip('counter-push-up', 'push', 'Counter push-up', 'nearToe', [40,226], TOES, [
    ['top', 350, 450, 'in', [38, 0, -8, 75.4, 31.2, 13.4, 75.4, 31.2, 13.4, 0, 0, 0, 0, 0, 0]],
    ['going', 0, 450, 'linear', [42, 0, -8, 58.2, 74.1, -8.2, 58.2, 74.1, -8.2, 0, 0, 0, 0, 0, 0]],
    ['lower', 0, 450, 'out', [47, 0, -8, 47.2, 107.6, -25.8, 47.2, 107.6, -25.8, 0, 0, 0, 0, 0, 0]],
    ['low', 250, 400, 'in', [52.5, 0, -8, 41.7, 137.8, -45, 41.7, 137.8, -45, 0, 0, 0, 0, 0, 0]],
    ['press', 0, 400, 'linear', [47, 0, -8, 47.2, 107.6, -25.8, 47.2, 107.6, -25.8, 0, 0, 0, 0, 0, 0]],
    ['near', 0, 450, 'out', [41, 0, -8, 61.3, 65.8, -4.1, 61.3, 65.8, -4.1, 0, 0, 0, 0, 0, 0]],
  ]),
  'bench-push-up': clip('bench-push-up', 'push', 'Bench push-up', 'nearToe', [22,226], TOES, [
    ['top', 350, 450, 'in', [51.5, 0, -8, 70.8, 23.4, 39.4, 70.8, 23.4, 39.4, 0, 0, 0, 0, 0, 0]],
    ['going', 0, 450, 'linear', [54.5, 0, -8, 53.9, 61.4, 21.2, 53.9, 61.4, 21.2, 0, 0, 0, 0, 0, 0]],
    ['lower', 0, 450, 'out', [58.5, 0, -8, 41.1, 91.1, 8.2, 41.1, 91.1, 8.2, 0, 0, 0, 0, 0, 0]],
    ['low', 250, 400, 'in', [63, 0, -8, 29.8, 117.4, -2.2, 29.8, 117.4, -2.2, 0, 0, 0, 0, 0, 0]],
    ['press', 0, 400, 'linear', [58.5, 0, -8, 41.1, 91.1, 8.2, 41.1, 91.1, 8.2, 0, 0, 0, 0, 0, 0]],
    ['near', 0, 450, 'out', [54, 0, -8, 55.9, 56.8, 23.3, 55.9, 56.8, 23.3, 0, 0, 0, 0, 0, 0]],
  ]),
  'press': clip('press', 'press', 'Standing press', 'nearAnkle', [118,220], FEET, [
    ['shoulders', 450, 500, 'in', [0, 0, 0, 48, 136, 0, 42, 138, 0, 8.1, 12.7, 4.6, 2.5, 11.6, 9.1]],
    ['past', 0, 500, 'out', [0, -2, 0, 112, 92, 0, 106, 94, 0, 8.1, 12.7, 4.6, 2.5, 11.6, 9.1]],
    ['tall', 450, 650, 'in', [0, -2, -4, 172, 6, 0, 166, 8, 0, 8.1, 12.7, 4.6, 2.5, 11.6, 9.1]],
    ['return', 0, 700, 'out', [0, -1, 0, 110, 94, 0, 104, 96, 0, 8.1, 12.7, 4.6, 2.5, 11.6, 9.1]],
  ]),
  'row': clip('row', 'row', 'Bent-over row', 'nearAnkle', [114,220], FEET, [
    ['hang', 350, 650, 'inOut', [56, 2, -18, 60, 4, 0, 56, 6, 0, 92.2, 30.4, -5.8, 92.4, 41.1, 4.7]],
    ['pulled', 350, 500, 'in', [56, 0, -18, -14, 78, 0, -16, 78, 0, 92.2, 30.4, -5.8, 92.4, 41.1, 4.7]],
    ['lowering', 0, 600, 'out', [56, 1, -18, 26, 42, 0, 22, 44, 0, 92.2, 30.4, -5.8, 92.4, 41.1, 4.7]],
  ]),
  'band-row': clip('band-row', 'row', 'Band row', 'nearAnkle', [92,220], FEET, [
    ['reach', 350, 650, 'inOut', [0, 2, 0, 74, 8, 0, 70, 10, 0, 11.3, 15.3, 4, 3.6, 15.3, 11.7]],
    ['pulled', 400, 600, 'in', [0, -3, 0, -32, 100, 0, -34, 100, 0, 11.3, 15.3, 4, 3.6, 15.3, 11.7]],
    ['letting-go', 0, 650, 'out', [0, 0, 0, 26, 58, 0, 22, 60, 0, 11.3, 15.3, 4, 3.6, 15.3, 11.7]],
  ]),
  'squeeze': clip('squeeze', 'row', 'Shoulder blade squeeze', 'nearAnkle', [116,220], FEET, [
    ['ready', 400, 700, 'inOut', [0, 2, 0, 24, 92, 0, 20, 92, 0, 8.1, 12.7, 4.6, 2.5, 11.6, 9.1]],
    ['squeeze', 900, 500, 'in', [0, -6, 4, -36, 98, 0, -38, 98, 0, 8.1, 12.7, 4.6, 2.5, 11.6, 9.1]],
    ['release', 0, 500, 'out', [0, -1, 0, -4, 95, 0, -8, 95, 0, 8.1, 12.7, 4.6, 2.5, 11.6, 9.1]],
  ]),
  'calf-raise': clip('calf-raise', 'calf', 'Calf raise, one hand on a wall', 'nearToe', [128,226], TOES, [
    ['flat', 450, 450, 'in', [0, 0, 0, -4, 8, 0, 36.7, 70.4, 64.8, 1.8, 3.6, 1.9, -2, 3.6, 5.6]],
    ['rising', 0, 450, 'out', [1, 0, 0, -4, 8, 0, 26.3, 76.1, 70.5, 1.7, 3.6, -13.2, -2.1, 3.6, -9.4]],
    ['high', 500, 500, 'in', [1.7, 0, 0, -4, 8, 0, 16.8, 81.8, 75.2, 1.7, 3.6, -25.3, -2.1, 3.6, -21.6]],
    ['lowering', 0, 700, 'out', [0.8, 0, 0, -4, 8, 0, 27.7, 75.3, 69.8, 1.7, 3.6, -11.3, -2, 3.6, -7.5]],
  ]),
  'calf-raise-both': clip('calf-raise-both', 'calf', 'Calf raise, both hands on a wall', 'nearToe', [128,226], TOES, [
    ['flat', 450, 450, 'in', [0, 0, 0, 35, 65.5, 71.5, 36.7, 70.4, 64.8, 1.8, 3.6, 1.9, -2, 3.6, 5.6]],
    ['rising', 0, 450, 'out', [1, 0, 0, 25.3, 69.8, 77.8, 26.3, 76.1, 70.5, 1.7, 3.6, -13.2, -2.1, 3.6, -9.4]],
    ['high', 500, 500, 'in', [1.7, 0, 0, 16.4, 74.6, 82.7, 16.8, 81.8, 75.2, 1.7, 3.6, -25.3, -2.1, 3.6, -21.6]],
    ['lowering', 0, 700, 'out', [0.8, 0, 0, 26.6, 69.2, 77, 27.7, 75.3, 69.8, 1.7, 3.6, -11.3, -2, 3.6, -7.5]],
  ]),
  'march': clip('march', 'stand', 'Slow march', 'nearAnkle', [112,175], NONE, [
    ['tall', 150, 650, 'inOut', [0, 0, 0, 2, 14, 0, 38, 62, 0, 0, 0, 0, 0, 0, 0]],
    ['one-knee', 450, 600, 'inOut', [0, 0, 0, -16, 14, 0, 38, 62, 0, 82, 86, -2, 0, 0, 0]],
    ['down', 150, 650, 'inOut', [0, 0, 0, 2, 14, 0, 38, 62, 0, 0, 0, 0, -1, 0, -1]],
    ['other-knee', 450, 600, 'inOut', [0, 0, 0, 18, 14, 0, 38, 62, 0, 0, 0, 0, 82, 86, -2]],
  ]),
  'walk': clip('walk', 'stand', 'Tall walk', 'nearAnkle', [112,176], NONE, [
    ['step', 0, 320, 'linear', [2, 0, -2, -20, 14, 0, 20, 24, 0, 26, 4, -4, -16, 34, -12]],
    ['pass', 0, 300, 'linear', [2, 0, -2, 2, 15, 0, -2, 14, 0, 4, 8, 6, 20, 56, -2]],
    ['reach', 0, 300, 'linear', [2, 0, -2, 16, 22, 0, -16, 14, 0, -14, 6, 18, 31, 24, 2]],
    ['other-step', 0, 320, 'linear', [2, 0, -2, 22, 25, 0, -22, 14, 0, -16, 34, -12, 26, 4, -4]],
    ['other-pass', 0, 300, 'linear', [2, 0, -2, 2, 15, 0, -2, 14, 0, 20, 56, -2, 4, 8, 6]],
    ['other-reach', 0, 300, 'linear', [2, 0, -2, -16, 14, 0, 16, 22, 0, 31, 24, 2, -14, 6, 18]],
  ]),
  'carry': clip('carry', 'stand', 'Suitcase carry', 'nearAnkle', [112,176], NONE, [
    ['step', 0, 320, 'linear', [2, 0, -2, 2, 3, 0, 14, 21, 0, 26, 4, -4, -16, 34, -12]],
    ['pass', 0, 300, 'linear', [2, 0, -2, 2, 3, 0, -1.4, 14, 0, 4, 8, 6, 20, 56, -2]],
    ['reach', 0, 300, 'linear', [2, 0, -2, 2, 3, 0, -11.2, 14, 0, -14, 6, 18, 31, 24, 2]],
    ['other-step', 0, 320, 'linear', [2, 0, -2, 2, 3, 0, -15.399999999999999, 14, 0, -16, 34, -12, 26, 4, -4]],
    ['other-pass', 0, 300, 'linear', [2, 0, -2, 2, 3, 0, -1.4, 14, 0, 20, 56, -2, 4, 8, 6]],
    ['other-reach', 0, 300, 'linear', [2, 0, -2, 2, 3, 0, 11.2, 19.6, 0, 31, 24, 2, -14, 6, 18]],
  ]),
} as const satisfies Record<string, ExerciseClipData>;
type OwnClip = keyof typeof gardenClipFiles;

const compiled = new Map<OwnClip, CompiledClip>();
function own(id: OwnClip): CompiledClip {
  const ready = compiled.get(id) ?? compileClip(gardenClipFiles[id]);
  compiled.set(id, ready);
  return ready;
}

/** What is drawn with the figure, always lined up with where its hands, feet or seat really are. */
export type Prop = 'none' | 'chair' | 'counter' | 'low-bench' | 'wall' | 'worktop' | 'post' | 'park-seat' | 'park-bench' | 'tree' | 'fence';
/** Outdoors the same support is something you would really find there, at the same height. */
const OUTSIDE: Partial<Record<Prop, Prop>> = { chair: 'park-seat', 'low-bench': 'park-bench', wall: 'tree', worktop: 'fence' };
/** `both`: one weight in each hand. `shared`: a single weight in both hands. */
export type Held = 'none' | 'chest' | 'both' | 'shared' | 'side' | 'band';
export type Tool = 'dumbbell' | 'kettlebell';

export type GardenFigure = Readonly<{
  clip: CompiledClip;
  prop: Prop;
  held: Held;
  tool: Tool;
  /** Drawn on grass rather than on a floor. */
  outside: boolean;
  /** Steps on the spot: the figure is moved so its lower foot stays on the ground. */
  steps: boolean;
  /** Key poses that show the start and the finish, for people who prefer no motion. */
  start: number;
  finish: number;
}>;

/** Dumbbells come in pairs; someone with only a kettlebell has one. */
export const toolFor = (answers: Answers): Tool => (answers.place === 'gym' || answers.kit.includes('dumbbells') ? 'dumbbell' : 'kettlebell');

export function figureFor(move: Move, answers: Answers): GardenFigure {
  const load = move.sets[0]?.load ?? 'Bodyweight';
  const loaded = load !== 'Bodyweight';
  const tool = toolFor(answers);
  const hands: Held = tool === 'dumbbell' ? 'both' : 'shared';
  const outside = answers.place === 'outdoors';
  const show = (id: CompiledClip, prop: Prop = 'none', held: Held = 'none', finish = 1, steps = false): GardenFigure => ({ clip: id, prop: (outside && OUTSIDE[prop]) || prop, held, tool, outside, steps, start: 0, finish });
  switch (move.figure) {
    case 'sit-to-stand': return loaded ? show(own('sit-to-stand-held'), 'chair', 'chest', 3) : show(own('sit-to-stand'), 'chair', 'none', 3);
    case 'squat': return loaded ? show(own('squat-held'), 'none', 'chest', 2) : show(exerciseClips.squat, 'none', 'none', 2);
    case 'hinge': return loaded ? show(exerciseClips['romanian-deadlift'], 'none', hands, 2) : show(own('hinge-hands'), 'none', 'none', 2);
    case 'counter-push-up': return show(own('counter-push-up'), 'counter', 'none', 3);
    case 'bench-push-up': return show(own('bench-push-up'), 'low-bench', 'none', 3);
    case 'push-up': return show(exerciseClips['push-up'], 'none', 'none', 3);
    case 'press': return show(own('press'), 'none', hands, 2);
    case 'row': return show(own('row'), 'none', hands, 1);
    case 'band-row': return show(own('band-row'), 'post', 'band', 1);
    case 'squeeze': return show(own('squeeze'), 'none', 'none', 1);
    case 'calf-raise': return show(own(move.eased ? 'calf-raise-both' : 'calf-raise'), 'wall', 'none', 2);
    case 'march': return show(own('march'), 'worktop', 'none', 1, true);
    default: return loaded ? show(own('carry'), 'none', 'side', 3, true) : show(own('walk'), 'none', 'none', 3, true);
  }
}

/** Where in the loop a key pose is held, from 0 to 1. */
export function phaseOf(source: CompiledClip, key: number): number {
  let at = 0;
  for (let i = 0; i < key; i += 1) at += source.holds[i] + source.travels[i];
  return Math.min(0.9999, (at + 0.01) / source.cycleMs);
}
