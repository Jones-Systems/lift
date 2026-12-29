// Voice coaching model: the sample app the coach works on, what it can do on each page, and how each change is
// applied and undone. Pure data and functions; nothing here draws or keeps time. Every workout, number and
// sentence is invented sample content.
export type PageId = 'today' | 'plan' | 'workout' | 'progress';

/* ---------------- the sample app ---------------- */

export type MoveId = 'dumbbell-squat' | 'push-up' | 'romanian-deadlift' | 'bent-over-row' | 'hip-hinge' | 'calf-raise' | 'bodyweight-squat';
/** `family` is how the Progress page counts it. `plural` is how a few of them are named in a sentence. */
export type Move = Readonly<{ id: MoveId; name: string; plural: string; family: 'squat' | 'push' | 'hinge'; cue: string; cues: readonly string[]; good: string }>;

export const MOVES: Readonly<Record<MoveId, Move>> = {
  'dumbbell-squat': { id: 'dumbbell-squat', name: 'Dumbbell squat', plural: 'dumbbell squats', family: 'squat', cue: 'Sit back, stand tall.', cues: ['Feet a little wider than your hips', 'Let the weights hang by your sides', 'Keep your whole foot on the floor'], good: 'Thighs and hips' },
  'push-up': { id: 'push-up', name: 'Push-up', plural: 'push-ups', family: 'push', cue: 'One long line from head to heels.', cues: ['Hands under your shoulders', 'Lower for two counts, then press', 'Drop to your knees whenever you like'], good: 'Chest, shoulders and arms' },
  'romanian-deadlift': { id: 'romanian-deadlift', name: 'Romanian deadlift', plural: 'Romanian deadlifts', family: 'hinge', cue: 'Slide the bar down your thighs.', cues: ['Soft knees that stay where they are', 'Push your hips straight back', 'Stop when your back wants to round'], good: 'Back of the legs and hips' },
  'bent-over-row': { id: 'bent-over-row', name: 'Bent-over row', plural: 'bent-over rows', family: 'hinge', cue: 'Draw the bar to your belly.', cues: ['Lean forward from the hips and stay there', 'Lead with your elbows', 'Lower slower than you lift'], good: 'Upper back and arms' },
  'hip-hinge': { id: 'hip-hinge', name: 'Hip hinge', plural: 'hip hinges', family: 'hinge', cue: 'Soft knees, hips back, then stand.', cues: ['Reach your hips towards the wall behind you', 'Keep your back long', 'Stand by squeezing your hips'], good: 'Back of the legs, easy on the knees' },
  'calf-raise': { id: 'calf-raise', name: 'Calf raise', plural: 'calf raises', family: 'squat', cue: 'Rise up, pause, lower slowly.', cues: ['Hold a wall or a chair if you like', 'Rise over your big toes', 'Let your heels touch before the next one'], good: 'Calves and balance, no knee bend' },
  'bodyweight-squat': { id: 'bodyweight-squat', name: 'Bodyweight squat', plural: 'bodyweight squats', family: 'squat', cue: 'Reach forward as you sit back.', cues: ['Only go as low as feels good', 'Knees follow your toes', 'Breathe out as you stand'], good: 'Same movement, no weight' },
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
  /** Said once this change is on the page, and on the way there when `before` is left out. */
  say: string;
  /** Said while the light is on its way, for a line that is only true once the change has landed. */
  before?: string;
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
  /** The one thing to do first, as a solid button of its own. */
  lead?: IntentId;
  /** The person has since done the same by hand, so there is nothing left to put back. */
  moot?: (now: AppState) => boolean;
  /** The set this logs, so its rest can start as it would after a tap. */
  logs?: string;
  /** This cannot wait: the way to call for help comes before everything else. */
  urgent?: boolean;
  /** Someone may be unwell or in pain: the coach stops smiling, the advice is set larger, and a running clock waits. */
  calm?: boolean;
  /** Only another look at the same numbers: nothing was changed, so this names the way back instead of Put back. */
  view?: string;
  /** A short sign on the page once the coach has closed. */
  mark?: string;
}>;

/** Where it hurts, as far as the coach can plan around it. */
export type Part = 'knee' | 'back' | 'shoulder' | 'hip';

export type IntentId =
  | 'swap-sets' | 'lighter' | 'longer-rest' | 'shorter-rest' | 'add-weight' | 'unwell' | 'sore' | 'tired' | 'not-working' | 'stop-here'
  | 'shorter' | 'why-today' | 'move-day' | 'add-walk' | 'just-squats' | 'my-month' | 'my-week'
  | 'how-to' | 'rest-length' | 'how-much-left' | 'stand-in' | 'skip' | 'heavier' | 'sit' | 'help' | 'open-history' | 'whats-next'
  | `hurt:${Part}` | `ease:${Part}` | `leave:${MoveId}` | `fewer:${MoveId}`
  | 'rest-today' | 'hurt-elsewhere' | 'health' | 'family' | 'pause' | 'resume' | 'hello' | 'thanks' | 'fine' | 'drink' | 'open-plan' | 'fact' | 'gym' | `open:${DayId}`
  | 'unknown' | 'unsure' | 'no-change' | `swap:${MoveId}` | `move:${DayId}>${DayId}` | `walk:${DayId}`;

