// Voice coaching model: the sample app the coach works on, what it can do on each page, and how each change is
// applied and undone. Pure data and functions; nothing here draws or keeps time. Every workout, number and
// sentence is invented sample content.
export type PageId = 'today' | 'plan' | 'workout' | 'progress';

/* ---------------- the sample app ---------------- */

export type MoveId = 'dumbbell-squat' | 'push-up' | 'romanian-deadlift' | 'bent-over-row' | 'hip-hinge' | 'calf-raise' | 'bodyweight-squat';
/** `family` is how the Progress page counts it. `plural` is how a few of them are named in a sentence. */
export type Move = Readonly<{ id: MoveId; name: string; plural: string; family: 'squat' | 'push' | 'hinge'; cue: string; cues: readonly string[]; good: string }>;

export const MOVES: Readonly<Record<MoveId, Move>> = {
  'dumbbell-squat': { id: 'dumbbell-squat', name: 'Dumbbell squat', plural: 'dumbbell squats', family: 'squat', cue: 'Sit back between your heels, then stand tall.', cues: ['Feet a little wider than your hips', 'Let the weights hang by your sides', 'Keep your whole foot on the floor'], good: 'Thighs and hips' },
  'push-up': { id: 'push-up', name: 'Push-up', plural: 'push-ups', family: 'push', cue: 'Keep one long line from head to heels.', cues: ['Hands under your shoulders', 'Lower for two counts, then press', 'Drop to your knees whenever you like'], good: 'Chest, shoulders and arms' },
  'romanian-deadlift': { id: 'romanian-deadlift', name: 'Romanian deadlift', plural: 'Romanian deadlifts', family: 'hinge', cue: 'Slide the bar down your thighs, back long.', cues: ['Soft knees that stay where they are', 'Push your hips straight back', 'Stop when your back wants to round'], good: 'Back of the legs and hips' },
  'bent-over-row': { id: 'bent-over-row', name: 'Bent-over row', plural: 'bent-over rows', family: 'hinge', cue: 'Draw the bar to your belly, elbows close.', cues: ['Lean forward from the hips and stay there', 'Lead with your elbows', 'Lower slower than you lift'], good: 'Upper back and arms' },
  'hip-hinge': { id: 'hip-hinge', name: 'Hip hinge', plural: 'hip hinges', family: 'hinge', cue: 'Soft knees. Send your hips back, then stand.', cues: ['Reach your hips towards the wall behind you', 'Keep your back long', 'Stand by squeezing your hips'], good: 'Back of the legs, easy on the knees' },
  'calf-raise': { id: 'calf-raise', name: 'Calf raise', plural: 'calf raises', family: 'squat', cue: 'Rise onto your toes, pause, lower slowly.', cues: ['Hold a wall or a chair if you like', 'Rise over your big toes', 'Let your heels touch before the next one'], good: 'Calves and balance, no knee bend' },
  'bodyweight-squat': { id: 'bodyweight-squat', name: 'Bodyweight squat', plural: 'bodyweight squats', family: 'squat', cue: 'Reach forward as you sit back, then stand.', cues: ['Only go as low as feels good', 'Knees follow your toes', 'Breathe out as you stand'], good: 'Same movement, no weight' },
};

/** `kg: null` means bodyweight. */
export type SetItem = Readonly<{ id: string; move: MoveId; reps: number; kg: number | null; done: boolean }>;
export type Block = Readonly<{ id: string; move: MoveId; sets: readonly SetItem[] }>;
export type DayId = 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun';
export type PlanItem = Readonly<{ id: string; title: string; minutes: number; kind: 'strength' | 'walk' }>;
export type PlanDay = Readonly<{ id: DayId; label: string; long: string; date: number; item: PlanItem | null; done: boolean; today: boolean }>;
export type RangeId = 'week' | 'month' | 'lifetime';
export type LiftId = 'all' | 'squat' | 'push' | 'hinge';

export type AppState = Readonly<{
  page: PageId;
  workout: Readonly<{
    title: string;
    /** `ready` lists the workout and waits for Start; opening the tab never starts it. */
    status: 'ready' | 'active' | 'finished';
    minutes: number;
    blocks: readonly Block[];
    restSeconds: number;
  }>;
  week: readonly PlanDay[];
  progress: Readonly<{ range: RangeId; lift: LiftId }>;
}>;

const sets = (block: string, move: MoveId, count: number, reps: number, kg: number | null, done = 0): SetItem[] =>
  Array.from({ length: count }, (_unused, index) => ({ id: `${block}-${index + 1}`, move, reps, kg, done: index < done }));

const WEEK: readonly PlanDay[] = [
  { id: 'mon', label: 'Mon', long: 'Monday', date: 5, item: { id: 'w-mon', title: 'Full-body strength', minutes: 40, kind: 'strength' }, done: true, today: false },
  { id: 'tue', label: 'Tue', long: 'Tuesday', date: 6, item: null, done: false, today: false },
  { id: 'wed', label: 'Wed', long: 'Wednesday', date: 7, item: { id: 'w-wed', title: 'Full-body strength', minutes: 42, kind: 'strength' }, done: false, today: true },
  { id: 'thu', label: 'Thu', long: 'Thursday', date: 8, item: null, done: false, today: false },
  { id: 'fri', label: 'Fri', long: 'Friday', date: 9, item: { id: 'w-fri', title: 'Legs and back', minutes: 35, kind: 'strength' }, done: false, today: false },
  { id: 'sat', label: 'Sat', long: 'Saturday', date: 10, item: null, done: false, today: false },
  { id: 'sun', label: 'Sun', long: 'Sunday', date: 11, item: null, done: false, today: false },
];

