// The starter week: one to four workouts chosen from onboarding answers by fixed rules.
// General fitness defaults, not individual load assessment or clinical advice.
export type WeekAnswers = Readonly<{
  goals: readonly string[]; background: 'new' | 'returning' | 'regular' | null; equipment: readonly string[];
  minutes: number; days: number;
}>;
export type WeekItem = { exerciseId: string; setTarget: number; repMin: number; repMax: number };
export type WeekWorkout = { name: string; minutes: number; items: WeekItem[] };
type Kit = 'dumbbells' | 'machines' | 'barbell' | 'bands' | 'bodyweight';
type Choice = readonly [Kit, string];

const setupMinutes = 5, setMinutes = 3, repMin = 8, repMax = 12;
const m = 'machines', d = 'dumbbells', k = 'barbell', b = 'bands', w = 'bodyweight';
// Best choice first. Nobody is asked about a rack, bench or bar to hang from, so nothing here needs one.
const slots = {
  squat: [[m, 'starter-leg-press'], [d, 'goblet-squat'], [b, 'starter-band-squat'], [w, 'starter-squat']],
  lunge: [[d, 'starter-db-split-squat'], [m, 'starter-leg-extension'], [w, 'starter-split-squat']],
  hinge: [[d, 'dumbbell-hinge'], [m, 'starter-leg-curl'], [k, 'starter-barbell-hinge'], [b, 'starter-band-hinge'], [w, 'starter-glute-bridge']],
  glute: [[m, 'starter-leg-curl'], [w, 'starter-glute-bridge']],
  press: [[m, 'starter-chest-press'], [d, 'floor-press'], [b, 'starter-band-press'], [w, 'starter-push-up']],
  press2: [[d, 'floor-press'], [m, 'starter-chest-press'], [w, 'starter-push-up']],
  overhead: [[m, 'starter-shoulder-press'], [d, 'starter-db-shoulder-press'], [b, 'starter-band-overhead'], [w, 'starter-push-up']],
  row: [[m, 'starter-machine-row'], [d, 'supported-row'], [k, 'starter-barbell-row'], [b, 'starter-band-row'], [w, 'starter-prone-pull']],
  pull: [[m, 'starter-pulldown'], [b, 'starter-band-pulldown'], [d, 'starter-db-wide-row'], [k, 'starter-barbell-row'], [w, 'starter-prone-pull']],
  trunk: [[w, 'starter-dead-bug']], trunk2: [[w, 'starter-bird-dog']], calf: [[w, 'calf-raise']], balance: [[w, 'starter-march']],
  side: [[d, 'starter-db-side-raise']], biceps: [[d, 'starter-db-curl'], [b, 'starter-band-curl']], triceps: [[d, 'starter-db-triceps']],
} as const satisfies Record<string, readonly Choice[]>;
type Slot = keyof typeof slots;
const accessory = new Set<Slot>(['side', 'biceps', 'triceps']);
const layouts: Record<string, readonly Slot[]> = {
  gentleA: ['squat', 'press', 'row', 'balance', 'hinge', 'trunk'],
  gentleB: ['hinge', 'overhead', 'pull', 'balance', 'lunge', 'calf'],
  fullA: ['squat', 'press', 'row', 'hinge', 'trunk', 'side'],
  fullB: ['hinge', 'overhead', 'pull', 'lunge', 'press2', 'trunk2'],
  fullC: ['lunge', 'row', 'press2', 'hinge', 'calf', 'trunk'],
  // Few sessions a week and new to this: the same main lifts each time, for more practice and quicker weight choices.
  repeatB: ['hinge', 'press', 'row', 'squat', 'overhead', 'trunk2'],
  gentleRepeatB: ['hinge', 'press', 'row', 'balance', 'squat', 'calf'],
  upperA: ['press', 'row', 'overhead', 'pull', 'triceps', 'biceps'],
  lowerA: ['squat', 'hinge', 'trunk', 'lunge', 'calf', 'glute'],
  upperB: ['pull', 'press2', 'row', 'overhead', 'side', 'biceps'],
  lowerB: ['hinge', 'squat', 'calf', 'lunge', 'trunk2', 'glute'],
};
function choices(slot: Slot, regular: boolean, trained: boolean, floorDay: boolean): readonly Choice[] {
  const base: readonly Choice[] = slots[slot];
  if (!trained) return base;
  if (slot === 'hinge') return [...(regular ? [[k, floorDay ? 'starter-barbell-deadlift' : 'starter-barbell-hinge'] as Choice] : []),
    ...base.filter(([kit]) => kit !== w), [w, 'starter-single-leg-bridge']];
  if (slot === 'glute') return [[m, 'starter-leg-curl'], [w, 'starter-single-leg-bridge']];
  if (slot === 'overhead' && regular) return [[d, 'starter-db-shoulder-press'], ...base.filter(([kit]) => kit !== d && kit !== w), [w, 'starter-pike-push-up']];
  return base;
}

