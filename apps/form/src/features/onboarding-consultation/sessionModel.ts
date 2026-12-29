// The first session as data: what is planned, what was done, and what each answer changes. Pure functions; nothing is
// saved or sent. The screen in Session.tsx only draws what is worked out here.
import { buildSession, minutesFor, ruledOut, stepWeight, weightWords, type Answers, type Area, type Move, type PlanRow, type SetPlan, type Unit } from './model';

export type Stage = 'warmup' | 'set' | 'rest' | 'finish' | 'history';
export type Feel = 'many' | 'few' | 'most';
export type Item = Readonly<{
  row: PlanRow; sets: readonly SetPlan[]; done: readonly SetPlan[]; feels: readonly (Feel | null)[];
  /** Left out for today. */ out: boolean; /** What was learned for the next time, in a sentence. */ later: string | null;
}>;
/** `at` is the exercise on the table. While resting it is still the one whose set was just logged. */
export type Run = Readonly<{ stage: Stage; items: readonly Item[]; at: number }>;

export const FEELS: readonly { id: Feel; title: string; brief: string }[] = [
  { id: 'many', title: 'I could do many more', brief: 'Many more' }, { id: 'few', title: 'One or two left', brief: 'One or two' }, { id: 'most', title: 'That was the most I could do', brief: 'No more' },
];
const TIMED: typeof FEELS = [
  { id: 'many', title: 'Much longer', brief: 'Much longer' }, { id: 'few', title: 'A little longer', brief: 'A little longer' }, { id: 'most', title: 'As long as I could', brief: 'As long as I could' },
];
/** A hold or a carry is asked about in time, everything else in repetitions. */
export const feelsFor = (move: Move) => (move.unit === 'seconds' ? TIMED : FEELS);
const FELT: Record<'reps' | 'seconds', Record<Feel, string>> = {
  reps: { many: 'You could have done many more.', few: 'One or two left at the end. Just right.', most: 'That was the most you could do.' },
  seconds: { many: 'You could have gone much longer.', few: 'You could have gone a little longer. Just right.', most: 'That was as long as you could.' },
};
/** How an exercise ended, for the history: what it means for next time, how it felt, or the question still open. */
export function endWords(item: Item): string {
  const last = item.feels[item.feels.length - 1], kind = item.row.move.unit === 'seconds' ? 'seconds' : 'reps';
  if (!last) return kind === 'seconds' ? 'Could you have gone longer on the last set?' : 'Could you have done more on the last set?';
  return item.later ?? FELT[kind][last];
}

const fresh = (row: PlanRow): Item => ({ row, sets: row.sets, done: [], feels: [], out: false, later: null });
export const startRun = (a: Answers): Run => ({ stage: 'warmup', items: buildSession('A', a).rows.map(fresh), at: 0 });

/** About how long the whole session takes, for the sample stages. */
export const sampleSeconds = (a: Answers) => minutesFor(buildSession('A', a)) * 60 - 70;

/** Sensible progress for opening a later stage directly. */
export function sampleRun(stage: Stage, a: Answers): Run {
  const run = startRun(a);
  if (stage === 'warmup') return run;
  const all = stage === 'finish' || stage === 'history';
  const at = all ? run.items.length - 1 : Math.min(1, run.items.length - 1);
  return {
    stage, at,
    items: run.items.map((item, i) => {
      const n = all || i < at ? item.sets.length : i === at ? 1 : 0, done = item.sets.slice(0, n), feels = done.map((_, k): Feel | null => (stage === 'rest' && i === at ? null : (i + k) % 3 === 1 ? 'many' : 'few'));
      return { ...item, done, feels, later: feels[n - 1] === 'many' ? nextTime(done[n - 1], item.row.move, a.unit, 1) : null };
    }),
  };
}

export const isDone = (item: Item) => item.out || item.done.length >= item.sets.length;
/** The exercise to go on with: this one while it has sets left, then the next unfinished one. -1 when nothing is left. */
export function nextAt(run: Run): number {
  const n = run.items.length;
  for (let k = 0; k < n; k += 1) { const i = (run.at + k) % n; if (!isDone(run.items[i])) return i; }
  return -1;
}
export const withItem = (run: Run, i: number, patch: Partial<Item>): Run => ({ ...run, items: run.items.map((x, j) => (j === i ? { ...x, ...patch } : x)) });