/** `active`: mid-workout, two of four squat sets logged. Otherwise the workout is waiting to be started. */
export function sampleApp(page: PageId, active: boolean): AppState {
  return {
    page,
    workout: {
      title: 'Full-body strength', status: active ? 'active' : 'ready', minutes: 42, restSeconds: 90,
      blocks: [
        { id: 'squat', move: 'dumbbell-squat', sets: sets('squat', 'dumbbell-squat', 4, 8, 16, active ? 2 : 0) },
        { id: 'push', move: 'push-up', sets: sets('push', 'push-up', 3, 8, null) },
        { id: 'hinge', move: 'romanian-deadlift', sets: sets('hinge', 'romanian-deadlift', 3, 8, 20) },
        { id: 'row', move: 'bent-over-row', sets: sets('row', 'bent-over-row', 2, 10, 20) },
      ],
    },
    week: WEEK,
    progress: { range: 'week', lift: 'all' },
  };
}

export const loadWords = (kg: number | null) => (kg === null ? 'Bodyweight' : `${kg} kg`);
export const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;

/** Where the person is: the first block with a set still to do, and that set. Null once everything is logged. */
export function currentSet(app: AppState): { block: Block; blockIndex: number; set: SetItem; setIndex: number } | null {
  for (let blockIndex = 0; blockIndex < app.workout.blocks.length; blockIndex += 1) {
    const block = app.workout.blocks[blockIndex];
    const setIndex = block.sets.findIndex((item) => !item.done);
    if (setIndex >= 0) return { block, blockIndex, set: block.sets[setIndex], setIndex };
  }
  return null;
}

export const setTotals = (app: AppState) => {
  const all = app.workout.blocks.flatMap((block) => block.sets);
  return { done: all.filter((item) => item.done).length, total: all.length };
};

export const editSet = (app: AppState, id: string, edit: (item: SetItem) => SetItem): AppState => ({
  ...app,
  workout: { ...app.workout, blocks: app.workout.blocks.map((block) => ({ ...block, sets: block.sets.map((item) => (item.id === id ? edit(item) : item)) })) },
});

export const logSet = (app: AppState, id: string): AppState => {
  const next = editSet(app, id, (item) => ({ ...item, done: true }));
  return currentSet(next) ? next : { ...next, workout: { ...next.workout, status: 'finished' } };
};

/* ---------------- what the coach can do ---------------- */

/** Something on a page the coach can look at or change. Pages wrap it in `<Target id>`. */
export type TargetId = string;
export const targets = {
  set: (id: string) => `set:${id}`,
  block: (id: string) => `block:${id}`,
  day: (id: DayId) => `day:${id}`,
  rest: 'rest',
  minutes: 'minutes',
  chart: 'chart',
  finish: 'finish',
} as const;

export type Step = Readonly<{
  target: TargetId;
  /** Said while this change happens. */
  say: string;
  apply: (app: AppState) => AppState;
}>;

/** What the coach makes of a request. No steps means it answers in words and changes nothing. */
export type Reply = Readonly<{
  /** Highlighted on the page while the coach thinks. */
  looking: readonly TargetId[];
  lookingSay: string;
  steps: readonly Step[];
  headline: string;
  why: string;
  undoneSay?: string;
  /** Puts the change back, given the app as it is now and as it was. Work logged since is kept. */
  undo?: (now: AppState, before: AppState) => AppState;
  /** Other good answers to the same request. Picking one puts this change back and makes that one instead. */
  instead?: readonly IntentId[];
  /** Follow-up requests offered as buttons under the answer. */
  offers?: readonly IntentId[];
  /** Someone may be unwell or in pain: the coach stops smiling, the advice is set larger, and a running clock waits. */
  calm?: boolean;
  /** A short sign on the page once the coach has closed. */
  mark?: string;
}>;

export type IntentId =
  | 'swap-sets' | 'lighter' | 'longer-rest' | 'shorter-rest' | 'add-weight' | 'unwell' | 'sore' | 'tired' | 'not-working' | 'stop-here'
  | 'shorter' | 'why-today' | 'move-day' | 'add-walk' | 'just-squats' | 'my-month'
  | 'how-to' | 'rest-length' | 'how-much-left' | 'stand-in'
  | 'unknown' | 'unsure' | 'no-change' | `swap:${MoveId}` | `move:${DayId}>${DayId}` | `walk:${DayId}`;

export type Intent = Readonly<{
  id: IntentId;
  /** The page the change happens on. The coach goes there first when it is somewhere else. Null: anywhere. */
  page: PageId | null;
  /** What the person says out loud. */
  say: string;
  /** The same request as a short button. */
  opener: string;
  /** One more line under the button, when it helps to choose. */
  detail?: string;
  /** Said as a request: clear enough to go ahead with. */
  match: RegExp;
  /** Said as a question that this answers in words. */
  ask?: RegExp;
  /** Close, but not clear: the coach asks before it does anything. */
  near?: RegExp;
  reply: (app: AppState) => Reply;
}>;

