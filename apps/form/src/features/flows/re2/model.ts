// Between sets, version RE2: the state of the flow and every rule that changes the next set. No screen code in here, so
// each rule can be read and tested on its own. Sample data only.
import { EXERCISE_FILES } from '../../shared/figure3d/exercises';

export type Move = 'back-squat' | 'bench-press' | 'bent-over-row' | 'romanian-deadlift' | 'reverse-lunge' | 'calf-raise' | 'push-up' | 'biceps-curl' | 'lateral-raise';
/** `null` is bodyweight. */
export type Weight = number | null;
export type Felt = 'easy' | 'right' | 'hard';
/** The question asked instead, once someone has said that something hurts. */
export type Pain = 'fine' | 'same' | 'worse';
export type Place = 'knee' | 'hip' | 'back' | 'shoulder' | 'other';
export type Target = { reps: number; weight: Weight };
export type SetRow = Target & { done: boolean; /** What was asked for, once it is done. */ asked?: Target; felt?: Felt; pain?: Pain };
export type Block = { move: Move; rows: SetRow[]; insteadOf?: Move; /** Something hurt here, so nothing gets heavier today. */ careful?: boolean };
export type Phase = 'set' | 'rest' | 'ready' | 'paused' | 'finish' | 'saved';
/** What just changed, in words, and the state Undo goes back to. */
export type Change = { text: string; undo: State | null; /** Numbers before the change, shown beside the new ones. */ was?: Target; /** The other way to act on the same answer. */ other?: 'reps' | 'weight' };
export type State = {
  blocks: Block[]; block: number; row: number; phase: Phase; cover: 'hurts' | 'stop' | 'help' | null;
  /** A finished set that is open for correction in the log. */ fixing: number | null;
  change: Change | null; /** The next set before today's answer touched it. */ base: Target | null;
  rest: number; hurt: { place: Place | null; move: Move } | null; /** Whether the next question is about the pain. */ checking: boolean;
  lastSet: boolean; rest0: number; leftover: 'thursday' | 'leave' | null; remember: boolean; pausedFrom: Phase;
  /** Sets the plan asked for, by movement, to say honestly what was left out. */ planned: { move: Move; sets: number }[];
};

type Info = { name: string; /** In the middle of a sentence. */ plain: string; weight: Weight; reps: number; /** The lightest it goes. */ least: number; step: number; each?: boolean };
export const INFO: Record<Move, Info> = {
  'back-squat': { name: 'Back squat', plain: 'back squat', weight: 95, reps: 8, least: 45, step: 5 },
  'bench-press': { name: 'Bench press', plain: 'bench press', weight: 65, reps: 8, least: 45, step: 5 },
  'bent-over-row': { name: 'Bent-over row', plain: 'bent-over row', weight: 55, reps: 10, least: 45, step: 5 },
  'romanian-deadlift': { name: 'Romanian deadlift', plain: 'Romanian deadlift', weight: 65, reps: 8, least: 45, step: 5 },
  'reverse-lunge': { name: 'Reverse lunge', plain: 'reverse lunge', weight: 10, reps: 6, least: 0, step: 5, each: true },
  'calf-raise': { name: 'Calf raise', plain: 'calf raise', weight: 10, reps: 12, least: 0, step: 5, each: true },
  'push-up': { name: 'Push-up', plain: 'push-up', weight: null, reps: 8, least: 0, step: 5 },
  'biceps-curl': { name: 'Biceps curl', plain: 'biceps curl', weight: 15, reps: 10, least: 5, step: 5, each: true },
  'lateral-raise': { name: 'Lateral raise', plain: 'lateral raise', weight: 5, reps: 10, least: 5, step: 5, each: true },
};
export const cueOf = (move: Move, set: number): string => { const cues = (EXERCISE_FILES[move] as { cues: string[] }).cues; return cues[set % cues.length]; };