/** What the set in front of the person asks for. */
export const planned = (item: Item): SetPlan => item.sets[Math.min(item.done.length, item.sets.length - 1)];

/** Changing a set carries on to the later ones that asked for the same. */
export function setPlanned(run: Run, i: number, next: SetPlan): Run {
  const item = run.items[i], k = item.done.length, was = item.sets[k];
  return withItem(run, i, { sets: item.sets.map((s, j) => (j === k || (j > k && s.weight === was.weight && s.reps === was.reps) ? next : s)) });
}

export function logSet(run: Run, value: SetPlan): Run {
  const item = run.items[run.at], next = withItem(run, run.at, { done: [...item.done, value], feels: [...item.feels, null] });
  return { ...next, stage: nextAt(next) < 0 ? 'finish' : 'rest' };
}
export const editSet = (run: Run, i: number, k: number, value: SetPlan): Run => withItem(run, i, { done: run.items[i].done.map((s, j) => (j === k ? value : s)) });
export const addSet = (run: Run, i: number): Run => withItem(run, i, { sets: [...run.items[i].sets, run.items[i].sets[run.items[i].sets.length - 1]], out: false });

/** One real step up or down: the next weight, or a few repetitions where there is no weight to change. */
export function nudge(set: SetPlan, move: Move, unit: Unit, by: 1 | -1): SetPlan {
  if (set.weight !== null) { const weight = stepWeight(set.weight, unit, by); if (weight !== set.weight) return { ...set, weight }; }
  const step = move.unit === 'seconds' ? 5 : 2;
  return { ...set, reps: Math.max(move.unit === 'seconds' ? 5 : 3, set.reps + by * step) };
}

export const amount = (set: SetPlan, move: Move) => (move.unit === 'seconds' ? `${set.reps} seconds` : `${set.reps} reps${move.unit === 'each side' ? ' each side' : ''}`);
/** "10 at 8 lb", "10 reps", "30 sec at 10 lb". */
export function brief(set: SetPlan, move: Move, unit: Unit): string {
  if (move.unit === 'seconds') return `${set.reps}\u00a0sec${set.weight === null ? '' : `\u00a0at\u00a0${set.weight}\u00a0${unit}`}`;
  return set.weight === null ? `${set.reps}\u00a0reps` : `${set.reps}\u00a0at\u00a0${set.weight}\u00a0${unit}`;
}
export const inFull = (set: SetPlan, move: Move, unit: Unit) => `${amount(set, move)}, ${weightWords(set.weight, move, unit)}`;
const changeWords = (was: SetPlan, now: SetPlan, move: Move, unit: Unit) => (now.weight !== was.weight ? `${now.weight} ${unit}${move.tool === 'dumbbells' ? ' each hand' : ''}` : amount(now, move));

const nextTime = (set: SetPlan, move: Move, unit: Unit, by: 1 | -1) => `Next time starts at ${changeWords(set, nudge(set, move, unit, by), move, unit)}.`;

/**
 * What the last answer changes. A first session should feel almost too easy, so effort to spare never adds to today: it
 * decides where the next session starts. A set that took everything makes the next one lighter straight away.
 * `over`: asked after the session, when no set follows any more.
 */
export function applyFeel(run: Run, feel: Feel, unit: Unit, over = false): { run: Run; text: string; changed: boolean } {
  const i = run.at, item = run.items[i], k = item.done.length - 1, move = item.row.move;
  const feels = item.feels.map((x, j) => (j === k ? feel : x)), left = over ? 0 : item.sets.length - item.done.length;
  if (feel === 'few') return { run: withItem(run, i, { feels, later: null }), text: left > 0 ? `That’s plenty for a first day. Set ${k + 2} stays as it is.` : 'That’s plenty for a first day. Next time starts here.', changed: false };
  if (feel === 'many') { const later = nextTime(item.done[k], move, unit, 1); return { run: withItem(run, i, { feels, later }), text: `That’s how today should feel. ${later}`, changed: true }; }
  if (left > 0) {
    const was = item.sets[k + 1], now = nudge(was, move, unit, -1);
    return { run: withItem(run, i, { feels, later: null, sets: item.sets.map((s, j) => (j > k ? now : s)) }), changed: true, text: `Thank you, that helps. Set ${k + 2} is now ${changeWords(was, now, move, unit)}.` };
  }
  const later = nextTime(item.done[k], move, unit, -1);
  return { run: withItem(run, i, { feels, later }), text: `Thank you, that helps. ${later}`, changed: true };
}