const left = (app: AppState) => (app.workout.status === 'finished' ? [] : currentSet(app)?.block.sets.filter((item) => !item.done) ?? []);
const FINISHED = 'You’ve finished for today.';
const setNumber = (app: AppState, id: string) => (currentSet(app)?.block.sets.findIndex((item) => item.id === id) ?? 0) + 1;
const count = (n: number) => (['no', 'one', 'two', 'three', 'four', 'five'][n] ?? String(n));
const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
const setsWord = (n: number) => (n === 1 ? 'set' : 'sets');

/**
 * Puts back only what the coach changed. A set the person has logged since stays logged as it was done, and a
 * value they have changed themselves since stays theirs.
 */
const restoreSets = (made: Partial<Pick<SetItem, 'move' | 'kg' | 'reps'>>, ids: readonly string[]) => (now: AppState, before: AppState): AppState => {
  const was = new Map(before.workout.blocks.flatMap((block) => block.sets).map((item) => [item.id, item]));
  return ids.reduce((app, id) => editSet(app, id, (item) => {
    const old = was.get(id);
    if (!old || item.done) return item;
    return {
      ...item,
      move: 'move' in made && item.move === made.move ? old.move : item.move,
      kg: 'kg' in made && item.kg === made.kg ? old.kg : item.kg,
      reps: 'reps' in made && item.reps === made.reps ? old.reps : item.reps,
    };
  }), now);
};

const answer = (headline: string, why: string, lookingSay: string, extra?: Partial<Reply>): Reply =>
  ({ looking: [], lookingSay, steps: [], headline, why, ...extra });

/** About two and a half minutes for a set and its rest. */
const minutesLeft = (app: AppState) => { const { done, total } = setTotals(app); return Math.max(5, Math.round((total - done) * 2.5)); };
const dayOf = (app: AppState, id: DayId) => app.week.find((day) => day.id === id)!;
const nameOf = (id: DayId) => WEEK.find((day) => day.id === id)!.long;

/** Moves one day's workout to another free day. */
function moveDay(from: DayId, to: DayId, id: IntentId = `move:${from}>${to}`): Intent {
  const [here, there] = [nameOf(from), nameOf(to)];
  return {
    id, page: 'plan', opener: `Move ${here} to ${there}`, say: `Can we move ${here}’s workout to ${there}?`, match: /$^/,
    near: from === 'fri' ? /\bmove\b|resched|another day|friday|cancel|skip/i : undefined,
    reply: (app) => {
      const item = dayOf(app, from).item;
      if (!item) return answer(`${here} is already free.`, 'There’s no workout to move that day.', 'Looking at your week');
      if (dayOf(app, from).done) return answer(`${here}’s workout is already done.`, 'It’s saved in your history.', 'Looking at your week');
      if (dayOf(app, from).today) return answer('I can’t move today’s workout yet.', 'I can make it shorter, though, or you can start it any time today.', 'Looking at your week', { offers: ['shorter'] });
      if (dayOf(app, to).item) return answer(`${there} already has a workout.`, 'I’d rather not put two on one day. Is there a free day that suits you?', 'Looking at your week');
      if (WEEK.findIndex((day) => day.id === to) < WEEK.findIndex((day) => day.today)) return answer(`${there} has already passed.`, 'Pick any free day from today on.', 'Looking at your week');
      return {
        looking: [targets.day(from), targets.day(to)], lookingSay: `Checking your ${there}`,
        steps: [{
          target: targets.day(to), say: `Moving it to ${there}`,
          apply: (now) => ({ ...now, week: now.week.map((day) => (day.id === from ? { ...day, item: null } : day.id === to ? { ...day, item } : day)) }),
        }],
        headline: `${item.title} is on ${there} now.`, why: `${here} is a rest day instead.`,
        undoneSay: `It’s back on ${here}.`, mark: `Coach moved ${here}’s workout`,
        undo: (now) => ({ ...now, week: now.week.map((day) => (day.id === from ? { ...day, item } : day.id === to && day.item?.id === item.id ? { ...day, item: null } : day)) }),
      };
    },
  };
}

/** Puts an easy walk on a free day. */
function addWalk(on: DayId, id: IntentId = `walk:${on}`): Intent {
  const name = nameOf(on);
  return {
    id, page: 'plan', opener: `Add a ${name} walk`, say: `Could you add a walk on ${name}?`, match: /$^/, near: on === 'sun' ? /\bwalk/i : undefined,
    reply: (app) => {
      const has = dayOf(app, on).item;
      if (has) return answer(has.kind === 'walk' ? `${name} already has a walk.` : `${name} already has a workout.`, has.kind === 'walk' ? 'Twenty minutes, at any pace you like.' : 'A walk as well is always fine. Go when you feel like it.', `Looking at ${name}`);
      return {
        looking: [targets.day(on)], lookingSay: `Looking at ${name}`,
        steps: [{
          target: targets.day(on), say: 'Adding a walk',
          apply: (now) => ({ ...now, week: now.week.map((day) => (day.id === on ? { ...day, item: { id: `w-walk-${on}`, title: 'Easy walk', minutes: 20, kind: 'walk' } } : day)) }),
        }],
        headline: `A 20-minute walk is on ${name}.`, why: 'Any pace you like. It counts towards your minutes.',
        undoneSay: `${name} is free again.`, mark: 'Coach added a walk',
        undo: (now) => ({ ...now, week: now.week.map((day) => (day.id === on && day.item?.id === `w-walk-${on}` ? { ...day, item: null } : day)) }),
      };
    },
  };
}