/** What to do instead, and the plain fact about the movement that makes it worth offering. */
type Swap = { move: Move; why: string };
const SWAPS: Partial<Record<Move, Partial<Record<Place, Swap>> & { other: Swap }>> = {
  'back-squat': {
    knee: { move: 'romanian-deadlift', why: 'Your knees bend only a little.' }, hip: { move: 'calf-raise', why: 'Your hips stay still.' },
    back: { move: 'calf-raise', why: 'No bar on your back.' }, shoulder: { move: 'reverse-lunge', why: 'Nothing resting on your shoulders.' },
    other: { move: 'calf-raise', why: 'A small movement, standing up straight.' },
  },
  'bench-press': { shoulder: { move: 'biceps-curl', why: 'Your upper arms stay by your sides.' }, back: { move: 'biceps-curl', why: 'You stand, with light weights.' }, other: { move: 'biceps-curl', why: 'You stand, with light weights.' } },
  'bent-over-row': { back: { move: 'biceps-curl', why: 'You stand up straight.' }, shoulder: { move: 'calf-raise', why: 'Your arms rest.' }, other: { move: 'biceps-curl', why: 'You stand up straight.' } },
  'romanian-deadlift': { other: { move: 'calf-raise', why: 'You stand up straight.' } },
  'biceps-curl': { other: { move: 'calf-raise', why: 'Your arms rest.' } },
};
export function swapFor(move: Move, place: Place | null): Swap {
  const list = SWAPS[move]; return (place && list?.[place]) || list?.other || { move: 'biceps-curl', why: 'Only your arms move.' };
}
export const PLACES: readonly { id: Place; label: string; yours: string }[] = [
  { id: 'knee', label: 'Knee', yours: 'your knee' }, { id: 'hip', label: 'Hip', yours: 'your hip' }, { id: 'back', label: 'Back', yours: 'your back' },
  { id: 'shoulder', label: 'Shoulder', yours: 'your shoulder' }, { id: 'other', label: 'Somewhere else', yours: 'it' },
];
export const yours = (place: Place | null | undefined): string => PLACES.find((p) => p.id === place)?.yours ?? 'it';

export const weightText = (w: Weight, move?: Move): string => (w === null ? 'bodyweight' : `${w} lb${move && INFO[move].each ? ' each' : ''}`);
export const targetText = (t: Target, move?: Move): string => (t.weight === null ? `${t.reps} reps, bodyweight` : `${t.reps} reps at ${weightText(t.weight, move)}`);

/** A step up or down. Below the lightest load there is only bodyweight, and only where the movement works without a load. */
export function stepped(move: Move, w: Weight, by: 1 | -1): Weight {
  const { step, least } = INFO[move], next = (w ?? 0) + by * step;
  return next >= Math.max(least, step) ? next : least === 0 ? null : w;
}

const REST = 90;
const rows = (move: Move, sets: number): SetRow[] => Array.from({ length: sets }, () => ({ reps: INFO[move].reps, weight: INFO[move].weight, done: false }));
const PLAN: readonly (readonly [Move, number])[] = [['back-squat', 4], ['bench-press', 3], ['bent-over-row', 3]];

/** Opens in the middle of a workout: one set of squats is done and the second is under way. */
export function start(): State {
  const blocks = PLAN.map(([move, sets]) => ({ move, rows: rows(move, sets) }));
  blocks[0].rows[0] = { ...blocks[0].rows[0], done: true, felt: 'right', asked: { reps: 8, weight: 95 } };
  blocks[0].rows[1] = { ...blocks[0].rows[1], asked: { reps: 8, weight: 95 } };
  return { blocks, block: 0, row: 1, phase: 'set', cover: null, fixing: null, change: null, base: null, rest: 0, rest0: REST, hurt: null, checking: false, lastSet: false, leftover: null, remember: true, pausedFrom: 'set', planned: PLAN.map(([move, sets]) => ({ move, sets })) };
}

export const blockOf = (s: State): Block => s.blocks[s.block];
export const rowOf = (s: State): SetRow => blockOf(s).rows[s.row];
/** The set just finished, which the question is about. It may belong to the movement before. */
export function lastDone(s: State): { block: number; row: number } | null {
  for (let b = s.block; b >= 0; b -= 1) for (let r = s.blocks[b].rows.length - 1; r >= 0; r -= 1) if (s.blocks[b].rows[r].done) return { block: b, row: r };
  return null;
}
export const doneSets = (s: State): number => s.blocks.reduce((n, b) => n + b.rows.filter((r) => r.done).length, 0);
export const nextBlock = (s: State): Block | null => s.blocks[s.block + 1] ?? null;
/** Whether there is a set to go back to. */
export const canGoOn = (s: State): boolean => !rowOf(s)?.done;
export const setsLeft = (s: State): number => blockOf(s).rows.filter((r) => !r.done).length;
/** Planned sets that were not done, by movement. A swap counts for the movement it replaced. */
export function leftOut(s: State): { move: Move; sets: number }[] {
  return s.planned.map(({ move, sets }) => ({ move, sets: sets - s.blocks.filter((b) => (b.insteadOf ?? b.move) === move).reduce((n, b) => n + b.rows.filter((r) => r.done).length, 0) })).filter((x) => x.sets > 0);
}