export type Intent = Readonly<{
  id: IntentId;
  /** The page the change happens on. The coach goes there first when it is somewhere else. Null: anywhere. */
  page: PageId | null;
  /** A second page the change can be watched on, so the coach stays there when it is already open. */
  also?: PageId;
  /** Where it hurts, so a later swap keeps clear of it. */
  part?: Part;
  /** Opens the list of past workouts on Progress. */
  open?: 'history' | DayId;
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

/** Puts back exercises and sets the coach took out or changed. Anything logged since stays as it was done. */
const restoreBlocks = (made: readonly string[]) => (now: AppState, before: AppState): AppState => ({
  ...now,
  workout: {
    ...now.workout, minutes: before.workout.minutes,
    blocks: before.workout.blocks.map((was) => {
      const is = now.workout.blocks.find((block) => block.id === was.id);
      if (!is) return was;
      return { ...is, move: was.move, sets: was.sets.map((old) => { const item = is.sets.find((set) => set.id === old.id); return !item || (made.includes(old.id) && !item.done) ? old : item; }) };
    }),
  },
});
/** Takes a whole exercise out. Before the start, the workout gets shorter by its share. */
const dropBlock = (id: string) => (app: AppState): AppState => {
  const { blocks, minutes, status } = app.workout;
  const all = blocks.reduce((sum, block) => sum + block.sets.length, 0);
  const gone = blocks.find((block) => block.id === id)?.sets.length ?? 0;
  return { ...app, workout: { ...app.workout, minutes: status === 'ready' ? Math.round(minutes * (1 - gone / all)) : minutes, blocks: blocks.filter((block) => block.id !== id) } };
};
/** "rows", "deadlifts or rows", "deadlifts, rows or push-ups". */
const eitherOf = (names: readonly string[]) => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} or ${names[names.length - 1]}`);

/** The sample months, as the Progress page adds them up. */
const MONTH = ['September was your highest month so far.', '8,640 kg over 11 workouts, 3,440 kg more than August. October has just begun.'] as const;

const answer = (headline: string, why: string, lookingSay: string, extra?: Partial<Reply>): Reply =>
  ({ looking: [], lookingSay, steps: [], headline, why, ...extra });

/** About two and a half minutes for a set and its rest. */
const minutesLeft = (app: AppState) => { const { done, total } = setTotals(app); return Math.max(5, Math.round((total - done) * 2.5)); };
const dayOf = (app: AppState, id: DayId) => app.week.find((day) => day.id === id)!;
const nameOf = (id: DayId) => WEEK.find((day) => day.id === id)!.long;

const TODAY = WEEK.find((day) => day.today)!.id;
/** The workout the Workout page runs. It was planned for today, and may since have been moved. */
export const TODAYS = 'w-wed';
/** Days still to come this week with nothing on them. */
const freeAfter = (app: AppState): DayId[] => app.week.filter((day, index) => !day.item && index > app.week.findIndex((one) => one.today)).map((day) => day.id);

/** Moves one day's workout to another free day. */
function moveDay(from: DayId, to: DayId, id: IntentId = `move:${from}>${to}`): Intent {
  const [here, there] = [nameOf(from), nameOf(to)];
  const now = from === TODAY;
  return {
    id, page: 'plan', also: now || to === TODAY ? 'today' : undefined, opener: now ? `Move it to ${there}` : to === TODAY ? `Bring ${here}’s back to today` : `Move ${here} to ${there}`, say: now ? `Can we move today’s workout to ${there}?` : `Can we move ${here}’s workout to ${there}?`, match: /$^/,
    near: from === 'fri' ? /\bmove\b|resched|another day|friday|cancel|skip/i : undefined,
    reply: (app) => {
      const item = dayOf(app, from).item;
      if (!item) return answer(`${here} is already free.`, 'There’s no workout to move that day.', 'Looking at your week');
      if (dayOf(app, from).done) return answer(`${here}’s workout is already done.`, 'It’s saved in your history.', 'Looking at your week');
      if (now && app.workout.status === 'finished') return answer(FINISHED, 'It’s saved in your history.', 'Looking at your week', { offers: ['whats-next'] });
      if (now && app.workout.status === 'active') return answer('You’ve already started this one.', 'You can stop here. What you’ve done is saved.', 'Looking at your week', { offers: ['stop-here', 'shorter'] });
      if (dayOf(app, to).item) return answer(`${there} already has a workout.`, 'I’d rather not put two on one day. Does a free day suit you?', 'Looking at your week', { offers: freeAfter(app).slice(0, 3).map((day): IntentId => `move:${from}>${day}`) });
      const own = app.week.find((day) => day.item?.id === TODAYS);
      if (to === TODAY && item.kind === 'strength' && item.id !== TODAYS && own) return answer(`${item.title} stays on ${here} for now.`, `${own.item!.title} is the one set up for today. I can bring it back from ${own.long}.`, 'Looking at your week', { offers: [`move:${own.id}>${TODAY}`] });
      if (WEEK.findIndex((day) => day.id === to) < WEEK.findIndex((day) => day.today)) return answer(`${there} has already passed.`, 'Pick any free day from today on.', 'Looking at your week');
      return {
        looking: [targets.day(from), targets.day(to)], lookingSay: `Checking your ${there}`,
        steps: [{
          target: targets.day(to), say: `Moving it to ${there}`,
          apply: (now) => ({ ...now, week: now.week.map((day) => (day.id === from ? { ...day, item: null } : day.id === to ? { ...day, item } : day)) }),
        }],
        headline: id === 'rest-today' ? 'Today is a rest day.' : to === TODAY ? `${item.title} is back on today.` : `${item.title} is on ${there} now.`, why: id === 'rest-today' ? `${item.title} is on ${there} now. Rest well.` : now ? 'Today is a rest day instead.' : `${here} is a rest day instead.`,
        instead: id === 'rest-today' || now ? freeAfter(app).filter((day) => day !== to).slice(0, 2).map((day): IntentId => `move:${from}>${day}`) : undefined,
        moot: (state) => dayOf(state, from).item?.id === item.id,
        undoneSay: `It’s back on ${now ? 'today' : here}.`, mark: now ? `Coach moved today’s workout` : `Coach moved ${here}’s workout`,
        undo: (now) => ({ ...now, week: now.week.map((day) => (day.id === from ? { ...day, item } : day.id === to && day.item?.id === item.id ? { ...day, item: null } : day)) }),
      };
    },
  };
}

/** Puts an easy walk on a free day. */
function addWalk(on: DayId, id: IntentId = `walk:${on}`): Intent {
  const name = nameOf(on);
  return {
    id, page: 'plan', opener: on === TODAY ? 'Add a walk today' : `Add a ${name} walk`, say: `Could you add a walk on ${name}?`, match: /$^/, near: on === 'sun' ? /\bwalk/i : undefined,
    reply: (app) => {
      const has = dayOf(app, on).item;
      if (has) return answer(has.kind === 'walk' ? `${name} already has a walk.` : `${name} already has a workout.`, has.kind === 'walk' ? 'Twenty minutes, at any pace you like.' : 'A walk as well is always fine. Go when you feel like it.', `Looking at ${name}`);
      return {
        looking: [targets.day(on)], lookingSay: `Looking at ${name}`,
        steps: [{
          target: targets.day(on), say: 'Adding a walk',
          apply: (now) => ({ ...now, week: now.week.map((day) => (day.id === on ? { ...day, item: { id: `w-walk-${on}`, title: 'Easy walk', minutes: 20, kind: 'walk' } } : day)) }),
        }],
        headline: on === TODAY ? 'A 20-minute walk is on today’s plan.' : `A 20-minute walk is on ${name}.`, why: 'Any pace you like. It counts towards your minutes.',
        undoneSay: `${name} is free again.`, mark: 'Coach added a walk',
        undo: (now) => ({ ...now, week: now.week.map((day) => (day.id === on && day.item?.id === `w-walk-${on}` ? { ...day, item: null } : day)) }),
      };
    },
  };
}

/** Which exercises ask something of a sore place, and what can stand in for them. */
const STRAINS: Readonly<Record<Part, Readonly<{ moves: readonly MoveId[]; standIn: MoveId }>>> = {
  knee: { moves: ['dumbbell-squat', 'bodyweight-squat'], standIn: 'calf-raise' },
  back: { moves: ['dumbbell-squat', 'romanian-deadlift', 'bent-over-row', 'hip-hinge'], standIn: 'calf-raise' },
  shoulder: { moves: ['push-up', 'bent-over-row', 'dumbbell-squat'], standIn: 'bodyweight-squat' },
  hip: { moves: ['dumbbell-squat', 'bodyweight-squat', 'romanian-deadlift', 'hip-hinge', 'bent-over-row'], standIn: 'calf-raise' },
};
const todo = (block: Block) => block.sets.some((item) => !item.done);

/** Someone says where it hurts. Advice first; nothing changes until they say so. */
function hurt(part: Part, id: IntentId = `hurt:${part}`): Intent {
  return {
    id, part, page: null, opener: `My ${part}`, say: `My ${part} hurts.`, match: /$^/,
    reply: (app) => {
      const over = app.workout.status === 'finished';
      return answer(over ? `Give your ${part} a rest for now.` : `Let’s give your ${part} a rest.`, 'If it’s sharp, swollen or came on suddenly, stop and see a doctor. Never work through pain.', 'I’m with you',
        { calm: true, offers: over ? ['whats-next'] : app.workout.status === 'active' ? [`ease:${part}`, 'stop-here'] : [`ease:${part}`] });
    },
  };
}

/** Takes the load off a sore place: the exercise in hand is swapped, and later ones that strain it are left out. */
function ease(part: Part): Intent {
  return {
    id: `ease:${part}`, part, page: 'workout', also: 'today', opener: `Go easy on my ${part}`, detail: 'Swap or leave out what strains it', say: `Can you go easy on my ${part}?`, match: /$^/,
    reply: (app) => {
      const { moves, standIn } = STRAINS[part];
      const { blocks, status } = app.workout;
      const strained = status === 'finished' ? [] : blocks.filter((block) => todo(block) && block.sets.some((item) => !item.done && moves.includes(item.move)));
      if (!strained.length) return answer(`Nothing left today strains your ${part}.`, 'If it still hurts, stop. What you’ve done counts.', 'Going through your exercises', { offers: status === 'active' ? ['stop-here'] : undefined });
      const here = strained.find((block) => block === (currentSet(app)?.block ?? null));
      const later = strained.filter((block) => block !== here);
      const to = MOVES[standIn];
      const made = { move: standIn, kg: null, reps: 8 };
      const mine = here?.sets.filter((item) => !item.done && moves.includes(item.move)) ?? [];
      const whole = here && mine.length === here.sets.length;
      const swapAll = (now: AppState): AppState => ({ ...now, workout: { ...now.workout, blocks: now.workout.blocks.map((block) => (block.id === here?.id ? { ...block, move: standIn, sets: block.sets.map((item) => ({ ...item, ...made })) } : block)) } });
      const swaps: Step[] = !here ? [] : whole ? [{ target: targets.block(here.id), before: `Changing to ${to.plural}`, say: `${capital(to.plural)} instead`, apply: swapAll }]
        : mine.map((item) => ({ target: targets.set(item.id), before: `Changing set ${setNumber(app, item.id)}`, say: `Set ${setNumber(app, item.id)} is now ${to.plural}`, apply: (now) => editSet(now, item.id, (old) => ({ ...old, ...made })) }));
      const gone = eitherOf(later.map((block) => MOVES[block.move].plural));
      return {
        looking: [...(whole && here ? [targets.block(here.id)] : mine.map((item) => targets.set(item.id))), ...later.map((block) => targets.block(block.id))], lookingSay: `Checking what strains your ${part}`,
        steps: [...swaps, ...later.map((block) => ({ target: targets.block(block.id), say: `No ${MOVES[block.move].plural} today`, apply: dropBlock(block.id) }))],
        headline: here ? `${capital(to.plural)} instead of ${MOVES[mine[0].move].plural}.` : `No ${gone} today.`,
        why: `${here && gone ? `No ${gone} today. ` : ''}Stop if anything still hurts.`,
        undoneSay: 'Your workout is as it was.', undo: restoreBlocks(mine.map((item) => item.id)), mark: `Coach eased the load on your ${part}`,
        // After Put back the same way out is still there.
        offers: [`ease:${part}`, ...(status === 'active' ? ['stop-here' as const] : [])],
      };
    },
  };
}

/** Leaves one exercise out, or what is left of it. */
function leaveOut(move: MoveId | null, id: IntentId = move ? `leave:${move}` : 'skip'): Intent {
  const words = move ? MOVES[move].plural : 'this one';
  return {
    id, page: 'workout', also: 'today', opener: move ? `Leave out ${words}` : 'Skip this exercise', say: move ? `Leave out the ${words} today.` : 'Can we skip this exercise?',
    match: move ? /$^/ : /\bskip\b|leave (this|these|it) out|(next|another) exercise|\bmove on\b/i,
    reply: (app) => {
      if (app.workout.status === 'finished') return answer(FINISHED, 'There’s nothing left to skip.', 'Looking at your exercises');
      const block = move ? app.workout.blocks.find((item) => item.move === move && todo(item)) : currentSet(app)?.block;
      if (!block) return answer(`There are no ${words} left today.`, 'What else can I change?', 'Looking at your exercises');
      const others = app.workout.blocks.filter((item) => item !== block && todo(item));
      if (!others.length) return answer('That’s your last exercise.', 'Stop here if you’ve had enough. What you’ve done counts.', 'Looking at your exercises', { offers: app.workout.status === 'active' ? ['stop-here', 'lighter'] : undefined });
      const some = block.sets.some((item) => item.done);
      const name = MOVES[block.move].plural;
      const current = block === currentSet(app)?.block;
      return {
        looking: [targets.block(block.id)], lookingSay: `Looking at your ${name}`,
        steps: [{
          target: targets.block(block.id), say: some ? `Leaving the rest of your ${name}` : `Leaving out ${name}`,
          apply: some ? (now) => ({ ...now, workout: { ...now.workout, blocks: now.workout.blocks.map((item) => (item.id === block.id ? { ...item, sets: item.sets.filter((set) => set.done) } : item)) } }) : dropBlock(block.id),
        }],
        headline: current && app.workout.status === 'active' ? `On to ${MOVES[others[0].move].plural}.` : `No ${name} today.`, why: some ? 'The sets you did still count.' : 'The rest of your workout is the same.',
        undoneSay: `Your ${name} are back.`, undo: restoreBlocks([]), mark: some ? `Coach moved on to ${MOVES[others[0].move].plural}` : `Coach left out ${name}`,
      };
    },
  };
}

/** Fewer reps of one exercise, for a move nothing easier can stand in for. */
function fewer(move: MoveId): Intent {
  const { plural } = MOVES[move];
  const reps = 5;
  return {
    id: `fewer:${move}`, page: 'workout', also: 'today', opener: `Fewer ${plural}`, detail: `Sets of ${count(reps)}`, say: `Fewer ${plural}, please.`, match: /$^/,
    reply: (app) => {
      const block = app.workout.blocks.find((item) => item.move === move && todo(item));
      const mine = app.workout.status === 'finished' ? [] : block?.sets.filter((item) => !item.done && item.reps > reps) ?? [];
      if (!block || !mine.length) return answer(`There are no ${plural} to cut down.`, 'What else can I change?', 'Looking at your exercises');
      const ids = mine.map((item) => item.id);
      return {
        looking: [targets.block(block.id)], lookingSay: `Looking at your ${plural}`,
        steps: [{ target: targets.block(block.id), say: `Down to ${count(reps)} each set`, apply: (now) => ids.reduce((next, id) => editSet(next, id, (old) => ({ ...old, reps })), now) }],
        headline: `Sets of ${count(reps)} ${plural} now.`, why: 'Stop sooner whenever you like.', undoneSay: `Your ${plural} are as they were.`, undo: restoreSets({ reps }, ids), mark: `Coach cut down your ${plural}`,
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
    match: main ? /\bswap\b(?! (sides|legs|arms))|\breplace\b|different (exercise|move)|feel up to/i : /$^/, near: main ? /instead|last (two|2|few) sets|change (this|these)|something else/i : undefined,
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
          target: targets.set(item.id), before: `Changing set ${setNumber(app, item.id)}`, say: `Set ${setNumber(app, item.id)} is now ${to.plural}`,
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
    id: 'lighter', page: 'workout', opener: 'Make it lighter', detail: 'Less weight, same reps', say: 'This feels heavy. Can we go lighter?', match: /\blighter\b|(too|feels?|bit) heavy|less weight|(lower|drop|reduce) the weight|\beasier\b|too hard|too much/i, near: /heavy|weight/i,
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
      return answer(`${move.name}: slow and steady.`, `${move.cues.join('. ')}. Follow the person on screen.`, 'Looking at your exercise');
    },
  },
  {
    id: 'how-much-left', page: null, opener: 'How much is left?', say: 'How much is left?', match: /$^/, ask: /when .*(finish|done|end|over)|how (much|many|long).*(left|to go|more|will (this|it|today)|does (this|it|today)|is (this|it|today))|(much|many) .*left/i,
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
    id: 'add-weight', page: 'workout', opener: 'Should I add weight?', say: 'Should I add weight for my next set?', match: /$^/, ask: /weight|heavier|how heavy|go up|\bkg\b/i,
    reply: (app) => {
      if (app.workout.status === 'finished') return answer(FINISHED, 'If today’s last reps felt steady, we’ll go up a little next time.', 'Looking at your sets');
      const now = currentSet(app);
      const kg = now?.set.kg ?? null;
      const did = now?.block.sets.filter((item) => item.done && item.move === now.set.move) ?? [];
      const logged = did.length ? `You’ve done ${count(did.length)} ${setsWord(did.length)} like this. ` : '';
      return answer(kg === null ? 'Bodyweight is right for this one.' : `Stay at ${kg} kg for now.`, kg === null ? 'If it feels easy, do two more reps instead.' : `${logged}If the last reps still feel easy, go up by 2 kg.`, 'Looking at your sets', { offers: ['heavier', 'how-to'] });
    },
  },
  {
    id: 'heavier', page: 'workout', opener: 'Make it harder', detail: 'A little more each set', say: 'Can we make it a bit harder?', match: /add (some )?weight|more weight|\bheavier\b|add \d+ ?(kg|kilos?)|\bharder\b|too easy|more (of a )?challenge/i,
    reply: (app) => {
      const rest = left(app);
      if (!rest.length) return answer(FINISHED, 'If today felt easy, tell me before your next one.', 'Looking at your sets');
      const { kg, reps } = rest[0];
      const made = kg === null ? { reps: reps + 2 } : { kg: kg + 2 };
      const now = kg === null ? `${reps + 2} reps` : `${kg + 2} kg`;
      const mine = rest.filter((item) => item.kg === kg);
      return {
        looking: mine.map((item) => targets.set(item.id)), lookingSay: 'Looking at your sets',
        steps: mine.map((item) => ({ target: targets.set(item.id), say: `Set ${setNumber(app, item.id)}, up to ${now}`, apply: (state) => editSet(state, item.id, (old) => ({ ...old, ...made })) })),
        headline: `Up to ${now} from here.`, why: 'Put it back if your last reps get shaky.',
        undoneSay: `Back to ${kg === null ? `${reps} reps` : `${kg} kg`}.`, undo: restoreSets(made, mine.map((item) => item.id)), mark: `Coach set ${now}`,
      };
    },
  },
  leaveOut(null),
  {
    id: 'unwell', page: null, opener: 'I’m not feeling well', detail: 'We stop and look after you', say: 'I’m not feeling very well.', match: /(not|n.t) feel(ing)? (very |so |too |that |really )?(well|good|great|right|ok)|\bunwell\b|(feel|feeling|being|am|i.?m|getting|been) (a bit |a little |really |very |so |quite )?(sick(?! of)|ill\b|awful|terrible|funny|strange|weak|shaky|clammy)|nause|vomit|throw(ing)? up|dizz|light.?head|breathless|(out|short) of breath|\bnumb(ness)?\b/i,
    reply: (app) => answer('Let’s stop and look after you.', 'Sit down and sip some water. If you have chest pain, feel faint or can’t catch your breath, get medical help now.', 'I’m with you',
      { calm: true, lead: 'help', offers: app.workout.status === 'active' ? ['sit', 'stop-here'] : app.workout.status === 'ready' ? ['sit', 'rest-today'] : ['sit'] }),
  },
  {
    id: 'sit', page: null, opener: 'Sit for a minute', say: 'I need to sit down for a minute.', match: /sit (down|for)|need a minute|give me a minute/i,
    reply: (app) => (app.workout.status === 'active'
      ? answer('Sit as long as you like.', 'Your workout is paused. Carry on only when you feel right again.', 'I’m with you', { calm: true, lead: 'help', offers: ['stop-here'] })
      : answer('Sit as long as you like.', 'There’s nothing you need to do right now.', 'I’m with you', { calm: true, lead: 'help', offers: [] })),
  },
  {
    id: 'help', page: null, opener: 'I need help now', say: 'I need help now.', match: /need (some )?help now|emergency|ambulance|call (for help|a doctor|someone)|\bchest\b.*(pain|hurt|tight|pressure|heavy)|(pain|hurt|tight|pressure).*\bchest\b|palpitat|heart.*(rac|pound|flutter|skip|hurt)|racing heart|(can.?t|cannot|hard to|trouble|struggl\w+ to) (catch my breath|breathe?)|(arm|face|side|leg)s?\b.*\bnumb\b|\bnumb\b.*(arm|face|side|leg)|(can.?t|cannot) feel my (left |right )?(arm|leg|face|hand|side)|(arm|face|side|hand)s?\b.*(gone dead|tingl)|(going to|about to|might) (faint|pass out)|(have |just )?(fainted|passed out)|blurr\w* vision|slurr/i,
    reply: (app) => answer('Stop now and call your emergency number.', 'Sit or lie down where someone can find you. If anyone is near, ask them to stay with you.', 'I’m with you', { calm: true, urgent: true, offers: app.workout.status === 'active' ? ['stop-here'] : [] }),
  },
  {
    id: 'sore', page: null, opener: 'Something hurts', detail: 'Knee, back, shoulder, hip', say: 'Something hurts.', match: /hurt|pain|\bsore\b|\baches?\b|aching|twinge|cramp|pulled|strain|sprain|tweak|\bstiff|\b(did|done) my \w+ in\b|^(ow+|ouch)\b/i,
    reply: (app) => answer('Where does it hurt?', 'If it’s sharp or came on suddenly, stop and see a doctor.', 'I’m with you',
      { calm: true, offers: ['hurt:knee', 'hurt:back', 'hurt:shoulder', 'hurt:hip', 'hurt-elsewhere', ...(app.workout.status === 'active' ? ['stop-here' as const] : [])] }),
  },
  {
    id: 'hurt-elsewhere', page: null, opener: 'Somewhere else', say: 'It hurts somewhere else.', match: /$^/,
    reply: (app) => answer('Leave out anything that hurts.', 'If it’s sharp, swollen or came on suddenly, stop and see a doctor.', 'I’m with you',
      { calm: true, offers: app.workout.status === 'active' ? ['skip', 'stop-here'] : app.workout.status === 'ready' ? ['shorter', 'rest-today'] : ['whats-next'] }),
  },
  {
    id: 'health', page: null, opener: 'A question about my health', say: '', match: /arthrit|osteopor|\btight(ness)?\b|swollen|swelling|\bfell\b|\bfallen\b|replacement|surger|operation|blood pressure|pregnan|blood thin\w+|tablets|medication|medicine|diabet|asthma|\bdoctor\b|\bphysio|injur|\bsafe\b|heart (condition|disease|problem)|\bi.?m \d\d\b|\b(ok|okay|alright|good idea) (to|for me to) (exercise|train|do|lift)/i,
    reply: (app) => answer('Thank you for telling me.', 'I can’t judge that from here. Please check with your doctor what’s right for you. Until then I can keep today gentle.', 'I’m with you',
      { calm: true, offers: app.workout.status === 'active' ? ['lighter', 'longer-rest', 'stop-here'] : app.workout.status === 'ready' ? ['shorter', 'rest-today'] : ['whats-next'] }),
  },
  { ...moveDay(TODAY, 'thu', 'rest-today'), opener: 'Rest today', detail: 'Move it to another day', say: 'I’d rather rest today.' },
  {
    id: 'tired', page: null, opener: 'I’m tired', detail: 'Make today easier', say: 'I’m really tired today.', match: /tired|exhaust|worn out|no energy|fatigue|not feeling it|low energy|sleepy|i.?m dying|knackered|shattered|slept (badly|poorly|terribly)|(bad|poor|no|terrible) (night|sleep)|(didn.?t|not|hardly) (sleep|slept)/i, ask: /tired|exhaust|no energy/i,
    reply: (app) => answer('Then let’s make it easier.', 'A gentle workout still counts, and so does a rest. What sounds right?', 'I’m with you',
      { offers: app.workout.status === 'active' ? ['longer-rest', 'lighter', 'stop-here'] : app.workout.status === 'ready' ? ['shorter', 'rest-today', 'lighter'] : ['whats-next'] }),
  },
  {
    id: 'not-working', page: 'workout', opener: 'This isn’t working for me', detail: 'Find something better', say: 'This isn’t working for me.', match: /isn.?t working|not working|don.?t like|boring|bored|\bi hate/i,
    reply: () => answer('Thanks for telling me. What would help?', 'Pick one and I’ll change it now, or tell me in your own words.', 'Looking at your workout', { offers: ['swap-sets', 'lighter', 'longer-rest'] }),
  },
  {
    id: 'stop-here', page: 'workout', opener: 'Stop here for today', detail: 'Save what you’ve done', say: 'I’d like to stop here for today.', match: /(stop|finish|end|wrap up).*(here|now|today|workout)|(like|want|need|have) to stop|^(please )?(can (i|we) )?(stop|finish)[.!?]?$|done for (today|the day)/i, near: /\bstop\b|\bfinish|\bi.?m done\b|\benough\b/i,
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
    id: 'open-history', page: 'progress', open: 'history', opener: 'Open my history', detail: 'Everything you’ve done', say: 'Can you open my last workout?', match: /\bhistory\b|(last|latest|previous|past|old) (workouts?|sessions?|time)|what i.?(ve)? (did|done)/i, ask: /\bhistory\b|(did|do).* (last (time|week)|yesterday|monday)/i,
    reply: () => answer('Here’s everything you’ve done.', 'The newest is on top. Tap a workout to see its sets.', 'Opening your history', { offers: ['whats-next', 'my-month'] }),
  },
  {
    id: 'whats-next', page: null, opener: 'What’s next?', detail: 'Your next workout', say: 'What’s next?', match: /next (workout|session)|coming up/i, ask: /next (workout|session|one)|what.?s next|coming up/i,
    reply: (app) => {
      const { status, title, minutes } = app.workout;
      if (status === 'ready') return answer(`${title}, today.`, `About ${minutes} minutes, whenever you’re ready.`, 'Looking at your week');
      const next = app.week.slice(app.week.findIndex((day) => day.today) + 1).find((day) => day.item);
      return next?.item ? answer(`${next.item.title}, on ${next.long}.`, `About ${next.item.minutes} minutes. You can move it on Plan.`, 'Looking at your week') : answer('Nothing else this week.', 'Next week starts on Monday.', 'Looking at your week');
    },
  },
  {
    id: 'shorter', page: 'today', also: 'workout', opener: 'I only have 20 minutes', detail: 'Keep what matters most', say: 'I’ve only got twenty minutes today.', match: /(20|twenty) ?min|\bshorter\b(?! (rest|break))|less time|short (on|of) time|(quick|short) (one|workout|version)/i, near: /\bmin(ute)?s?\b|\bquick|\btime\b|\bshort\b/i,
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
    reply: () => answer('It works your whole body.', 'You last trained on Monday, so your muscles have had a day to recover.', 'Looking at your week'),
  },
  moveDay('fri', 'sat', 'move-day'),
  addWalk('sun', 'add-walk'),
  {
    id: 'just-squats', page: 'progress', opener: 'Just show my squats', say: 'Can you just show my squats?', match: /(show|only|just|filter).*squat|squats? only/i, near: /squat|filter|\bshow\b/i,
    reply: () => ({
      looking: [targets.chart], lookingSay: 'Picking out your squats',
      steps: [{ target: targets.chart, say: 'Showing only squats', apply: (now) => ({ ...now, progress: { ...now.progress, lift: 'squat' } }) }],
      headline: 'Here are just your squats.', why: 'Tap any bar to see it on its own.',
      undoneSay: 'Everything is back on the chart.', view: 'Show everything again', undo: (now, before) => ({ ...now, progress: before.progress }), mark: 'Coach is showing squats',
    }),
  },
  {
    id: 'my-week', page: 'progress', opener: 'How was my week?', say: 'How was my week?', match: /(show|open).*week|show (me )?(everything|it all|all of it)|\ball (my )?(movements|exercises)/i, ask: /(how|what).*(lift|week)/i,
    reply: (app) => {
      const said = ['Here’s your week so far.', 'The weight you’ve lifted is on top, and your minutes are below.'] as const;
      if (app.progress.range === 'week' && app.progress.lift === 'all') return answer(said[0], said[1], 'Adding up your week');
      return {
        looking: [targets.chart], lookingSay: 'Adding up your week',
        steps: [{ target: targets.chart, say: 'Opening your week', apply: (now) => ({ ...now, progress: { range: 'week', lift: 'all' } }) }],
        headline: said[0], why: said[1], undoneSay: 'Back to where you were.', view: 'Back to the chart before', undo: (now, before) => ({ ...now, progress: before.progress }), mark: 'Coach opened your week',
      };
    },
  },
  {
    id: 'my-month', page: 'progress', opener: 'How was my month?', say: 'How was my month?', match: /(show|open).*month/i, ask: /month|how am i doing|how did i do|my progress/i, near: /month|progress/i,
    reply: (app) => (app.progress.range === 'month' && app.progress.lift === 'all' ? answer(...MONTH, 'Adding up your month') : {
      looking: [targets.chart], lookingSay: 'Adding up your month',
      steps: [{ target: targets.chart, say: 'Opening your month', apply: (now) => ({ ...now, progress: { range: 'month', lift: 'all' } }) }],
      headline: MONTH[0], why: MONTH[1],
      undoneSay: 'Back to where you were.', view: 'Back to the chart before', undo: (now, before) => ({ ...now, progress: before.progress }), mark: 'Coach opened your month',
    }),
  },
];

const UNKNOWN: Intent = {
  id: 'unknown', page: null, say: '', opener: '', match: /$^/,
  reply: (app) => answer('I’m not sure what you mean.', 'Could you say it another way? Or pick one of these.', 'Thinking it over', { offers: openersFor(app) }),
};

/** Suggested ways to start, by page. The first is also what the sample voice says there. */
export const OPENERS: Readonly<Record<PageId, readonly IntentId[]>> = {
  workout: ['swap-sets', 'lighter', 'longer-rest', 'sore', 'unwell', 'skip', 'add-weight', 'how-to'],
  today: ['shorter', 'why-today', 'tired', 'unwell'],
  plan: ['move-day', 'add-walk'],
  progress: ['just-squats', 'my-month', 'my-week', 'open-history'],
};
/** Only what can still be done: nothing about sets once the workout is over, or before it has begun. */
export function openersFor(app: AppState): readonly IntentId[] {
  const { status } = app.workout;
  if (app.page !== 'workout' && app.page !== 'today') return OPENERS[app.page];
  if (status === 'finished') return ['open-history', 'whats-next'];
  if (app.page === 'workout') return status === 'ready' ? ['shorter', 'sore', 'tired', 'how-to'] : OPENERS.workout.filter((id) => id !== 'lighter' || left(app).some((item) => item.kg !== null));
  return status === 'active' ? ['shorter', 'how-much-left', 'sore', 'unwell'] : OPENERS.today;
}
/** Offered when the person pauses a workout. */
export const PAUSE_OPENERS: readonly IntentId[] = ['unwell', 'sore', 'not-working', 'longer-rest', 'stop-here'];
export const PAUSE_LINE = 'Paused. Take your time.';

export const GREETING: Readonly<Record<PageId, string>> = {
  workout: 'How are these sets feeling?',
  today: 'What would make today easier?',
  plan: 'Want to change your week?',
  progress: 'What would you like to see?',
};

export const greetingFor = (app: AppState) => {
  if (app.page !== 'workout' && app.page !== 'today') return GREETING[app.page];
  if (app.workout.status === 'finished') return 'What would you like to see?';
  return app.page === 'workout' && app.workout.status === 'ready' ? GREETING.today : GREETING[app.page];
};

const PARTS: readonly (readonly [Part, RegExp])[] = [['knee', /\bknees?\b/i], ['hip', /\bhips?\b/i], ['back', /\b(my|lower|upper|bad|sore|stiff) back\b|\bback (pain|hurt|ache|is)|backache/i], ['shoulder', /\bshoulders?\b/i]];
const ELSEWHERE = /\b(neck|elbows?|wrists?|ankles?|heels?|shins?|head|stomach|foot|feet|hands?|arms?|legs?|calf|calves|thighs?|toes?|fingers?|ribs?)\b/i;
const DAYS = WEEK.map((day) => day.id);
export function intentById(id: IntentId): Intent {
  const [kind, days = ''] = id.split(':');
  if (kind === 'open' && DAYS.includes(days as DayId)) return openDay(days as DayId);
  const [from, to] = days.split('>') as DayId[];
  if (kind === 'move' && DAYS.includes(from) && DAYS.includes(to)) return moveDay(from, to);
  if (kind === 'walk' && DAYS.includes(from)) return addWalk(from);
  if (kind === 'hurt' && days in STRAINS) return hurt(days as Part);
  if (kind === 'ease' && days in STRAINS) return ease(days as Part);
  if (kind === 'leave' && days in MOVES) return leaveOut(days as MoveId);
  if (kind === 'fewer' && days in MOVES) return fewer(days as MoveId);
  if (kind === 'swap' && days in MOVES) return swapTo(days as MoveId);
  if (id === 'open-plan') return OPEN_PLAN;
  return INTENTS.find((item) => item.id === id) ?? UNKNOWN;
}

/** Goes to Plan and opens one day, where everything about it can be changed by hand. */
function openDay(day: DayId): Intent {
  const name = nameOf(day);
  return { id: `open:${day}`, page: 'plan', open: day, opener: `Open ${name}`, say: `Open ${name}.`, match: /$^/, reply: () => answer(`Here’s ${name}.`, 'Tap an exercise to change its sets, its weight or the exercise itself.', `Opening ${name}`, { offers: [] }) };
}
const OPEN_PLAN: Intent = { id: 'open-plan', page: 'plan', opener: 'Open my plan', say: 'Open my plan.', match: /$^/, reply: () => answer('Here’s your plan.', 'Next week is under this one. Tap a workout to change it.', 'Opening your plan', { offers: [] }) };

const plain = (id: IntentId, make: (app: AppState) => Reply): Intent => ({ id, page: null, say: '', opener: '', match: /$^/, reply: make });
/** Nothing changes until the person picks one. */
const unsure = (headline: string, offers: readonly IntentId[], why = 'I haven’t changed anything. Pick one, or say it another way.') => plain('unsure', () => answer(headline, why, 'Thinking it over', { offers }));

const THEIRS = /\bmy (husband|wife|partner|mum|mom|dad|father|mother|son|daughter|friend|child|kids?|baby|grand\w+|brother|sister|dog|cat)\b/i;
const REST_TODAY = /\b(skip|cancel|miss|drop) (the |my )?(today|(today.?s )?(whole )?(workout|session)( today)?)|^not today|rest (day )?today|today off|day off|(take|have|need) a (rest day|day off)|(can.?t|cannot) (face|make|train|work ?out|exercise|manage)( it| this)?( today)?$|not (training|working out|exercising) today|rather (rest|not)\b/i;
/** The small things people say. They get a short answer, not a list of what the coach can do. */
function smallTalk(words: string, status: AppState['workout']['status'], offered: readonly IntentId[]): Intent | null {
  const said = words.replace(/[.!?,]+$/g, '').trim();
  const active = status === 'active';
  if (/^(please )?(pause|hold on|wait|one (second|moment|minute)|hang on)\b|(pause|stop) (the |this |my )?(timer|clock|workout for)|\bpause (it|this|the workout|my workout)\b/i.test(said)) return active ? plain('pause', () => answer(PAUSE_LINE, 'Everything waits until you carry on.', 'Pausing', { offers: PAUSE_OPENERS })) : plain('fine', () => answer('Nothing is running.', 'Start whenever you’re ready.', 'Looking at today', { offers: [] }));
  if (/^(please )?(resume|carry on|continue|keep going|let.?s go|i.?m (ready|back|fine|ok|okay))$/i.test(said)) return plain('resume', () => answer(active ? 'Carry on whenever you like.' : 'Ready when you are.', active ? 'Your clock is running again.' : 'Your workout starts when you tap Start.', 'I’m with you', { offers: [] }));
  if (/\b(drink|water|toilet|bathroom|loo)\b/i.test(said)) return plain(active ? 'pause' : 'drink', () => answer('Of course. Take your time.', active ? 'Your workout is paused until you carry on.' : 'Your workout will wait.', 'I’m with you', { offers: [] }));
  if (/^(yes|yeah|yep|yes please|please do|sure|ok(ay)?|go ahead|sounds good|do it)$/i.test(said)) return offered.length === 1 ? intentById(offered[0]) : offered.length ? unsure('Which one would you like?', offered, 'Pick one, or say it your way.') : plain('fine', () => answer('Good. I’m here if you need me.', 'Ask me for anything you’d like to change.', 'I’m with you', { offers: [] }));
  if (/^(no|nope|no thanks?( you)?|not now|never ?mind|nothing|leave it)$/i.test(said)) return plain('no-change', () => answer('Okay, nothing changes.', 'I’m here if you need me.', 'I’m with you', { offers: [] }));
  if (/^(hi|hello|hey|good (morning|afternoon|evening))\b.{0,16}$/i.test(said)) return plain('hello', (app) => answer('Hello. Good to see you.', greetingFor(app), 'I’m with you', { offers: openersFor(app) }));
  if (/^(many )?(thanks?|thank you|cheers|great|perfect|lovely|good|nice)( (you|that|so|very|much|a lot|coach|job|one|work|idea|for that|for your help))*$/i.test(said)) return plain('thanks', () => answer('You’re welcome.', 'I’m here if you need me.', 'I’m with you', { offers: [] }));
  return null;
}

const QUESTION = /^(so |and |but |ok(ay)? |hey |um )?(what|when|why|how|which|who|where|should|is|are|am|do(?! (this|it|that|my|today))|does|did|will|have|has)\b/i;
const HOLD_ON = /\b(don.?t|do not|never|not) (stop|finish|end|swap|change|move|add|make|cancel|touch)|\bnot yet\b/i;
/** Exercises by the words people use, to notice when they mean another one than the coach would change. */
const NAMED: readonly (readonly [RegExp, readonly MoveId[]])[] = [
  [/push.?ups?|press.?ups?/i, ['push-up']], [/deadlift|\brdls?\b/i, ['romanian-deadlift']], [/\brows?\b|rowing/i, ['bent-over-row']], [/squat/i, ['dumbbell-squat', 'bodyweight-squat']],
];

/** The exercise someone names, if they name one. */
const moveIn = (words: string): Move | null => {
  const easy = Object.values(MOVES).find((move) => new RegExp(move.name.replace(/[- ]/g, '.?'), 'i').test(words));
  const named = NAMED.find(([word]) => word.test(words))?.[1][0];
  return easy ?? (named ? MOVES[named] : null);
};

/**
 * Reads a request in the person's own words. How they feel comes first. A question is answered, never acted on.
 * A clear request goes ahead; anything close but unclear is offered back as a choice, with nothing changed.
 */
export function readRequest(text: string, page: PageId, app?: AppState, offered: readonly IntentId[] = []): Intent {
  const words = text.trim().replace(/[‘’]/g, '’');
  const exact = INTENTS.find((item) => item.say === words || item.opener === words);
  if (exact) return exact;
  const upTo = /feel up to/i.test(words);
  const part = PARTS.find(([, word]) => word.test(words))?.[0];
  const status = app?.workout.status ?? 'ready';
  // Someone else's troubles are a reason to change the week, never a reason to look after the wrong person.
  if (THEIRS.test(words) && !/\b(i|i.?m|my (chest|knee|back|hip|shoulder|arm|head)s?)\b.*(hurt|sick|unwell|pain)/i.test(words)) {
    return plain('family', () => answer('I’m sorry to hear that.', 'Look after them first. Your plan can wait.', 'I’m with you', { offers: status === 'ready' ? ['rest-today', 'move-day'] : status === 'active' ? ['stop-here'] : ['move-day'] }));
  }
  if (!upTo) {
    if (intentById('help').match.test(words)) return intentById('help');
    if (intentById('unwell').match.test(words)) return intentById('unwell');
    // "Where does it hurt?" is answered by any part of the body, or by anything that is not another request.
    const where = offered.includes('hurt:knee');
    const about = offered.find((id) => id.startsWith('ease:'))?.slice(5) as Part | undefined;
    if (about && /\b(left|right|both)\b/i.test(words) && words.length < 24) return hurt(about, 'sore');
    if (where && part) return hurt(part, 'sore');
    if (where && (ELSEWHERE.test(words) || /\b(left|right|both|everywhere|all over)\b/i.test(words))) return intentById('hurt-elsewhere');
    if (intentById('sore').match.test(words)) {
      if (part) return hurt(part, 'sore');
      if (ELSEWHERE.test(words)) return intentById('hurt-elsewhere');
      return intentById('sore');
    }
    if (intentById('health').match.test(words) && !/\btight (on|for) time/i.test(words)) {
      if (part && !/replacement|surger|operation/i.test(words)) return hurt(part, 'sore');
      const health = intentById('health');
      const lead = /\bfell\b|\bfallen\b/i.test(words) ? 'I’m sorry you fell.' : QUESTION.test(words) || /\?$/.test(words) ? 'That’s one for your doctor.' : null;
      return lead ? { ...health, reply: (now) => ({ ...health.reply(now), headline: lead }) } : health;
    }
  }
  if (HOLD_ON.test(words)) return plain('no-change', () => answer('Okay, nothing changes.', 'Carry on whenever you’re ready. I’m here if you need me.', 'I’m with you'));

  const small = smallTalk(words, status, offered);
  if (small) return small;

  // In the middle of a workout, another page's requests are never offered as a guess.
  const busy = page === 'workout' && app?.workout.status !== 'ready';
  const nearby = (list: readonly Intent[]) => list.filter((item) => !busy || !item.page || item.page === 'workout' || item.also === 'workout' || item.match.test(words)).sort((a, b) => Number(b.page === page) - Number(a.page === page));
  if (/\bbreath(e|ing)\b/i.test(words)) return plain('fact', () => answer('Breathe out as you lift.', 'Breathe in as you lower. Never hold your breath through a whole rep.', 'Thinking it over', { offers: ['how-to'] }));
  if (QUESTION.test(words)) {
    const about = intentById('how-to').ask!.test(words) ? moveIn(words) : null;
    if (about) return plain('how-to', () => answer(`${about.name}: slow and steady.`, `${about.cues.join('. ')}. Good for: ${about.good.charAt(0).toLowerCase()}${about.good.slice(1)}.`, `Looking at ${about.plural}`, { offers: [] }));
    const answers = nearby(INTENTS.filter((item) => item.ask?.test(words)));
    if (answers.length) return answers[0];
    const close = nearby(INTENTS.filter((item) => item.match.test(words) || item.near?.test(words))).slice(0, 3);
    return close.length ? unsure(close.length === 1 ? 'Would this help?' : 'Would one of these help?', close.map((item) => item.id)) : UNKNOWN;
  }

  const tomorrow = DAYS[DAYS.indexOf(TODAY) + 1];
  const days = DAYS.map((id) => ({ id, at: words.search(new RegExp(id === tomorrow ? `\\b(${nameOf(id)}|tomorrow)` : `\\b${nameOf(id)}`, 'i')) })).filter((day) => day.at >= 0).sort((a, b) => a.at - b.at).map((day) => day.id);
  const [first] = days;
  const elsewhere = first && first !== TODAY && days.length === 1;
  // In the middle of a workout nothing is ended on a hint: the ways to make it easier come first.
  if (REST_TODAY.test(words) && !elsewhere) return status === 'active' ? intentById('tired') : intentById('rest-today');
  const shift = /\b(move|push(?!.?ups?\b)|shift|resched\w*|do|put|have|switch|swap|postpone|delay)\b/i.test(words);
  if (shift && days.length === 2) return moveDay(days[0], days[1]);
  if (shift && elsewhere && /\b(to|for|until|till) today\b/i.test(words)) return moveDay(first, TODAY);
  if (/\b(move|push(?!.?ups?\b)|shift|resched\w*|postpone|delay|do)\b/i.test(words) && (elsewhere ? first === tomorrow || /\b(this|it|today|today.?s|my workout)\b/i.test(words) : /\btoday|\bmy workout\b|\bpostpone\b/i.test(words) && /\b(move|push(?!.?ups?\b)|shift|resched\w*|postpone|delay)\b/i.test(words))) return moveDay(TODAY, first && first !== TODAY ? first : tomorrow);
  // What the coach changes is today's workout. Another day opens on Plan, and nothing here is touched by mistake.
  const change = /\b(short\w*|light\w*|eas\w+|hard\w*|heav\w+|less|fewer|more|swap|replace)\b/i.test(words);
  if (change && elsewhere) return unsure('I can only change today’s sets.', (app?.week ?? WEEK).find((day) => day.id === first)?.item ? [`open:${first}`] : ['open-plan'], `On Plan you can change ${nameOf(first)} yourself, set by set.`);
  if ((change || /\b(change|cancel|skip)\b/i.test(words)) && /\b(next|this|the|whole|easier|lighter|easy|light|quieter) week\b/i.test(words)) return unsure('I can only change today and your days this week.', ['open-plan', ...(status === 'ready' ? ['rest-today' as const] : [])], 'On Plan you can change any workout yourself, set by set.');
  if (/\b(cancel|skip|remove|delete|off|away|busy|travel\w*|holiday|can.?t|not free|move|change)\b/i.test(words) && days.length === 1) {
    const [day] = days;
    const free = WEEK.filter((item, index) => !item.item && index > WEEK.findIndex((one) => one.today));
    const item = (app?.week ?? WEEK).find((one) => one.id === day)?.item;
    return item ? unsure(`Which day suits you better than ${nameOf(day)}?`, free.slice(0, 3).map((to): IntentId => `move:${day}>${to.id}`), `I’ll move ${item.title.toLowerCase()} there.`) : moveDay(day, 'sat');
  }
  if (/\bwalk/i.test(words) && /\b(add|put|plan|schedule)\b/i.test(words)) return days.length ? addWalk(days[0]) : intentById('add-walk');
  if (/\bwalk/i.test(words) && days.length) return unsure(`A walk on ${nameOf(days[0])}? Good idea.`, [`walk:${days[0]}`], 'Shall I put it on your plan?');

  const minutes = Number(words.match(/(\d+) ?min/i)?.[1] ?? (/\b(ten|five|fifteen) min/i.test(words) ? 10 : 20));
  if (minutes < 20) return unsure('Twenty minutes is the shortest I can make it.', ['shorter'], 'You can stop at any point, and what you’ve done still counts.');
  if (part && /\b(easy|easier|kinder|swap|change|replace|instead|without)\b/i.test(words)) return ease(part);
  const swap = intentById('swap-sets');
  const current = app && currentSet(app)?.set.move;
  // "Can I do calf raises instead?" names one of the easy exercises, so that one goes in.
  const easy = page === 'workout' && /instead|swap|rather|change|replace/i.test(words) ? GENTLE.find((id) => new RegExp(id.replace('-', '.?').replace(/s$/, ''), 'i').test(words)) : undefined;
  if (easy) return swapTo(easy);
  const wants = /\b(swap|replace|change|skip|leave out|without|drop|remove|no|fewer|less)\b/i.test(words) && !upTo;
  const named = wants ? NAMED.find(([word]) => word.test(words)) : undefined;
  const other = named && app?.workout.blocks.find((block) => todo(block) && named[1].includes(block.move));
  if (other && /\b(skip|leave out|without|drop|remove|no)\b/i.test(words)) return leaveOut(other.move);
  if (other && /\b(fewer|less)\b/i.test(words)) return fewer(other.move);
  if (other && other.move !== current) return unsure(`What would suit you better than ${MOVES[other.move].plural}?`, [`fewer:${other.move}`, `leave:${other.move}`], 'You can also pick another exercise yourself: open today on Plan and tap Swap.');

  // "Swap this for something easier" is one request, not two.
  const clear = nearby(INTENTS.filter((item) => item.match.test(words) && !(item.id === 'lighter' && swap.match.test(words) && !/heavy|weight/i.test(words))));
  // Two different things at once is not clear, unless one of them belongs to this page.
  if (clear.length === 1 || (clear.length && clear[0].page === page && clear[1].page !== page)) return clear[0];
  const close = nearby(clear.length ? clear.filter((item) => item.id !== 'tired') : INTENTS.filter((item) => item.near?.test(words))).slice(0, 3);
  return close.length ? unsure(close.length === 1 ? 'Did you mean this?' : 'Did you mean one of these?', close.map((item) => item.id)) : UNKNOWN;
}