/** Easier exercises that can stand in for the one in hand, best first. */
const GENTLE: readonly MoveId[] = ['hip-hinge', 'calf-raise', 'bodyweight-squat'];
/** Swaps what is left of the current exercise for an easier one, and names the other easy ones as alternatives. */
function swapTo(move: MoveId, id: IntentId = `swap:${move}`): Intent {
  const to = MOVES[move];
  const main = id === 'swap-sets';
  return {
    id, page: 'workout', opener: main ? 'Swap my last sets' : to.name, detail: main ? 'For something easier' : to.good,
    say: main ? 'I don’t really feel up to doing these last two sets. Can we swap these out?' : `Let’s do ${to.plural} instead.`,
    match: main ? /\bswap\b|\breplace\b|different (exercise|move)|feel up to/i : /$^/, near: main ? /instead|last (two|2|few) sets|change (this|these)|something else/i : undefined,
    reply: (app) => {
      const rest = left(app);
      if (!rest.length) return answer(FINISHED, 'There are no sets left to swap. Your next workout is on Plan.', 'Looking at your sets');
      if (rest.every((item) => item.move === move)) {
        return answer(`You’re already on ${to.plural}.`, 'Another easy one, or a longer rest? Stopping here is fine too.', 'Looking at your sets',
          { offers: [...GENTLE.filter((other) => other !== move).slice(0, 1).map((other): IntentId => `swap:${other}`), 'longer-rest', 'stop-here'] });
      }
      const made = { move, kg: null, reps: 8 };
      return {
        looking: rest.map((item) => targets.set(item.id)),
        lookingSay: `Looking at your last ${rest.length === 1 ? 'set' : `${count(rest.length)} sets`}`,
        steps: rest.map((item) => ({
          target: targets.set(item.id), say: `Set ${setNumber(app, item.id)} is now ${to.plural}`,
          apply: (now) => editSet(now, item.id, (old) => ({ ...old, ...made })),
        })),
        headline: `${capital(count(rest.length))} easy ${setsWord(rest.length)} of ${to.plural}.`,
        why: move === 'hip-hinge' ? 'No weight, and a rest for your thighs. Your finished sets still count.' : `${to.good}. Your finished sets still count.`,
        instead: GENTLE.filter((other) => other !== move && rest.some((item) => item.move !== other)).slice(0, 2).map((other): IntentId => `swap:${other}`),
        undoneSay: `Your ${MOVES[rest[0].move].plural} are back.`, undo: restoreSets(made, rest.map((item) => item.id)),
        mark: `Coach swapped ${rest.length === 1 ? `set ${setNumber(app, rest[0].id)}` : `sets ${rest.map((item) => setNumber(app, item.id)).join(' and ')}`}`,
      };
    },
  };
}

