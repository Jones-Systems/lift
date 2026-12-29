// One name for each muscle, the same in every light, and which parts of the figure each name lights.
import type { Basis } from '../../muscle/timing';

export const NAMES: Record<string, string> = {
  quads: 'Quads', gluteMax: 'Glutes', adductors: 'Inner thighs', erectors: 'Lower back', lats: 'Lats', trapMid: 'Middle traps', rhomboids: 'Rhomboids', deltRear: 'Rear shoulders', biceps: 'Biceps', trapLower: 'Lower traps', pecs: 'Chest', triceps: 'Triceps',
  deltFront: 'Front shoulders', serratus: 'Serratus', calves: 'Calves', hams: 'Hamstrings', deltSide: 'Side shoulders', trapUpper: 'Upper traps', gluteMed: 'Side glutes', cuff: 'Rotator cuff', forearm: 'Forearms',
};
/** The names of data.ts, as parts of the figure. The last three cover more than one muscle. */
export const PARTS: Record<string, string[]> = { ...Object.fromEntries(Object.entries(NAMES).map(([part, name]) => [name, [part]])), Shoulders: ['deltFront', 'deltSide'], 'Middle back': ['trapMid', 'rhomboids'], 'Upper back': ['trapUpper', 'trapLower'] };
/** What a curve rests on, in plain words. */
export const BASIS: Record<Basis, string> = { measured: 'Measured on people', calculated: 'Calculated from the movement', estimated: 'Our estimate' };
/** Where it is, for anyone who does not know the name. */
export const PLACE: Record<string, string> = {
  quads: 'the front of your thighs', gluteMax: 'your seat', adductors: 'the inside of your thighs', erectors: 'either side of your lower spine', lats: 'the broad sides of your back', trapMid: 'between your shoulder blades', rhomboids: 'between your shoulder blades', deltRear: 'the back of your shoulders', biceps: 'the front of your upper arms',
  trapLower: 'below your shoulder blades', pecs: 'your chest', triceps: 'the back of your upper arms', deltFront: 'the front of your shoulders', serratus: 'the side of your ribs', calves: 'the back of your lower legs', hams: 'the back of your thighs', deltSide: 'the outside of your shoulders', trapUpper: 'from your neck to your shoulders', gluteMed: 'the outside of your hips', cuff: 'deep in your shoulders', forearm: 'your forearms',
};
