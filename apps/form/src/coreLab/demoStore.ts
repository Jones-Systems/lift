import type { Entry, Move, Plan, Profile, Session } from './contract';

export const starter: Profile = {
  name: '', goal: 'everyday', equipment: 'dumbbells', experience: 'returning',
  minutes: 20, days: [0, 2, 4], unit: 'lb', avoid: 'none',
};

export const goals: Record<Profile['goal'], string> = {
  everyday: 'Everyday strength', strength: 'Get stronger', balance: 'Steady balance', consistency: 'Build a habit',
};

const sessions: Record<Profile['goal'], string> = {
  everyday: 'Full-body strength', strength: 'Strength foundations',
  balance: 'Steady on your feet', consistency: 'Daily essentials',
};

type Movement = Move['movement'];
type Drill = [movement: Movement, name: string, cue: string, weight?: number];

// Local walkthrough only. The authenticated app uses the saved plan and its own catalog IDs.
const library = {
  squat: ['squat', 'Squat', 'Let your hips move back as you bend.'],
  goblet: ['squat', 'Goblet squat', 'Keep the weight close to your chest.', 5],
  push: ['wallpush', 'Wall push-up', 'Let your elbows soften as you approach the wall.'],
  press: ['press', 'Floor press', 'Pause as the backs of your arms touch down.', 2.5],
  row: ['row', 'Supported row', 'Draw your elbow toward your hip.', 5],
  bridge: ['bridge', 'Glute bridge', 'Lift your hips and lower slowly.'],
  calf: ['calf', 'Calf raise', 'Hold a steady support as your heels rise.'],
  core: ['deadbug', 'Dead bug', 'Move your opposite arm and leg slowly.'],
  hinge: ['hinge', 'Dumbbell hinge', 'Let the weights follow your legs.', 5],
  curl: ['curl', 'Dumbbell curl', 'Keep your elbows by your sides.', 2.5],
  floor: ['push', 'Push-up', 'Move your shoulders and hips together.'],
} satisfies Record<string, Drill>;
type Choice = keyof typeof library;

const skip: Record<Profile['avoid'], readonly Choice[]> = {
  knees: ['squat', 'goblet'], shoulders: ['press', 'row', 'floor', 'push', 'core', 'curl'],
  back: ['hinge', 'goblet', 'row', 'floor', 'bridge'], none: [], pause: [],
};

export function makePlan(profile: Profile): Plan {
  const { avoid, minutes, goal, equipment, experience } = profile;
  if (avoid === 'pause') {
    return { name: 'On pause', reason: 'Review your comfort check before training.', minutes: 0, total: 0, moves: [] };
  }
  // No individual starting load is known on the first visit. A first-time
  // lifter sees unweighted movements with matching demonstrations.
  const loaded = equipment !== 'bodyweight' && experience !== 'new';
  const choices: Choice[] = [
    ...(goal === 'balance' ? ['calf' as const] : []),
    loaded && goal === 'strength' ? 'goblet' : 'squat',
    loaded ? 'row' : experience === 'regular' && goal === 'strength' ? 'floor' : 'push',
    equipment === 'gym' && loaded && goal !== 'strength' ? 'press' : 'bridge',
    loaded ? 'press' : 'core',
    'bridge',
    'calf', 'core', 'squat', ...(loaded ? ['curl', 'hinge'] as const : ['push'] as const),
  ];
  const schedule = minutes === 10 ? [2, 1] : minutes === 20 ? [3, 2, 2] : [3, 2, 2, 2, 2];
  const names = [...new Set(choices)].filter(id => !skip[avoid].includes(id)).slice(0, schedule.length);
  const moves = names.map((id, index): Move => {
    const [movement, name, cue, kg = 0]: Drill = library[id];
    return {
      id, name, movement, cue, sets: schedule[index], weighted: kg > 0,
      reps: experience === 'new' ? 6 : experience === 'returning' ? 8 : 10,
      kg,
    };
  });
  const reason = [
    goal === 'balance' ? 'A supported start' : goal === 'consistency' ? 'A repeatable routine' :
      goal === 'strength' ? 'Strength practice' : 'Everyday movement',
    loaded ? equipment === 'gym' ? 'using gym dumbbells' : 'with dumbbells' : 'without weights',
  ].join(' ') + '.' + (avoid !== 'none' ? ' Adjusted for your movement preferences.' : '');
  return { name: sessions[goal], reason, minutes, moves, total: moves.reduce((n, m) => n + m.sets, 0) };
}

// Saved work can be inspected after preferences change. Never resume a movement
// that is now excluded or requires equipment the person no longer has.
export function canResume(session: Session, profile: Profile) {
  if (profile.avoid === 'pause' || !session.entries.length || session.entries.length >= session.plan.total) return false;
  const excluded: readonly string[] = skip[profile.avoid];
  return session.plan.moves.every(move => !excluded.includes(move.id)
    && (!move.weighted || profile.equipment !== 'bodyweight'));
}