export const INTENTS: readonly Intent[] = [
  swapTo('hip-hinge', 'swap-sets'),
  {
    id: 'lighter', page: 'workout', opener: 'Make it lighter', detail: 'Less weight, same reps', say: 'This feels heavy. Can we go lighter?', match: /\blighter\b|(too|feels?|bit) heavy|less weight|(lower|drop|reduce) the weight|\beasier\b|too hard/i, near: /heavy|weight/i,
    reply: (app) => {
      if (!left(app).length) return answer(FINISHED, 'There are no sets left to change today.', 'Looking at your weight');
      const rest = left(app).filter((item) => item.kg !== null);
      if (!rest.length) return answer('There’s no weight on this one.', 'Try fewer reps, or go a little slower and stop when you like.', 'Looking at your weight', { offers: left(app).every((item) => item.move === 'hip-hinge') ? ['longer-rest', 'stop-here'] : ['swap-sets', 'longer-rest'] });
      const next = Math.max(4, Math.round(((rest[0].kg ?? 0) * 0.75) / 2) * 2);
      return {
        looking: rest.map((item) => targets.set(item.id)), lookingSay: 'Looking at your weight',
        steps: rest.map((item) => ({ target: targets.set(item.id), say: `Set ${setNumber(app, item.id)}, down to ${next} kg`, apply: (now) => editSet(now, item.id, (old) => ({ ...old, kg: next })) })),
        headline: `Down to ${next} kg from here.`, why: 'Same movement, same reps. We’ll see how it feels.',
        undoneSay: `Back to ${rest[0].kg} kg.`, undo: restoreSets({ kg: next }, rest.map((item) => item.id)), mark: `Coach set ${next} kg`,
      };
    },
  },
  {
    id: 'longer-rest', page: 'workout', opener: 'Longer rests', detail: 'One more minute each time', say: 'I need a bit longer between sets.', match: /(longer|more|extra) (rest|break|breather|time between)|rest (a bit |a little )?longer|longer between|need (a|more) (rest|break|breather)/i, near: /\brests?\b|\bbreak\b|breather/i,
    reply: (app) => {
      const next = app.workout.restSeconds + 60;
      return {
        looking: [targets.rest], lookingSay: 'Looking at your rests',
        steps: [{ target: targets.rest, say: 'Adding a minute', apply: (now) => ({ ...now, workout: { ...now.workout, restSeconds: next } }) }],
        headline: `You’ve got ${clock(next)} between sets now.`, why: 'Start again when your breathing feels normal. No rush.',
        undoneSay: `Back to ${clock(app.workout.restSeconds)}.`, mark: 'Coach added a minute of rest',
        undo: (now, before) => ({ ...now, workout: { ...now.workout, restSeconds: before.workout.restSeconds } }),
      };
    },
  },
  {
    id: 'shorter-rest', page: 'workout', opener: 'Shorter rests', detail: '30 seconds less', say: 'Can we keep the rests shorter?', match: /(shorter|less|quicker) (rest|break)|rest less/i,
    reply: (app) => {
      const next = app.workout.restSeconds - 30;
      if (next < 30) return answer('Your rests are already short.', 'Thirty seconds gives your muscles a moment to be ready again.', 'Looking at your rests');
      return {
        looking: [targets.rest], lookingSay: 'Looking at your rests',
        steps: [{ target: targets.rest, say: 'Taking off 30 seconds', apply: (now) => ({ ...now, workout: { ...now.workout, restSeconds: next } }) }],
        headline: `You’ve got ${clock(next)} between sets now.`, why: 'Take longer any time you need it.',
        undoneSay: `Back to ${clock(app.workout.restSeconds)}.`, mark: 'Coach shortened your rests',
        undo: (now, before) => ({ ...now, workout: { ...now.workout, restSeconds: before.workout.restSeconds } }),
      };
    },
  },
  {
    id: 'rest-length', page: null, opener: 'How long should I rest?', say: 'How long should I rest?', match: /$^/, ask: /\brest(ing)?\b|\bbreak\b/i,
    reply: (app) => answer(`About ${clock(app.workout.restSeconds)} is a good place to start.`, 'Go again when your breathing feels normal. If it still feels fast, take longer.', 'Looking at your rests', app.workout.status === 'active' ? { offers: ['longer-rest', 'shorter-rest'] } : undefined),
  },
  {
    id: 'how-to', page: null, opener: 'How do I do this?', say: 'How do I do this one?', match: /show me how/i, ask: /how (do|should|can) i (do|perform)|how to do|(right|correct|proper) (form|way)|what is an?\b/i,
    reply: (app) => {
      const now = currentSet(app) ?? { set: app.workout.blocks[0].sets[0] };
      const move = MOVES[now.set.move];
      return answer(`${move.name}: slow and steady.`, `${move.cue} Follow the person on screen and move at their pace.`, 'Looking at your exercise');
    },
  },
  {
    id: 'how-much-left', page: null, opener: 'How much is left?', say: 'How much is left?', match: /$^/, ask: /when .*(finish|done|end|over)|how (much|many|long).*(left|to go|more|will|does|is)|(much|many) .*left/i,
    reply: (app) => {
      const { done, total } = setTotals(app);
      if (app.workout.status === 'finished') return answer(FINISHED, 'Nothing more to do. Rest up.', 'Looking at today');
      if (app.workout.status === 'ready') return answer(`Today is about ${app.workout.minutes} minutes.`, `${capital(count(app.workout.blocks.length))} exercises, ${total} sets.`, 'Looking at today', { offers: ['shorter'] });
      return answer(`${total - done} sets to go.`, `That’s about ${minutesLeft(app)} minutes at an easy pace.`, 'Looking at your workout', { offers: ['shorter', 'stop-here'] });
    },
  },
  {
    id: 'stand-in', page: null, opener: 'What else could I do?', say: 'What could I do instead?', match: /$^/, ask: /instead|alternative|other (exercise|move)/i,
    reply: (app) => answer('Hip hinges are a good stand-in for squats.', 'They work the backs of your legs and hips, with less bend in your knees.', 'Thinking it over', app.workout.status === 'active' && left(app).some((item) => item.move !== 'hip-hinge') ? { offers: ['swap-sets'] } : undefined),
  },
  {
    id: 'add-weight', page: 'workout', opener: 'Should I add weight?', say: 'Should I add weight for my next set?', match: /add (some )?weight|more weight|\bheavier\b|add \d+ ?(kg|kilos?)/i, ask: /weight|heavier|go up|\bkg\b/i,
    reply: (app) => {
      if (app.workout.status === 'finished') return answer(FINISHED, 'If today’s last reps felt steady, we’ll go up a little next time.', 'Looking at your sets');
      const kg = currentSet(app)?.set.kg ?? null;
      return answer(kg === null ? 'Stay with bodyweight today.' : `Stay at ${kg} kg today.`, 'Your last two reps slowed down. If all eight feel steady next time, we’ll go up a little.', 'Looking at your last set');
    },
  },
  {
    id: 'unwell', page: null, opener: 'I’m not feeling well', detail: 'We stop and look after you', say: 'I’m not feeling very well.', match: /(not|n.t) feel(ing)? (very |so |too |that |really )?(well|good|great|right|ok)|\bunwell\b|(feel|feeling|being|am|i.?m|getting|been) (a bit |a little |really |very |so |quite )?(sick(?! of)|ill\b|awful|terrible|funny|strange|weak|shaky|clammy)|nause|vomit|throw(ing)? up|dizz|light.?head|faint|\bchest\b|palpitat|heart.*(rac|pound|flutter|skip|fast|hurt)|racing heart|breathless|(catch|short of|out of) (my )?breath|(can.?t|hard to|trouble) breath|numb|blurr/i,
    reply: (app) => answer('Let’s stop and look after you.', 'Sit down and sip some water. If you have chest pain, feel faint or can’t catch your breath, get medical help now.', 'I’m with you',
      { calm: true, ...(app.workout.status === 'active' ? { offers: ['stop-here', 'longer-rest'] } : null) }),
  },
  {
    id: 'sore', page: null, opener: 'Something hurts', detail: 'Knee, back, shoulder', say: 'My knee is a bit sore.', match: /hurt|pain|\bsore\b|\baches?\b|aching|twinge|cramp|pulled|strain|sprain|tweak|\bstiff/i,
    reply: (app) => answer('Let’s go easy on that today.', 'Leave out anything that hurts. If it’s sharp, swollen or still there tomorrow, ask a doctor.', 'I’m with you',
      { calm: true, ...(app.workout.status === 'active' ? { offers: ['swap-sets', 'longer-rest', 'stop-here'] } : null) }),
  },
  {
    id: 'tired', page: null, opener: 'I’m tired', detail: 'Make today easier', say: 'I’m really tired today.', match: /tired|exhaust|worn out|no energy|fatigue|not feeling it|low energy|sleepy/i, ask: /tired|exhaust|no energy/i,
    reply: (app) => answer('Then let’s make it easier.', 'A gentle workout still counts, and so does a rest. What sounds right?', 'I’m with you',
      { offers: app.workout.status === 'active' ? ['longer-rest', 'lighter', 'stop-here'] : app.workout.status === 'ready' ? ['shorter'] : undefined }),
  },
  {
    id: 'not-working', page: 'workout', opener: 'This isn’t working for me', detail: 'Find something better', say: 'This isn’t working for me.', match: /isn.?t working|not working|don.?t like|boring/i,
    reply: () => answer('Thanks for telling me. What would help?', 'Pick one and I’ll change it now, or tell me in your own words.', 'Looking at your workout', { offers: ['swap-sets', 'lighter', 'longer-rest'] }),
  },
  {
    id: 'stop-here', page: 'workout', opener: 'Stop here for today', detail: 'Save what you’ve done', say: 'I’d like to stop here for today.', match: /(stop|finish|end|wrap up).*(here|now|today|workout)|(like|want|need|have) to stop|^(please )?(stop|finish)[.!]?$|done for (today|the day)/i, near: /\bstop\b|\bfinish|\bi.?m done\b/i,
    reply: (app) => {
      if (app.workout.status === 'finished') return answer(FINISHED, 'It’s saved in your history. Rest up.', 'Looking at your workout');
      if (app.workout.status === 'ready') return answer('You haven’t started yet, so there’s nothing to stop.', 'Your workout will be here when you’re ready.', 'Looking at your workout');
      const { done } = setTotals(app);
      return {
        looking: [targets.finish], lookingSay: 'Saving what you’ve done',
        steps: [{ target: targets.finish, say: 'Wrapping up your workout', apply: (now) => ({ ...now, workout: { ...now.workout, status: 'finished' } }) }],
        headline: 'That’s today’s workout saved.', why: done > 0 ? 'What you did is saved.' : 'Nothing lost. Your workout will be here when you’re ready.',
        undoneSay: 'You’re back in your workout.', mark: 'Coach finished your workout',
        undo: (now, before) => ({ ...now, workout: { ...now.workout, status: before.workout.status } }),
      };
    },
  },
  {
    id: 'shorter', page: 'today', opener: 'I only have 20 minutes', detail: 'Keep what matters most', say: 'I’ve only got twenty minutes today.', match: /(20|twenty) ?min|\bshorter\b(?! (rest|break))|less time|short (on|of) time|(quick|short) (one|workout|version)/i, near: /\bmin(ute)?s?\b|\bquick|\btime\b|\bshort\b/i,
    reply: (app) => {
      if (app.workout.status === 'finished') return answer(FINISHED, 'Your next one can be shorter too. Just ask on the day.', 'Looking at today');
      const active = app.workout.status === 'active';
      // Whatever has been started stays; so does enough to make a workout.
      const keep = Math.max(2, (currentSet(app)?.blockIndex ?? 0) + 1);
      const drop = app.workout.blocks.slice(keep);
      if (!drop.length) return answer('It’s already the short one.', 'You can stop whenever you like, and what you did still counts.', 'Looking at today');
      const rest = minutesLeft({ ...app, workout: { ...app.workout, blocks: app.workout.blocks.slice(0, keep) } });
      const gone = `the last ${drop.length === 1 ? 'exercise' : `${count(drop.length)} exercises`}`;
      return {
        looking: drop.map((block) => targets.block(block.id)), lookingSay: 'Looking for what can wait',
        steps: [
          ...drop.map((block) => ({
            target: targets.block(block.id), say: `${MOVES[block.move].name} can wait`,
            apply: (now: AppState) => ({ ...now, workout: { ...now.workout, blocks: now.workout.blocks.filter((item) => item.id !== block.id) } }),
          })),
          ...(active ? [] : [{ target: targets.minutes, say: 'Down to 20 minutes', apply: (now: AppState) => ({ ...now, workout: { ...now.workout, minutes: 20 } }) }]),
        ],
        headline: active ? `About ${rest} minutes to go now.` : 'Today fits in 20 minutes now.', why: active ? `I left out ${gone}. What you’ve done still counts.` : `I kept the two that matter most and left out ${gone} for today.`,
        undoneSay: 'The full workout is back.', mark: 'Coach made today shorter',
        // The exercises left out come back in their old places. Every set logged or changed since stays as it is.
        undo: (now, before) => ({
          ...now,
          workout: { ...now.workout, minutes: before.workout.minutes, blocks: before.workout.blocks.map((block) => now.workout.blocks.find((item) => item.id === block.id) ?? block) },
        }),
      };
    },
  },
  {
    id: 'why-today', page: 'today', opener: 'Why this workout?', say: 'Why am I doing this one today?', match: /$^/, ask: /why.*(this|today|workout|doing|exercise)/i,
    reply: () => answer('Today is legs and pushing.', 'You did a full session on Monday, so two days’ rest makes this a good day for it.', 'Looking at your week'),
  },
  moveDay('fri', 'sat', 'move-day'),
  addWalk('sun', 'add-walk'),
  {
    id: 'just-squats', page: 'progress', opener: 'Just show my squats', say: 'Can you just show my squats?', match: /(show|only|just|filter).*squat|squats? only/i, near: /squat|filter|\bshow\b/i,
    reply: () => ({
      looking: [targets.chart], lookingSay: 'Picking out your squats',
      steps: [{ target: targets.chart, say: 'Showing only squats', apply: (now) => ({ ...now, progress: { ...now.progress, lift: 'squat' } }) }],
      headline: 'Here are just your squats.', why: 'They’ve climbed most weeks. Nice, steady work.',
      undoneSay: 'Everything is back on the chart.', undo: (now, before) => ({ ...now, progress: before.progress }), mark: 'Coach is showing squats',
    }),
  },
  {
    id: 'my-month', page: 'progress', opener: 'How was my month?', say: 'How was my month?', match: /(show|open).*month/i, ask: /month|how am i doing|how did i do|my progress/i, near: /month|progress/i,
    reply: () => ({
      looking: [targets.chart], lookingSay: 'Adding up your month',
      steps: [{ target: targets.chart, say: 'Opening your month', apply: (now) => ({ ...now, progress: { ...now.progress, range: 'month' } }) }],
      headline: 'Your strongest month so far.', why: 'More weight than last month, and you moved on more days.',
      undoneSay: 'Back to this week.', undo: (now, before) => ({ ...now, progress: before.progress }), mark: 'Coach opened your month',
    }),
  },
];