/**
 * Keeps the promise made about next time: each exercise starts where its last answer said, in every session that has it.
 * Null when the plan already asks for exactly that.
 */
export function nextSets(run: Run, a: Answers): { sets: Answers['sets']; text: string } | null {
  const sets: Record<string, readonly SetPlan[]> = {}, words: string[] = [], rows = (['A', 'B'] as const).flatMap((id) => buildSession(id, a).rows);
  for (const { row: { move }, done, feels } of run.items) {
    if (!done.length) continue;
    const said = feels.reduce<number>((last, x, k) => (x ? k : last), -1), feel = said < 0 ? null : feels[said], from = done[said < 0 ? done.length - 1 : said];
    const start = feel === 'many' ? nudge(from, move, a.unit, 1) : feel === 'most' ? nudge(from, move, a.unit, -1) : from;
    const open = rows.filter((r) => r.move.id === move.id && r.sets.some((s) => s.weight !== start.weight || s.reps !== start.reps));
    for (const r of open) sets[r.setsKey] = r.sets.map(() => start);
    if (open.length) words.push(`${lowerName(move)} at ${start.weight === null ? amount(start, move) : `${start.weight} ${a.unit}`}`);
  }
  return words.length ? { sets, text: `Next time: ${words.slice(0, 2).join(', ')}${words.length > 2 ? ` and ${words.length - 2} more` : ''}` } : null;
}

/** Every set still to come, one step lighter or heavier. */
export const shiftAll = (run: Run, unit: Unit, by: 1 | -1): Run => ({ ...run, items: run.items.map((item) => ({ ...item, sets: item.sets.map((s, k) => (k < item.done.length ? s : nudge(s, item.row.move, unit, by))) })) });
/** Short of time: one set of each exercise that is left. */
export const shorten = (run: Run): Run => ({ ...run, items: run.items.map((item) => (isDone(item) ? item : { ...item, sets: item.sets.slice(0, Math.max(1, item.done.length)) })) });

/** Exercises that do the same job and do not load the sore area. */
export function swapsFor(item: Item, a: Answers, area?: Area): readonly Move[] {
  return item.row.options.filter((m) => !area || !ruledOut(m.id, { ...a, areas: [...a.areas, area] }));
}
export function swapTo(run: Run, i: number, id: string, a: Answers): Run {
  const old = run.items[i], [key] = old.row.key.split('+'), all = [old.row.move, ...old.row.options], move = all.find((m) => m.id === id);
  const found = buildSession('A', { ...a, swaps: { ...a.swaps, [key]: id } }).rows.find((r) => r.key === key);
  if (!found || !move) return run;
  // If a fresh plan would not place it here, start from the sets there were, at this exercise's own repetitions.
  const row = found.move.id === id ? found : { ...old.row, sets: old.sets.map((x) => ({ weight: move.load ? x.weight ?? (a.unit === 'kg' ? 1 : 2) : null, reps: move.reps })) };
  const options = all.filter((m) => m.id !== id);
  // Sets already done stay on record under the exercise they were done with; the new one takes over what was left.
  if (!old.done.length) return { ...withItem(run, i, fresh({ ...row, move, options, swapped: true })), at: i, stage: 'set' };
  const next = fresh({ ...row, key: `${old.row.key}+`, move, options, swapped: true, sets: row.sets.slice(0, Math.max(1, old.sets.length - old.done.length)) });
  return { stage: 'set', at: i + 1, items: [...run.items.slice(0, i), { ...old, sets: old.sets.slice(0, old.done.length) }, next, ...run.items.slice(i + 1)] };
}

/* ---------------- totals ---------------- */

