// Voice coaching model: the sample app the coach works on, what it can do on each page, and how each change is
// applied and undone. Pure data and functions; nothing here draws or keeps time. Every workout, number and
// sentence is invented sample content.
import type { FigureMovement } from '../../shared/illustration';

export type PageId = 'today' | 'plan' | 'workout' | 'progress';

/* ---------------- the sample app ---------------- */

export type MoveId = 'goblet-squat' | 'push-up' | 'romanian-deadlift' | 'chair-squat' | 'hip-hinge';
export type Move = Readonly<{ id: MoveId; name: string; movement: FigureMovement; cue: string }>;

export const MOVES: Readonly<Record<MoveId, Move>> = {
  'goblet-squat': { id: 'goblet-squat', name: 'Goblet squat', movement: 'squat', cue: 'Sit down between your knees, then stand tall.' },
  'push-up': { id: 'push-up', name: 'Push-up', movement: 'push', cue: 'Keep one long line from head to heels.' },
  'romanian-deadlift': { id: 'romanian-deadlift', name: 'Romanian deadlift', movement: 'hinge', cue: 'Slide the weight down your legs, back long.' },
  'chair-squat': { id: 'chair-squat', name: 'Chair squat', movement: 'squat', cue: 'Tap the chair, then stand back up.' },
  'hip-hinge': { id: 'hip-hinge', name: 'Hip hinge', movement: 'hinge', cue: 'Soft knees. Push your hips back, then stand.' },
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

/** `active`: mid-workout, two of four goblet squat sets logged. Otherwise the workout is waiting to be started. */
export function sampleApp(page: PageId, active: boolean): AppState {
  return {
    page,
    workout: {
      title: 'Full-body strength', status: active ? 'active' : 'ready', minutes: 42, restSeconds: 90,
      blocks: [
        { id: 'squat', move: 'goblet-squat', sets: sets('squat', 'goblet-squat', 4, 8, 16, active ? 2 : 0) },
        { id: 'push', move: 'push-up', sets: sets('push', 'push-up', 3, 8, null) },
        { id: 'hinge', move: 'romanian-deadlift', sets: sets('hinge', 'romanian-deadlift', 3, 8, 20) },
        { id: 'chair', move: 'chair-squat', sets: sets('chair', 'chair-squat', 2, 10, null) },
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

const editSet = (app: AppState, id: string, edit: (item: SetItem) => SetItem): AppState => ({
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
  /** Follow-up requests offered as buttons under the answer. */
  offers?: readonly IntentId[];
  /** Someone may be unwell or in pain: the coach stops smiling, the advice is set larger, and a running clock waits. */
  calm?: boolean;
  /** A short sign on the page once the coach has closed. */
  mark?: string;
}>;

export type IntentId =
  | 'swap-sets' | 'lighter' | 'longer-rest' | 'add-weight' | 'unwell' | 'sore' | 'not-working' | 'stop-here'
  | 'shorter' | 'why-today' | 'move-day' | 'add-walk' | 'just-squats' | 'my-month' | 'unknown';

export type Intent = Readonly<{
  id: IntentId;
  /** The page the change happens on. The coach goes there first when it is somewhere else. Null: anywhere. */
  page: PageId | null;
  /** What the person says out loud. */
  say: string;
  /** The same request as a short button. */
  opener: string;
  match: RegExp;
  reply: (app: AppState) => Reply;
}>;

const left = (app: AppState) => currentSet(app)?.block.sets.filter((item) => !item.done) ?? [];
const setNumber = (app: AppState, id: string) => (currentSet(app)?.block.sets.findIndex((item) => item.id === id) ?? 0) + 1;
const count = (n: number) => (['no', 'one', 'two', 'three', 'four', 'five'][n] ?? String(n));
const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
const setsWord = (n: number) => (n === 1 ? 'set' : 'sets');

/** Restores sets as they were, except any the person has logged since the change. */
const restoreSets = (now: AppState, before: AppState): AppState => {
  const was = new Map(before.workout.blocks.flatMap((block) => block.sets).map((item) => [item.id, item]));
  return {
    ...now,
    workout: { ...now.workout, blocks: now.workout.blocks.map((block) => ({ ...block, sets: block.sets.map((item) => (item.done ? item : was.get(item.id) ?? item)) })) },
  };
};

const answer = (headline: string, why: string, lookingSay: string, extra?: Partial<Reply>): Reply =>
  ({ looking: [], lookingSay, steps: [], headline, why, ...extra });

export const INTENTS: readonly Intent[] = [
  {
    id: 'swap-sets', page: 'workout', opener: 'Swap my last sets',
    say: 'I don’t really feel up to doing these last two sets. Can we swap these out?',
    match: /swap|instead|last (two|2|few) sets|replace|different (exercise|move)/i,
    reply: (app) => {
      const rest = left(app);
      if (!rest.length || rest.every((item) => item.move === 'hip-hinge')) {
        return answer('These are already the gentle version.', 'You can also take a longer rest, or stop here for today. Both are fine.', 'Looking at your sets', { offers: ['longer-rest', 'stop-here'] });
      }
      return {
        looking: rest.map((item) => targets.set(item.id)),
        lookingSay: `Looking at your last ${rest.length === 1 ? 'set' : `${count(rest.length)} sets`}`,
        steps: rest.map((item) => ({
          target: targets.set(item.id), say: `Swapping set ${setNumber(app, item.id)}`,
          apply: (now) => editSet(now, item.id, (old) => ({ ...old, move: 'hip-hinge', kg: null, reps: 8 })),
        })),
        headline: `${capital(count(rest.length))} easy ${setsWord(rest.length)} of hip hinges instead.`,
        why: 'No weight, and a rest for your thighs. Your finished sets still count.',
        undoneSay: 'Your squats are back.', undo: restoreSets, mark: `Coach swapped ${count(rest.length)} ${setsWord(rest.length)}`,
      };
    },
  },
  {
    id: 'lighter', page: 'workout', opener: 'Make it lighter', say: 'This feels heavy. Can we go lighter?', match: /light|heavy|easier|too hard/i,
    reply: (app) => {
      const rest = left(app).filter((item) => item.kg !== null);
      if (!rest.length) return answer('There’s no weight on this one.', 'Try fewer reps, or go a little slower and stop when you like.', 'Looking at your weight', { offers: ['swap-sets', 'longer-rest'] });
      const next = Math.max(4, Math.round(((rest[0].kg ?? 0) * 0.75) / 2) * 2);
      return {
        looking: rest.map((item) => targets.set(item.id)), lookingSay: 'Looking at your weight',
        steps: rest.map((item) => ({ target: targets.set(item.id), say: `Set ${setNumber(app, item.id)}, down to ${next} kg`, apply: (now) => editSet(now, item.id, (old) => ({ ...old, kg: next })) })),
        headline: `Down to ${next} kg from here.`, why: 'Same movement, same reps. We’ll see how it feels.',
        undoneSay: `Back to ${rest[0].kg} kg.`, undo: restoreSets, mark: `Coach set ${next} kg`,
      };
    },
  },
  {
    id: 'longer-rest', page: 'workout', opener: 'Longer rests', say: 'I need a bit longer between sets.', match: /rest|longer|break|breath/i,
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
    id: 'add-weight', page: 'workout', opener: 'Should I add weight?', say: 'Should I add weight for my next set?', match: /add weight|more weight|go up|heavier/i,
    reply: (app) => {
      const kg = currentSet(app)?.set.kg ?? null;
      return answer(kg === null ? 'Stay with bodyweight today.' : `Stay at ${kg} kg today.`, 'Your last two reps slowed down. If all eight feel steady next time, we’ll go up a little.', 'Looking at your last set');
    },
  },
  {
    id: 'unwell', page: null, opener: 'I’m not feeling well', say: 'I’m not feeling very well.', match: /not feeling|unwell|sick|\bill\b|dizzy|faint|chest|(catch|short of) (my )?breath|can.?t breathe/i,
    reply: (app) => answer('Let’s stop and look after you.', 'Sit down and sip some water. If you have chest pain, feel faint or can’t catch your breath, get medical help now.', 'I’m with you',
      { calm: true, ...(app.workout.status === 'active' ? { offers: ['stop-here', 'longer-rest'] } : null) }),
  },
  {
    id: 'sore', page: null, opener: 'Something hurts', say: 'My knee is a bit sore.', match: /hurt|pain|sore|ache|aching|twinge/i,
    reply: (app) => answer('Let’s go easy on that today.', 'Leave out anything that hurts. If it’s sharp, swollen or still there tomorrow, ask a doctor.', 'I’m with you',
      { calm: true, ...(app.workout.status === 'active' ? { offers: ['swap-sets', 'longer-rest', 'stop-here'] } : null) }),
  },
  {
    id: 'not-working', page: 'workout', opener: 'This isn’t working for me', say: 'This isn’t working for me.', match: /isn.?t working|not working|don.?t like|boring/i,
    reply: () => answer('Thanks for telling me. What would help?', 'Pick one and I’ll change it now, or tell me in your own words.', 'Looking at your workout', { offers: ['swap-sets', 'lighter', 'longer-rest'] }),
  },
  {
    id: 'stop-here', page: 'workout', opener: 'Stop here for today', say: 'I’d like to stop here for today.', match: /stop|finish|done for today|end (the )?workout/i,
    reply: (app) => {
      const { done } = setTotals(app);
      return {
        looking: [targets.finish], lookingSay: 'Saving what you’ve done',
        steps: [{ target: targets.finish, say: 'Wrapping up your workout', apply: (now) => ({ ...now, workout: { ...now.workout, status: 'finished' } }) }],
        headline: 'Good call. That’s today done.', why: done > 0 ? 'What you did is saved.' : 'Nothing lost. Your workout will be here when you’re ready.',
        undoneSay: 'You’re back in your workout.', mark: 'Coach finished your workout',
        undo: (now, before) => ({ ...now, workout: { ...now.workout, status: before.workout.status } }),
      };
    },
  },
  {
    id: 'shorter', page: 'today', opener: 'I only have 20 minutes', say: 'I’ve only got twenty minutes today.', match: /(20|twenty|ten|10|fifteen|15) ?min|short|less time|quick/i,
    reply: (app) => {
      const drop = app.workout.blocks.slice(2);
      if (!drop.length) return answer('It’s already the short one.', 'Two movements, about twenty minutes.', 'Looking at today');
      return {
        looking: drop.map((block) => targets.block(block.id)), lookingSay: 'Looking for what can wait',
        steps: [
          ...drop.map((block) => ({
            target: targets.block(block.id), say: `${MOVES[block.move].name} can wait`,
            apply: (now: AppState) => ({ ...now, workout: { ...now.workout, blocks: now.workout.blocks.filter((item) => item.id !== block.id) } }),
          })),
          { target: targets.minutes, say: 'Down to 20 minutes', apply: (now: AppState) => ({ ...now, workout: { ...now.workout, minutes: 20 } }) },
        ],
        headline: 'Today fits in 20 minutes now.', why: 'I kept the two that matter most. The others move to Friday.',
        undoneSay: 'The full workout is back.', mark: 'Coach made today shorter',
        undo: (now, before) => ({ ...now, workout: { ...now.workout, minutes: before.workout.minutes, blocks: before.workout.blocks } }),
      };
    },
  },
  {
    id: 'why-today', page: 'today', opener: 'Why this workout?', say: 'Why am I doing this one today?', match: /why/i,
    reply: () => answer('Today is legs and pushing.', 'You did a full session on Monday, so two days’ rest makes this a good day for it.', 'Looking at your week'),
  },
  {
    id: 'move-day', page: 'plan', opener: 'Move Friday to Saturday', say: 'Can we move Friday’s workout to Saturday?', match: /move|friday|saturday|reschedule|another day/i,
    reply: (app) => {
      const friday = app.week.find((day) => day.id === 'fri')?.item;
      if (!friday) return answer('Friday is already free.', 'Your legs and back workout is on Saturday.', 'Looking at your week');
      return {
        looking: [targets.day('fri'), targets.day('sat')], lookingSay: 'Checking your weekend',
        steps: [{
          target: targets.day('sat'), say: 'Moving it to Saturday',
          apply: (now) => ({ ...now, week: now.week.map((day) => (day.id === 'fri' ? { ...day, item: null } : day.id === 'sat' ? { ...day, item: friday } : day)) }),
        }],
        headline: 'Legs and back is on Saturday now.', why: 'Friday is a rest day, so you’ll be fresh for it.',
        undoneSay: 'It’s back on Friday.', undo: (now, before) => ({ ...now, week: before.week }), mark: 'Coach moved Friday’s workout',
      };
    },
  },
  {
    id: 'add-walk', page: 'plan', opener: 'Add a Sunday walk', say: 'Could you add a walk on Sunday?', match: /walk|sunday|add/i,
    reply: (app) => {
      if (app.week.find((day) => day.id === 'sun')?.item) return answer('Sunday already has a walk.', 'Twenty minutes, at any pace you like.', 'Looking at Sunday');
      return {
        looking: [targets.day('sun')], lookingSay: 'Looking at Sunday',
        steps: [{
          target: targets.day('sun'), say: 'Adding a walk',
          apply: (now) => ({ ...now, week: now.week.map((day) => (day.id === 'sun' ? { ...day, item: { id: 'w-sun', title: 'Easy walk', minutes: 20, kind: 'walk' } } : day)) }),
        }],
        headline: 'A 20-minute walk is on Sunday.', why: 'Any pace you like. It counts towards your minutes.',
        undoneSay: 'Sunday is free again.', undo: (now, before) => ({ ...now, week: before.week }), mark: 'Coach added a walk',
      };
    },
  },
  {
    id: 'just-squats', page: 'progress', opener: 'Just show my squats', say: 'Can you just show my squats?', match: /squat|only|just show|filter/i,
    reply: () => ({
      looking: [targets.chart], lookingSay: 'Picking out your squats',
      steps: [{ target: targets.chart, say: 'Showing only squats', apply: (now) => ({ ...now, progress: { ...now.progress, lift: 'squat' } }) }],
      headline: 'Here are just your squats.', why: 'They’ve climbed most weeks. Nice, steady work.',
      undoneSay: 'Everything is back on the chart.', undo: (now, before) => ({ ...now, progress: before.progress }), mark: 'Coach is showing squats',
    }),
  },
  {
    id: 'my-month', page: 'progress', opener: 'How was my month?', say: 'How was my month?', match: /month|how (am|did|was)|doing/i,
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
  workout: ['swap-sets', 'lighter', 'longer-rest', 'add-weight', 'unwell'],
  today: ['shorter', 'why-today', 'unwell'],
  plan: ['move-day', 'add-walk'],
  progress: ['just-squats', 'my-month'],
};
/** Offered when the person pauses a workout. */
export const PAUSE_OPENERS: readonly IntentId[] = ['unwell', 'not-working', 'sore', 'longer-rest', 'stop-here'];
export const PAUSE_LINE = 'Taking a breather? I’m here if something’s not right.';

export const GREETING: Readonly<Record<PageId, string>> = {
  workout: 'How are these sets feeling?',
  today: 'What would make today easier?',
  plan: 'Want to change your week?',
  progress: 'What would you like to see?',
};

export const intentById = (id: IntentId): Intent => INTENTS.find((item) => item.id === id) ?? UNKNOWN;

/** Reads a request in the person's own words. Feeling unwell or sore always comes first, then this page, then the others. */
export function readRequest(text: string, page: PageId): Intent {
  const words = text.trim();
  const exact = INTENTS.find((item) => item.say === words || item.opener === words);
  if (exact) return exact;
  const unwell = intentById('unwell');
  if (unwell.match.test(words) && !/feel up to/i.test(words)) return unwell;
  const sore = intentById('sore');
  if (sore.match.test(words)) return sore;
  const heavier = intentById('add-weight');
  if (page === 'workout' && heavier.match.test(words)) return heavier;
  const matches = INTENTS.filter((item) => item.match.test(words));
  return matches.find((item) => item.page === page) ?? matches[0] ?? UNKNOWN;
}