const UNKNOWN: Intent = {
  id: 'unknown', page: null, say: '', opener: '', match: /$^/,
  reply: (app) => answer('I can’t do that one yet.', 'Here’s what I can change for you on this page.', 'Thinking it over', { offers: OPENERS[app.page] }),
};

/** Suggested ways to start, by page. The first is also what the sample voice says there. */
export const OPENERS: Readonly<Record<PageId, readonly IntentId[]>> = {
  workout: ['swap-sets', 'lighter', 'longer-rest', 'unwell', 'add-weight', 'how-to'],
  today: ['shorter', 'why-today', 'tired', 'unwell'],
  plan: ['move-day', 'add-walk'],
  progress: ['just-squats', 'my-month'],
};
/** Offered when the person pauses a workout. */
export const PAUSE_OPENERS: readonly IntentId[] = ['unwell', 'not-working', 'sore', 'longer-rest', 'stop-here'];
export const PAUSE_LINE = 'Take your time. Is something not right?';

export const GREETING: Readonly<Record<PageId, string>> = {
  workout: 'How are these sets feeling?',
  today: 'What would make today easier?',
  plan: 'Want to change your week?',
  progress: 'What would you like to see?',
};

const DAYS = WEEK.map((day) => day.id);
export function intentById(id: IntentId): Intent {
  const [kind, days = ''] = id.split(':');
  const [from, to] = days.split('>') as DayId[];
  if (kind === 'move' && DAYS.includes(from) && DAYS.includes(to)) return moveDay(from, to);
  if (kind === 'walk' && DAYS.includes(from)) return addWalk(from);
  if (kind === 'swap' && days in MOVES) return swapTo(days as MoveId);
  return INTENTS.find((item) => item.id === id) ?? UNKNOWN;
}