const hands = (move: Move) => (move.tool === 'dumbbells' ? 2 : 1) * (move.unit === 'each side' ? 2 : 1);
export type Totals = { sets: number; reps: number; lifted: number };
export function totals(run: Run): Totals {
  const out = { sets: 0, reps: 0, lifted: 0 };
  for (const { row, done } of run.items) for (const s of done) {
    out.sets += 1;
    if (row.move.unit !== 'seconds') out.reps += s.reps * (row.move.unit === 'each side' ? 2 : 1);
    // Weight that was held or carried for a time is not counted as lifted.
    if (row.move.unit !== 'seconds') out.lifted += (s.weight ?? 0) * s.reps * hands(row.move);
  }
  return out;
}
export const some = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;
export const thousands = (n: number) => String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, ',');
export const clockWords = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

/* ---------------- words ---------------- */

const lower = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);
export const lowerName = (move: Move) => lower(move.name);

/** One useful thing to hear during a rest: the thought to take into the next set, or what to get ready. */
export function restWords(item: Item, next: Item, unit: Unit): { title: string; text: string } {
  if (next.row.key === item.row.key) {
    const k = item.done.length;
    return { title: `Set ${k + 1}: ${inFull(planned(item), item.row.move, unit)}`, text: `This time, one thing to think about. ${item.row.move.cues[k % 3]}` };
  }
  const move = next.row.move, set = planned(next);
  const ready: Record<string, string> = {
    'chair-squat': 'Have a sturdy chair ready, with its back to a wall.', 'counter-push-up': 'Find a counter that can’t move, at about hip height.',
    'step-up': 'Find a low, sturdy step with a rail or a wall in reach.', 'bench-press': `Set the ${set.weight} ${unit} pair beside the bench, so you can sit down with them first.`, carry: `Have the ${set.weight} ${unit} pair ready, and a clear path to walk.`,
    'calf-raise': 'Stand beside something steady you can rest a hand on.', 'stand-one': 'Stand beside a counter you can rest a hand on.',
  };
  const text = ready[move.id] ?? (set.weight !== null && move.tool === 'dumbbells' ? `Have the ${set.weight} ${unit} pair within reach.` : move.tool === 'band' ? 'Have the band ready, and something fixed to hold it.' : move.cues[0]);
  return { title: `Next: ${lowerName(move)}`, text: `${text} ${move.does}.` };
}

/** Rest lengths are Form's own judgment: a little longer after a set with weight. */
export const restFor = (item: Item) => (item.row.move.load ? 90 : 60);

export type WarmStep = { id: string; name: string; text: string; seconds: number; figure?: string };
export function warmSteps(minutes: number): readonly WarmStep[] {
  const long = minutes >= 6;
  return [
    { id: 'march', name: 'Marching on the spot', text: 'Lift your feet as high as is comfortable and let your arms swing. Hold a counter if you like.', seconds: long ? 120 : 90, figure: 'march' },
    { id: 'stand', name: 'Sit to stand, without hurry', text: 'From a sturdy chair. Use your hands if you want to, and pause each time you’re up.', seconds: long ? 120 : 90, figure: 'chair-squat' },
    { id: 'circles', name: 'Shoulder circles', text: 'Arms relaxed at your sides. Slow circles backward, then forward.', seconds: long ? 120 : 60 },
  ];
}

/** Prepared answers. Anything typed that does not match one is told so plainly. */
export const COACH: readonly { id: string; ask: string; reply: string; words: RegExp }[] = [
  { id: 'hard', ask: 'How hard should this feel?', reply: 'Today, almost too easy. If you finish a set sure you could do many more, that’s right: the weight stays, and next time starts a little higher. If you had nothing left, tell us, and the next set gets lighter.', words: /hard|heavy|weight|effort|light|easy|tired/i },
  { id: 'breathe', ask: 'How should I breathe?', reply: 'Breathe out as you stand, press or pull, and in on the way back. If that feels like too much to think about, just don’t hold your breath.', words: /breath/i },
  { id: 'deep', ask: 'Am I going far enough?', reply: 'Go as far as you control without discomfort, and no further today. The distance usually grows by itself as the movement becomes familiar.', words: /far|deep|low|range|enough/i },
  { id: 'hold', ask: 'Can I hold on to something?', reply: 'Yes, whenever you like. A counter or a wall is better than a chair that can slide. Use less of the hand as it gets easier.', words: /hold|balance|steady|wobbl|fall/i },
];