/** The whole week. Every workout is sound alone, so losing or editing one does no harm. */
export function starterWeek(answers: WeekAnswers, version: 'current' | 'before-set-cap' = 'current'): WeekWorkout[] {
  const week = uncappedStarterWeek(answers);
  if (answers.background !== 'returning' || version === 'before-set-cap') return week;

  // Dropping or swapping exercises can free time. Don't spend it on extra sets of a shared lift.
  const regular = uncappedStarterWeek({ ...answers, background: 'regular' });
  for (const workout of week) {
    const match = regular.find(other => other.name === workout.name);
    if (!match) continue;
    for (const item of workout.items) {
      const shared = match.items.find(other => other.exerciseId === item.exerciseId);
      if (shared && item.setTarget > shared.setTarget) {
        workout.minutes -= (item.setTarget - shared.setTarget) * setMinutes;
        item.setTarget = shared.setTarget;
      }
    }
  }
  return week;
}

/** Also used to recognize workouts saved before the returning set cap. */
function uncappedStarterWeek(answers: WeekAnswers): WeekWorkout[] {
  const { goals, background, equipment, minutes, days } = answers;
  const has = (kit: Kit) => kit === w || equipment.includes(kit);
  const regular = background === 'regular', trained = regular || background === 'returning';
  const muscle = goals.includes('build-muscle');
  const gentle = !regular && !muscle && goals.some(goal => goal === 'independent' || goal === 'keep-up-family');
  const most = gentle ? 1 : regular ? 3 : 2;
  const fill = (key: string, name: string): WeekWorkout => {
    // A floor deadlift takes longest to recover from, so it stays out of weeks with five or more sessions.
    const floorDay = (key === 'fullB' || key === 'lowerB') && days <= 4;
    const picked: Choice[] = [];
    for (const planned of layouts[key]!) {
      // With no weight for squats, a split squat is the harder version for the second day.
      const slot = key === 'repeatB' && planned === 'squat' && !equipment.some(kit => kit === m || kit === d || kit === b) ? 'lunge' : planned;
      if (accessory.has(slot) && !(regular && muscle)) continue;
      const choice = choices(slot, regular, trained, floorDay)
        // The face-down pull is a stand-in for people with nothing to row, not an extra back exercise.
        .find(([kit, id]) => has(kit) && !picked.some(([, used]) => used === id || (id === 'starter-prone-pull' && /row|pulldown/.test(used))));
      if (choice) picked.push(choice);
    }
    // Start with a weighted leg movement when there is one; swapping keeps the hinge and the bent-over row apart.
    const hinge = picked.findIndex(([kit, id]) => kit !== w && /hinge|deadlift|leg-curl/.test(id));
    if (key === 'fullA' && picked[0]![0] === w && hinge > 0) [picked[0], picked[hinge]] = [picked[hinge]!, picked[0]!];
    const sets: number[] = [];
    let used = setupMinutes;
    const room = () => minutes - used;
    for (let i = 0; i < picked.length && (i < 3 || room() >= setMinutes); i++) { sets.push(1); used += setMinutes; }
    for (let round = 2; round <= most; round++) for (let i = 0; i < sets.length; i++)
      if (sets[i]! === round - 1 && room() >= setMinutes && !(round > 2 && picked[i]![1] === 'starter-barbell-deadlift')) { sets[i]!++; used += setMinutes; }
    return { name, minutes: used, items: sets.map((setTarget, i) => ({ exerciseId: picked[i]![1], setTarget, repMin, repMax })) };
  };
  const fewDays = days <= 3;
  if (gentle) return [fill('gentleA', 'Full body A'), fill(fewDays ? 'gentleRepeatB' : 'gentleB', 'Full body B')];
  const upperKit = equipment.includes(m) || equipment.includes(d);
  if (trained && days >= 4 && upperKit)
    return [fill('upperA', 'Upper body A'), fill('lowerA', 'Lower body A'), fill('upperB', 'Upper body B'), fill('lowerB', 'Lower body B')];
  const full = [fill('fullA', 'Full body A'), fill(fewDays && !trained ? 'repeatB' : 'fullB', 'Full body B')];
  return regular && days >= 3 ? [...full, fill('fullC', 'Full body C')] : full;
}