const plain = (id: IntentId, make: (app: AppState) => Reply): Intent => ({ id, page: null, say: '', opener: '', match: /$^/, reply: make });
/** Nothing changes until the person picks one. */
const unsure = (headline: string, offers: readonly IntentId[], why = 'I haven’t changed anything. Pick one, or say it another way.') => plain('unsure', () => answer(headline, why, 'Thinking it over', { offers }));

const QUESTION = /^(so |and |but |ok(ay)? |hey |um )?(what|when|why|how|which|who|where|should|is|are|am|do|does|did|will|have|has)\b/i;
const HOLD_ON = /\b(don.?t|do not|never|not) (stop|finish|end|swap|change|move|add|make|cancel|touch)|\bnot yet\b/i;
/** Exercises by the words people use, to notice when they mean another one than the coach would change. */
const NAMED: readonly (readonly [RegExp, readonly MoveId[]])[] = [
  [/push.?ups?|press.?ups?/i, ['push-up']], [/deadlift|\brdls?\b/i, ['romanian-deadlift']], [/\brows?\b|rowing/i, ['bent-over-row']], [/squat/i, ['dumbbell-squat', 'bodyweight-squat']],
];

/**
 * Reads a request in the person's own words. How they feel comes first. A question is answered, never acted on.
 * A clear request goes ahead; anything close but unclear is offered back as a choice, with nothing changed.
 */
