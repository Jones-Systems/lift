import { createHash } from 'node:crypto';

// Names/IDs only are imported; historical fixture history and clinical claims are excluded.
const provenance = {
  source: 'apps/form/src/variants/a/generatedfixtures.ts',
  variant: 'a/v2 Open Mat',
  revision: '9d3523697a0d1348c7a68e2178f4d1ec0d7813f0',
  qualification: 'Open Mat retained general-fitness names; not clinical guidance',
};
export const catalogSeed = [
  ['goblet-squat', 'Goblet squat', 'One dumbbell', 'squat'],
  ['floor-press', 'Dumbbell floor press', 'Each dumbbell', 'press'],
  ['supported-row', 'One-arm dumbbell row', 'Each side; one dumbbell', 'row'],
  ['dumbbell-hinge', 'Dumbbell Romanian deadlift', 'Each dumbbell', 'hinge'],
  ['calf-raise', 'Standing calf raise', 'Bodyweight; added weight', 'calf'],
].map(([id, name, loadLabel, sourceItemId]) => ({
  id: id!, name: name!, loadLabel: loadLabel!, retired: false, provenance: { ...provenance, sourceItemId },
  requiredConstraints: [{ id: 'comfortable-range', text: 'Use a controlled range you can perform comfortably.', required: true }],
  cues: [
    { id: 'controlled-tempo', text: 'Move with control.', required: false },
    { id: 'steady-setup', text: 'Pause to check your setup between sets.', required: false },
  ],
}));
export type Exercise = typeof catalogSeed[number];

// Exercises added for the starter plan. The rows above are pinned by saved databases and by reviewed native
// registrations, so these stay in a separate list. Changing a published row needs a migration.
const starterRows = ([
  ['starter-squat', 'Bodyweight squat', 'Bodyweight', 'Sit back and down as far as is comfortable, then stand tall. To make it easier, sit down to a sturdy chair and stand up again.'],
  ['starter-push-up', 'Push-up', 'Bodyweight', 'Start with your hands on a wall. When that is easy, do them from your knees on the floor, then from your toes.'],
  ['starter-glute-bridge', 'Glute bridge', 'Bodyweight', 'Lie on your back with knees bent and feet flat. Lift your hips, pause for a second, then lower slowly.'],
  ['starter-bird-dog', 'Bird dog', 'Bodyweight; each side', 'On hands and knees, reach one arm forward and the opposite leg back without twisting. Swap sides.'],
  ['starter-march', 'Slow standing march', 'Bodyweight; each side', 'Stand beside a wall or worktop with a hand ready. Lift one knee, balance for two seconds, then swap legs.'],
  ['starter-band-squat', 'Band squat', 'Band', 'Stand on the band and hold the ends at your shoulders. Check the band for tears first.'],
  ['starter-band-press', 'Band chest press', 'Band', 'Pass the band around your upper back and press both hands forward.'],
  ['starter-band-row', 'Seated band row', 'Band', 'Sit with legs out, loop the band securely around both feet and pull your elbows back.'],
  ['starter-band-hinge', 'Band Romanian deadlift', 'Band', 'Stand on the band, push your hips back with a flat back, then stand tall.'],
  ['starter-barbell-hinge', 'Barbell Romanian deadlift', 'Whole bar', 'Push your hips back with a flat back and the bar close to your legs, then stand tall.'],
  ['starter-barbell-row', 'Barbell bent-over row', 'Whole bar', 'Lean forward with a flat back and pull the bar to your lower ribs.'],
  ['starter-leg-press', 'Leg press machine', 'Machine setting', 'Set the seat so your lower back stays against the pad. Do not lock your knees hard.'],
  ['starter-chest-press', 'Chest press machine', 'Machine setting', 'Set the handles level with the middle of your chest.'],
  ['starter-machine-row', 'Seated row machine', 'Machine setting', 'Sit tall and pull your elbows back without leaning.'],
  ['starter-leg-curl', 'Leg curl machine', 'Machine setting', 'Line up your knees with the machine\'s pivot and lower the weight slowly.'],
] as const).map(([id, name, loadLabel, cue]) => ({ id, name, loadLabel, cue }));
const starterProvenance = {
  source: 'services/api/src/catalog.ts', variant: 'starter/v1',
  // A content digest: these rows were written here, not taken from the retained source above.
  revision: createHash('sha1').update(JSON.stringify(starterRows)).digest('hex'),
  qualification: 'General fitness instructions; not clinical guidance',
};
export const starterSeed: Exercise[] = starterRows.map(({ id, name, loadLabel, cue }) => ({
  id, name, loadLabel, retired: false, provenance: { ...starterProvenance, sourceItemId: id },
  requiredConstraints: [{ id: 'comfortable-range', text: 'Use a controlled range you can perform comfortably.', required: true }],
  cues: [{ id: 'how-to', text: cue, required: false }],
}));
export const exerciseSeed: readonly Exercise[] = [...catalogSeed, ...starterSeed];
const builtIn = new Set(exerciseSeed.map(exercise => exercise.id));
/** Every built-in exercise is strength or balance work, so activity history records each as resistance. */
export const builtInExerciseKind = (id: string): 'resistance' | null => builtIn.has(id) ? 'resistance' : null;