const setRow = (s: State, block: number, row: number, patch: Partial<SetRow>): State => ({ ...s, blocks: s.blocks.map((b, i) => (i !== block ? b : { ...b, rows: b.rows.map((r, j) => (j === row ? { ...r, ...patch } : r)) })) });
/** The next set and the ones after it in the same movement move together. */
const aim = (s: State, t: Target): State => ({ ...s, blocks: s.blocks.map((b, i) => (i !== s.block ? b : { ...b, rows: b.rows.map((r, j) => (j >= s.row && !r.done ? { ...r, ...t } : r)) })) });
const amount = (n: number, word: string) => `${n} ${word}`;

/** How an answer changes the next set, and the reason in one sentence. */
export function adjust(move: Move, base: Target, felt: Felt, set: number, did: SetRow, by: 'weight' | 'reps', careful = false): { target: Target; text: string; other?: 'reps' | 'weight' } {
  const { step } = INFO[move], short = did.asked ? did.reps < did.asked.reps : false, said = `Set ${set} felt ${felt}`;
  if (felt === 'right') return { target: base, text: `${said}, so the next set stays the same.` };
  if (felt === 'easy' && short) return { target: base, text: `You did ${did.reps} of ${did.asked!.reps} reps, so the weight stays.` };
  if (felt === 'easy' && careful) return { target: base, text: `${said}. It hurt earlier, so the weight stays.` };
  const up = felt === 'easy', weight = base.weight === null ? null : stepped(move, base.weight, up ? 1 : -1), heavy = weight !== base.weight;
  if (by === 'weight' && heavy) return { target: { ...base, weight }, text: `${said}, so ${weight === null ? 'no weight' : amount(step, up ? 'lb more' : 'lb less')}.`, other: 'reps' };
  const change = Math.min(2, up ? 2 : base.reps - 1), target = { ...base, reps: base.reps + (up ? change : -change) };
  const bar = !up && base.weight !== null && !heavy ? 'This is the lightest it goes, so ' : `${said}, so `;
  return { target, text: `${bar}${amount(change, up ? 'more reps' : 'fewer reps')}.`, other: heavy ? 'weight' : undefined };
}

/** About a third less weight and two fewer reps, never below the empty bar. */
export function lighter(move: Move, t: Target): Target {
  const { least, step } = INFO[move], reps = Math.max(3, t.reps - 2);
  return t.weight === null ? { weight: null, reps: Math.max(3, Math.round(t.reps / 2)) } : { reps, weight: Math.max(least, Math.round((t.weight * 0.67) / step) * step) };
}

export type Action =
  | { type: 'done' } | { type: 'start' } | { type: 'felt'; felt: Felt; by?: 'weight' | 'reps' } | { type: 'pain'; pain: Pain } | { type: 'undo' }
  | { type: 'step'; field: 'reps' | 'weight'; by: 1 | -1 } | { type: 'fix'; row: number | null } | { type: 'more-rest' } | { type: 'tick' }
  | { type: 'open'; cover: 'hurts' | 'stop' | 'help' } | { type: 'close' } | { type: 'place'; place: Place }
  | { type: 'swap' } | { type: 'lighten' } | { type: 'skip' } | { type: 'finish' } | { type: 'pause' } | { type: 'resume' } | { type: 'last-set'; on?: boolean }
  | { type: 'leftover'; to: 'thursday' | 'leave' } | { type: 'remember'; on: boolean } | { type: 'back' } | { type: 'save' } | { type: 'again' };

/** Undo never brings back an open panel, and the rest clock keeps its own time. */
const before = (s: State): State => ({ ...s, cover: null, fixing: null });
/** Someone who stops part way through a set rests before the next one, whatever they choose. */
const breath = (s: State): number => (s.phase === 'set' ? s.rest0 : s.rest);
const because = (s: State) => (s.hurt?.place && s.hurt.place !== 'other' ? `, because ${yours(s.hurt.place)} hurts` : '');