export function readRequest(text: string, page: PageId, app?: AppState): Intent {
  const words = text.trim().replace(/[‘’]/g, '’');
  const exact = INTENTS.find((item) => item.say === words || item.opener === words);
  if (exact) return exact;
  const upTo = /feel up to/i.test(words);
  for (const id of ['unwell', 'sore'] as const) if (!upTo && intentById(id).match.test(words)) return intentById(id);
  if (HOLD_ON.test(words)) return plain('no-change', () => answer('Okay, nothing changes.', 'Carry on whenever you’re ready. I’m here if you need me.', 'I’m with you'));

  const nearby = (list: readonly Intent[]) => [...list].sort((a, b) => Number(b.page === page) - Number(a.page === page));
  if (QUESTION.test(words)) {
    const answers = nearby(INTENTS.filter((item) => item.ask?.test(words)));
    if (answers.length) return answers[0];
    const close = nearby(INTENTS.filter((item) => item.match.test(words) || item.near?.test(words))).slice(0, 3);
    return close.length ? unsure('Would one of these help?', close.map((item) => item.id)) : UNKNOWN;
  }

  const days = DAYS.map((id) => ({ id, at: words.search(new RegExp(`\\b${nameOf(id)}`, 'i')) })).filter((day) => day.at >= 0).sort((a, b) => a.at - b.at).map((day) => day.id);
  if (/\btoday\b/i.test(words) && /\b(move|push|shift|swap|resched)/i.test(words) && days.length === 1) return moveDay('wed', days[0]);
  if (/\b(move|shift|push|resched\w*|switch|swap)\b/i.test(words) && days.length === 2) return moveDay(days[0], days[1]);
  if (/\b(cancel|skip|remove|delete)\b/i.test(words) && days.length) return unsure('I can’t take a workout off your plan yet.', days[0] === 'fri' ? ['move-day'] : [], 'I can move it to another day, if that helps.');
  if (/\bwalk/i.test(words) && /\b(add|put|plan|schedule)\b/i.test(words)) return days.length ? addWalk(days[0]) : intentById('add-walk');
  if (/\bwalk/i.test(words) && days.length) return unsure(`A walk on ${nameOf(days[0])}? Good idea.`, [`walk:${days[0]}`], 'Shall I put it on your plan?');

  const minutes = Number(words.match(/(\d+) ?min/i)?.[1] ?? (/\b(ten|five|fifteen) min/i.test(words) ? 10 : 20));
  if (minutes < 20) return unsure('Twenty minutes is the shortest I can make it.', ['shorter'], 'You can stop at any point, and what you’ve done still counts.');
  const swap = intentById('swap-sets');
  const current = app && currentSet(app)?.set.move;
  // "Can I do calf raises instead?" names one of the easy exercises, so that one goes in.
  const easy = page === 'workout' && /instead|swap|rather|change|replace/i.test(words) ? GENTLE.find((id) => new RegExp(id.replace('-', '.?').replace(/s$/, ''), 'i').test(words)) : undefined;
  if (easy) return swapTo(easy);
  const named = swap.match.test(words) && !upTo ? NAMED.find(([word]) => word.test(words)) : undefined;
  if (named && current && !named[1].includes(current)) return unsure('I can only swap the exercise you’re on.', [], 'To change another one, open today on Plan and tap Swap.');

  const clear = nearby(INTENTS.filter((item) => item.match.test(words)));
  // Two different things at once is not clear, unless one of them belongs to this page.
  if (clear.length === 1 || (clear.length && clear[0].page === page && clear[1].page !== page)) return clear[0];
  const close = nearby(clear.length ? clear.filter((item) => item.id !== 'tired') : INTENTS.filter((item) => item.near?.test(words))).slice(0, 3);
  return close.length ? unsure('Did you mean one of these?', close.map((item) => item.id)) : UNKNOWN;
}
