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
// Added for the starter week. A separate list with its own digest: the rows above are stored in saved databases.
const weeklyRows = ([
  ['starter-db-shoulder-press', 'Dumbbell shoulder press', 'Each dumbbell', 'Stand tall, brace your stomach and press from your shoulders to overhead without leaning back.'],
  ['starter-db-split-squat', 'Dumbbell split squat', 'Each dumbbell; each side', 'Start with no weight and a hand on a wall. Take a long step and lower your back knee only as far as is comfortable.'],
  ['starter-db-wide-row', 'Dumbbell wide row', 'Each dumbbell', 'Lean forward with a flat back and pull your elbows out wide towards the ceiling.'],
  ['starter-pulldown', 'Lat pulldown machine', 'Machine setting', 'Pull the bar to your upper chest without leaning far back. If there is no pulldown, use the row machine.'],
  ['starter-shoulder-press', 'Shoulder press machine', 'Machine setting', 'Set the handles level with your shoulders and press up without arching your back.'],
  ['starter-leg-extension', 'Leg extension machine', 'Machine setting', 'Line up your knees with the machine\'s pivot, straighten your legs smoothly and lower slowly.'],
  ['starter-band-overhead', 'Band overhead press', 'Band', 'Stand on the band and press your hands from your shoulders to overhead.'],
  ['starter-band-pulldown', 'No-anchor band pull-down', 'Band', 'Hold the band wide overhead, then pull it apart and down to your upper chest.'],
  ['starter-split-squat', 'Split squat', 'Bodyweight; each side', 'Hold a wall if you need it. Take a long step and lower your back knee only as far as is comfortable.'],
  ['starter-prone-pull', 'Face-down pull', 'Bodyweight', 'Lie face down, lift your chest a little and draw your elbows to your ribs. A band or dumbbell row trains this better if you can get one.'],
  ['starter-dead-bug', 'Dead bug', 'Bodyweight; each side', 'Lie on your back, press your lower back down and slowly reach one arm and the opposite leg away.'],
  ['starter-barbell-deadlift', 'Barbell deadlift', 'Whole bar', 'Stand with the bar over the middle of your feet, keep your back flat and push the floor away. Raise the bar on blocks if you cannot reach it with a flat back.'],
  ['starter-single-leg-bridge', 'Single-leg glute bridge', 'Bodyweight; each side', 'Lie on your back with one foot flat and lift your hips without letting them tilt. Use both feet if that is too hard.'],
  ['starter-pike-push-up', 'Pike push-up', 'Bodyweight', 'From a push-up position, lift your hips high and lower your head towards the floor between your hands. Do ordinary push-ups if that is too hard.'],
  ['starter-db-side-raise', 'Dumbbell side raise', 'Each dumbbell', 'Raise your arms out to shoulder height with soft elbows and lower slowly.'],
  ['starter-db-curl', 'Dumbbell curl', 'Each dumbbell', 'Keep your elbows by your sides and lower slowly.'],
  ['starter-db-triceps', 'Dumbbell triceps extension', 'One dumbbell', 'Hold one dumbbell overhead in both hands and bend only at the elbows.'],
  ['starter-band-curl', 'Band curl', 'Band', 'Stand on the band, keep your elbows by your sides and lower slowly.'],
] as const).map(([id, name, loadLabel, cue]) => ({ id, name, loadLabel, cue }));
type BuiltInRow = { id: string; name: string; loadLabel: string; cue: string };
const builtInRows = (rows: readonly BuiltInRow[], variant: string): Exercise[] => {
  const provenance = {
    source: 'services/api/src/catalog.ts', variant,
    // A content digest: these rows were written here, not taken from the retained source above.
    revision: createHash('sha1').update(JSON.stringify(rows)).digest('hex'),
    qualification: 'General fitness instructions; not clinical guidance',
  };
  return rows.map(({ id, name, loadLabel, cue }) => ({
    id, name, loadLabel, retired: false, provenance: { ...provenance, sourceItemId: id },
    requiredConstraints: [{ id: 'comfortable-range', text: 'Use a controlled range you can perform comfortably.', required: true }],
    cues: [{ id: 'how-to', text: cue, required: false }],
  }));
};
export const starterSeed: Exercise[] = builtInRows(starterRows, 'starter/v1');
export const weeklySeed: Exercise[] = builtInRows(weeklyRows, 'starter/v2');
export const exerciseSeed: readonly Exercise[] = [...catalogSeed, ...starterSeed, ...weeklySeed];
const builtIn = new Set(exerciseSeed.map(exercise => exercise.id));
/** Every built-in exercise is strength or balance work, so activity history records each as resistance. */
export const builtInExerciseKind = (id: string): 'resistance' | null => builtIn.has(id) ? 'resistance' : null;