export function reduce(s: State, a: Action): State {
  const move = blockOf(s).move;
  switch (a.type) {
    case 'done': {
      if (s.phase !== 'set') return s;
      const row = rowOf(s), logged = setRow(s, s.block, s.row, { done: true, asked: row.asked ?? { reps: row.reps, weight: row.weight } });
      const block = blockOf(logged), more = s.row + 1 < block.rows.length, on = more ? { row: s.row + 1 } : s.block + 1 < s.blocks.length ? { block: s.block + 1, row: 0 } : null;
      const rested: State = { ...logged, change: null, base: null, fixing: null, rest: s.rest0 };
      if (s.lastSet || !on) return { ...rested, ...on, phase: 'finish', cover: null, lastSet: false, pausedFrom: 'rest' };
      return { ...rested, ...on, phase: 'rest' };
    }
    case 'start': {
      if (s.phase !== 'rest' && s.phase !== 'ready') return s;
      const { reps, weight } = rowOf(s);
      return { ...setRow(s, s.block, s.row, { asked: { reps, weight } }), phase: 'set', change: null, base: null, fixing: null, rest: 0, checking: s.checking && !blockOf(s).rows.some((r) => r.pain === 'fine') };
    }
    case 'felt': {
      const at = lastDone(s); if (s.phase !== 'rest' || !at) return s;
      const did = s.blocks[at.block].rows[at.row], marked = setRow(s, at.block, at.row, { felt: a.felt }), from = at.block !== s.block;
      const said = s.blocks[at.block].move, base = s.base ?? (from ? { reps: did.asked?.reps ?? did.reps, weight: did.weight } : { reps: rowOf(s).reps, weight: rowOf(s).weight });
      const { target, text, other } = adjust(said, base, a.felt, at.row + 1, did, a.by ?? 'weight', s.blocks[at.block].careful);
      const changed = target.reps !== base.reps || target.weight !== base.weight;
      // The movement is finished: there is no next set to change today, so the answer is for next time.
      const stays = `${INFO[said].name} stays the same next time.`;
      if (from) return { ...marked, base, change: changed ? { text: `${text.replace(/\.$/, '')} next time.`, undo: { ...before(marked), base, change: { text: stays, undo: null } } } : { text: a.felt === 'easy' ? text : stays, undo: null } };
      const aimed = aim(marked, target);
      return { ...aimed, base, fixing: null, change: { text, other, was: changed ? base : undefined, undo: changed ? { ...before(aim(marked, base)), base, change: { text: `Set ${s.row + 1} is back to ${targetText(base, move)}.`, undo: null } } : null } };
    }
    case 'pain': {
      const at = lastDone(s); if (s.phase !== 'rest' || !at) return s;
      const marked = setRow(s, at.block, at.row, { pain: a.pain });
      if (a.pain === 'fine') return { ...marked, change: { text: 'Good. The next set stays the same.', undo: null } };
      return { ...marked, change: null, cover: 'hurts' };
    }
    case 'undo': return s.change?.undo ? { ...s.change.undo, rest: s.change.undo.rest ? s.rest : s.change.undo.rest } : s;
    case 'step': {
      const at = s.fixing ?? s.row, row = blockOf(s).rows[at];
      const reps = a.field === 'reps' ? Math.max(s.fixing === null ? 1 : 0, Math.min(50, row.reps + a.by)) : row.reps;
      const weight = a.field === 'weight' ? stepped(move, row.weight, a.by) : row.weight;
      if (s.fixing !== null || s.phase === 'set') return setRow(s, s.block, at, { reps, weight });
      return { ...aim(s, { reps, weight }), base: null, change: s.phase === 'ready' && s.change ? { ...s.change, was: undefined } : null };
    }
    case 'fix': {
      const at = lastDone(s), felt = at && s.blocks[at.block].rows[at.row].felt, open: State = { ...s, fixing: a.row };
      // A corrected set is judged again, so the next one always follows what was really done.
      return a.row === null && felt && s.phase === 'rest' && s.change?.undo ? reduce(open, { type: 'felt', felt }) : open;
    }
    case 'more-rest': return { ...s, rest: s.rest + 30 };
    case 'tick': return s.rest > 0 && (s.phase === 'rest' || s.phase === 'ready') && s.cover !== 'help' ? { ...s, rest: s.rest - 1 } : s;
    case 'open': return { ...s, cover: a.cover, fixing: null };
    case 'close': return { ...s, cover: null };
    case 'place': return { ...s, hurt: { place: s.hurt?.place === a.place ? null : a.place, move } };
    case 'swap': {
      const to = swapFor(move, s.hurt?.place ?? null).move, left = setsLeft(s), kept = blockOf(s).rows.filter((r) => r.done);
      const fresh: Block = { move: to, insteadOf: blockOf(s).insteadOf ?? move, careful: true, rows: rows(to, left) }, old: Block = { ...blockOf(s), rows: kept };
      const blocks = [...s.blocks.slice(0, s.block), ...(kept.length ? [old] : []), fresh, ...s.blocks.slice(s.block + 1)];
      const hurt = s.hurt ?? { place: null, move };
      return { ...s, hurt, blocks, block: s.block + (kept.length ? 1 : 0), row: 0, cover: null, fixing: null, phase: 'ready', rest: breath(s), base: null, checking: true, change: { text: `${INFO[to].name} instead${because({ ...s, hurt })}.`, undo: before(s) } };
    }
    case 'lighten': {
      const row = rowOf(s), was = { reps: row.reps, weight: row.weight }, hurt = s.hurt ?? { place: null, move };
      const eased = aim(s, lighter(move, was));
      return { ...eased, blocks: eased.blocks.map((b, i) => (i === s.block ? { ...b, careful: true } : b)), hurt, cover: null, fixing: null, phase: 'ready', rest: breath(s), base: null, checking: true, change: { text: `Lighter${because({ ...s, hurt })}.`, was, undo: before(s) } };
    }
    case 'skip': {
      const next = nextBlock(s); if (!next) return reduce(s, { type: 'finish' });
      const kept = blockOf(s).rows.filter((r) => r.done), blocks = s.blocks.flatMap((b, i) => (i !== s.block ? [b] : kept.length ? [{ ...b, rows: kept }] : []));
      return { ...s, blocks, block: s.block + (kept.length ? 1 : 0), row: 0, cover: null, fixing: null, phase: 'ready', rest: breath(s), base: null, checking: false, lastSet: false, change: { text: `Skipped the rest of ${INFO[move].plain}.`, undo: before(s) } };
    }
    case 'finish': return { ...s, cover: null, fixing: null, phase: 'finish', change: null, pausedFrom: s.phase === 'paused' ? s.pausedFrom : s.phase };
    case 'back': return { ...s, phase: s.pausedFrom, leftover: null };
    case 'pause': return { ...s, cover: null, fixing: null, phase: 'paused', pausedFrom: s.phase };
    case 'resume': return { ...s, phase: s.pausedFrom };
    case 'last-set': return a.on === false ? { ...s, cover: null, lastSet: false, change: { text: 'Back to the whole workout.', undo: null } } : { ...s, cover: null, lastSet: true, change: { text: 'You finish after this set.', undo: before(s) } };
    case 'leftover': return { ...s, leftover: a.to };
    case 'remember': return { ...s, remember: a.on };
    case 'save': return { ...s, phase: 'saved' };
    case 'again': return start();
  }
}

