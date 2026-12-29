// Muscles in plain words, and which parts of the figure each word lights.
export const NAMES: Record<string, string> = {
  quads: 'Quads', gluteMax: 'Glutes', adductors: 'Inner thighs', erectors: 'Lower back', lats: 'Lats', trapMid: 'Middle back', rhomboids: 'Between the blades', deltRear: 'Rear shoulders', biceps: 'Biceps', trapLower: 'Lower traps', pecs: 'Chest', triceps: 'Triceps',
  deltFront: 'Front shoulders', serratus: 'Side ribs', calves: 'Calves', hams: 'Hamstrings', deltSide: 'Side shoulders', trapUpper: 'Upper traps', gluteMed: 'Side glutes', cuff: 'Rotator cuff', forearm: 'Forearms',
};
/** The words of data.ts, as parts of the figure. */
export const PARTS: Record<string, string[]> = {
  Quads: ['quads'], Glutes: ['gluteMax'], 'Inner thighs': ['adductors'], 'Lower back': ['erectors'], Lats: ['lats'], 'Middle back': ['trapMid', 'rhomboids'], 'Rear shoulders': ['deltRear'], Biceps: ['biceps'], Chest: ['pecs'], Triceps: ['triceps'], 'Front shoulders': ['deltFront'],
  Serratus: ['serratus'], Calves: ['calves'], Hamstrings: ['hams'], Shoulders: ['deltFront', 'deltSide'], 'Side shoulders': ['deltSide'], 'Upper back': ['trapUpper', 'trapLower'], 'Lower traps': ['trapLower'], 'Side glutes': ['gluteMed'], Forearms: ['forearm'],
};
/** Where it is, for anyone who does not know the name. */
export const PLACE: Record<string, string> = {
  quads: 'the front of your thighs', gluteMax: 'your seat', adductors: 'the inside of your thighs', erectors: 'either side of your lower spine', lats: 'the broad sides of your back', trapMid: 'between your shoulder blades', rhomboids: 'between your shoulder blades', deltRear: 'the back of your shoulders', biceps: 'the front of your upper arms',
  trapLower: 'below your shoulder blades', pecs: 'your chest', triceps: 'the back of your upper arms', deltFront: 'the front of your shoulders', serratus: 'the side of your ribs', calves: 'the back of your lower legs', hams: 'the back of your thighs', deltSide: 'the outside of your shoulders', trapUpper: 'from your neck to your shoulders', gluteMed: 'the outside of your hips', cuff: 'deep in your shoulders', forearm: 'your forearms',
};
