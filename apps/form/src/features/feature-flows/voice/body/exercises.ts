// The movements this person can do. Four are the engine's own files; the others are made from them, so every angle has
// the same origin. The engine checks each one when it loads.
import bentOverRow from '../../../shared/figure3d/exercises/bent-over-row.json';
import calfRaise from '../../../shared/figure3d/exercises/calf-raise.json';
import pushUp from '../../../shared/figure3d/exercises/push-up.json';
import romanianDeadlift from '../../../shared/figure3d/exercises/romanian-deadlift.json';
import squat from '../../../shared/figure3d/exercises/back-squat.json';
import type { PersonMove } from './moves';

/** How far apart the feet stand, in widths of the hips, and how far the toes turn out, in degrees. */
const stance = (hips: number, toeOut: number) => ({ width: hips, toeOut });

const dumbbellSquat = {
  ...squat, id: 'dumbbell-squat', name: 'Dumbbell squat',
  root: { mode: 'stand', over: 'balance' }, hands: { mode: 'sides' }, load: { kind: 'dumbbells', share: 0.3 },
  tempo: { first: 'lower', start: 0.6, out: 2, end: 0.25, back: 1.7 },
  // Feet under the hips, so the weights pass outside the thighs.
  feet: stance(1.15, 7),
  pose: { knee: [6, 100], pelvis: [3, 29], lumbar: [0, 12], neck: [-3, -30], retract: 6 },
  elbows: [[0.3, 0, -1], [0.3, 0, -1]],
  cues: ['Weights hang straight down', 'Knees travel in line with the toes', 'Whole foot stays flat'], targets: {}, sources: [],
};
const bodyweightSquat = {
  ...dumbbellSquat, id: 'bodyweight-squat', name: 'Bodyweight squat',
  feet: stance(1.5, 14),
  hands: { mode: 'free', elevation: [[0, 10], [0.4, 62], [1, 122]], plane: [[0, 50], [0.4, 84], [1, 88]], bend: [[0, 14], [1, 8]], pronation: 110 }, load: { kind: 'none', share: 0 },
  pose: { knee: [6, 108], pelvis: [3, 24], lumbar: [0, 14], neck: [-3, -26], retract: [4, -8] },
  cues: ['Reach forward as you sit back', 'Knees travel in line with the toes', 'Whole foot stays flat'],
};
const hipHinge = {
  ...romanianDeadlift, id: 'hip-hinge', name: 'Hip hinge',
  hands: { mode: 'free', elevation: [[0, 9], [1, 54]], plane: [[0, 44], [1, 88]], bend: [[0, 14], [1, 12]], pronation: [95, 100] }, load: { kind: 'none', share: 0 },
  cues: ['Send the hips back', 'Knees stay soft', 'The back keeps one shape'], targets: {}, sources: [],
};
const plainCalfRaise = { ...calfRaise, load: { kind: 'none', share: 0 } };

/** Nobody stands like a statue: over seven seconds the weight settles and the arms swing by a finger's width. */
const standing = {
  id: 'standing', version: 2, name: 'Standing', group: 'Rest',
  root: { mode: 'stand', over: 'balance' }, hands: { mode: 'free', elevation: [9, 11], plane: [30, 44], bend: [16, 20], pronation: [92, 96] }, load: { kind: 'none', share: 0 },
  tempo: { first: 'lower', start: 0.4, out: 3.4, end: 0.4, back: 3.4 }, feet: stance(1.15, 10),
  pose: { knee: [4, 6], pelvis: [3, 4], lumbar: [0, 1], neck: [-3, 0], retract: [4, 6] },
  muscles: { primary: ['quads'], secondary: [], stabilizer: [] }, cues: ['Breathe easily'], targets: {}, sources: [],
};

export const PERSON_FILES: Readonly<Record<PersonMove | 'standing', unknown>> = {
  'dumbbell-squat': dumbbellSquat, 'push-up': pushUp, 'romanian-deadlift': romanianDeadlift, 'bent-over-row': bentOverRow,
  'hip-hinge': hipHinge, 'calf-raise': plainCalfRaise, 'bodyweight-squat': bodyweightSquat, standing,
};