/** Every main state, by the name the address uses. */
export const STATES: Record<string, readonly Action[]> = {
  set: [], question: [{ type: 'done' }], easy: [{ type: 'done' }, { type: 'felt', felt: 'easy' }], right: [{ type: 'done' }, { type: 'felt', felt: 'right' }], hard: [{ type: 'done' }, { type: 'felt', felt: 'hard' }],
  hurts: [{ type: 'done' }, { type: 'open', cover: 'hurts' }], knee: [{ type: 'done' }, { type: 'open', cover: 'hurts' }, { type: 'place', place: 'knee' }],
  swapped: [{ type: 'done' }, { type: 'open', cover: 'hurts' }, { type: 'place', place: 'knee' }, { type: 'swap' }],
  lighter: [{ type: 'done' }, { type: 'open', cover: 'hurts' }, { type: 'place', place: 'knee' }, { type: 'lighten' }],
  check: [{ type: 'done' }, { type: 'open', cover: 'hurts' }, { type: 'place', place: 'knee' }, { type: 'lighten' }, { type: 'start' }, { type: 'done' }],
  skipped: [{ type: 'done' }, { type: 'open', cover: 'stop' }, { type: 'skip' }], stop: [{ type: 'done' }, { type: 'open', cover: 'stop' }],
  last: [{ type: 'done' }, { type: 'open', cover: 'stop' }, { type: 'last-set' }], paused: [{ type: 'done' }, { type: 'pause' }],
  help: [{ type: 'done' }, { type: 'open', cover: 'help' }], finish: [{ type: 'done' }, { type: 'felt', felt: 'easy' }, { type: 'finish' }],
  saved: [{ type: 'done' }, { type: 'felt', felt: 'easy' }, { type: 'finish' }, { type: 'leftover', to: 'thursday' }, { type: 'save' }],
};
export const open = (name: string | null | undefined): State => (STATES[name ?? ''] ?? []).reduce(reduce, start());

/** The name a framing page hears. */
export function screenOf(s: State): string {
  if (s.cover) return s.cover;
  if (s.phase === 'rest') return s.checking ? 'check' : s.change ? 'adjusted' : 'question';
  return s.phase;
}