export function newWorkout(plan: Plan, now: number): Session {
  return { id: 'workout-' + now, startedAt: now, seconds: 0, entries: [], plan };
}

export function isSavable(session: Session): boolean {
  const { entries, plan } = session;
  if (!entries.length || entries.length > plan.total || !Number.isFinite(session.seconds) || session.seconds < 0) return false;
  const slots = plan.moves.flatMap(move => Array<Move>(move.sets).fill(move));
  return entries.every(({ moveId, reps, kg }, i) =>
    slots[i]?.id === moveId && Number.isSafeInteger(reps) && reps > 0 &&
    Number.isFinite(kg) && kg >= 0 && (slots[i].weighted || kg === 0));
}

export function saveRecord(history: Session[], active: Session, now: number): Session[] {
  if (!isSavable(active)) return history;
  const previous = history.find(record => record.id === active.id);
  const savedAt = previous?.savedAt ?? now;
  const { pending: _draft, ...record } = active;
  return [{ ...record, entries: active.entries.slice(), savedAt },
    ...history.filter(record => record.id !== active.id)].sort((a, b) => b.savedAt! - a.savedAt!);
}

function startOfWeek(at: number) {
  const date = new Date(at);
  date.setHours(0, 0, 0, 0);
  date.setDate(date.getDate() - (date.getDay() + 6) % 7);
  return date.getTime();
}

export function weeklyTotal(history: Session[], at: number) {
  return history.filter(record => record.savedAt && startOfWeek(record.savedAt) === startOfWeek(at)).length;
}

export function sameDay(first: number, second: number) {
  return new Date(first).toDateString() === new Date(second).toDateString();
}

export function insightFor(record: Session, history: Session[], profile?: Profile) {
  const aim = profile?.aim;
  const name = profile?.name.trim();
  if (aim && record.savedAt != null && record.savedAt >= aim.from) {
    // Seven local calendar days including the one on which the aim was set.
    const end = new Date(aim.from);
    end.setDate(end.getDate() + 7);
    end.setHours(0, 0, 0, 0);
    if (record.savedAt < end.getTime()) {
      const saved = new Set(history.filter(item => item.entries.length && item.savedAt != null
        && item.savedAt >= aim.from && item.savedAt <= record.savedAt!).map(item => item.id));
      const greeting = name ? name + ', ' : '';
      return saved.size >= aim.target
        ? (name ? greeting + 'you' : 'You') + ' reached your first-week aim. ' + aim.target +
          (aim.target === 1 ? ' workout saved.' : ' workouts saved.')
        : greeting + saved.size + ' of ' + aim.target + ' workouts saved toward your first-week aim.';
    }
  }
  const earlier = history.filter(r => r.id !== record.id && (r.savedAt ?? 0) < (record.savedAt ?? 0));
  for (const move of record.plan.moves) {
    const here = record.entries.filter(e => e.moveId === move.id);
    if (!here.length) continue;
    const load = here[0].kg;
    const same = (e: Entry) => e.moveId === move.id && e.kg === load;
    const previous = earlier.find(r => r.entries.some(same));
    if (!previous) continue;
    const best = (reps: Entry[]) => Math.max(...reps.filter(same).map(e => e.reps));
    const delta = best(here) - best(previous.entries);
    if (delta > 0) return move.name + ' · Best set up from ' + best(previous.entries) + ' to ' + best(here) +
      (load ? ' reps at the same weight.' : ' reps.');
  }
  if (!earlier.length) return name ? name + ', your first workout is saved.' : 'Your first workout is saved. You can build from here.';
  const n = weeklyTotal(history, record.savedAt!);
  return n === 1 ? 'Your first workout saved this week.' : 'You’ve made time for ' + n + ' workouts this week.';
}

// Only the explicit returning-person tour includes sample history. First-run journeys start empty.
export function example(profile: Profile, at: number, partial = false): Session {
  const plan = makePlan(profile);
  const entries = plan.moves.flatMap(move => Array.from({ length: move.sets },
    () => ({ moveId: move.id, kg: move.kg, reps: move.reps })));
  const seconds = partial ? 248 : plan.minutes * 60 - 26;
  return {
    id: 'example-' + at, plan, startedAt: at - seconds * 1000, seconds, savedAt: at,
    entries: partial ? entries.slice(0, 2) : entries,
  };
}

export function sampleHistory(now: number) {
  const profile: Profile = { ...starter, name: 'Alex' };
  return [2, 5, 7, 9, 13, 16, 19, 21, 27, 30, 34, 36, 43, 49, 56].map((daysAgo, i) => {
    const date = new Date(now);
    date.setDate(date.getDate() - daysAgo);
    date.setHours(9, 15, 0, 0);
    const session = example({ ...profile, minutes: i % 3 === 1 ? 35 : 20 }, date.getTime(), i === 4);
    return { ...session, entries: session.entries.map(e => ({ ...e, reps: Math.max(3, e.reps - Math.floor(i / 4) - 1) })) };
  });
}
