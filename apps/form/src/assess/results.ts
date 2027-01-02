// What an answer says, in plain words, and what it changes. An answer never says why, how fit someone is, or what is wrong.
import { addDays, TODAY } from '../whole/core/dates';
import { fits } from '../whole/core/care';
import { nameOf, sayMove } from '../whole/core/facts';
import type { Facts, PlannedMove, SetGoal } from '../whole/core/types';
import { lessonOf } from '../teaching/core/lessons';
import { checkById, checks, SIDES, standing, type CheckId, type Side } from './checks';

export type Effort = 'easy' | 'okay' | 'hard';
/** One side's answer: a choice, a number, or not sure. For the knee to the wall a number is inches, from their own tape measure. */
export type Answer = string | number | 'unsure';
/** What came of one check. Everything but `done` counts as not known, never as a zero. */
export type Said = { state: 'done' | 'cant' | 'skipped' | 'hurt' | 'unseen'; left?: Answer; right?: Answer; count?: number | 'unsure'; hands?: boolean; effort?: Effort; /** Where it hurt. */ where?: string; /** The camera offered this and the person agreed. */ camera?: boolean };
export type SaidAll = Partial<Record<CheckId, Said>>;
export const effortName: Record<Effort, string> = { easy: 'Five or more', okay: 'About three', hard: 'One or none' };
/** Asked after a counted check, and after the first real set. */
export const EFFORT_ASK = 'How many more could you have done?';
const left: Record<Effort, string> = { easy: ', with five or more left', okay: ', with about three left', hard: ', with one or none left' }, spare = (e?: Effort) => (e ? left[e] : '');

/* ---------------- one side ---------------- */

/** The knee to the wall can be measured with a tape instead of picked. The person measures and types it; the camera never does. */
export const TAPE = { ask: 'How many inches from your @ toes to the wall?', open: 'Use a tape measure', from: 4, max: 8 } as const;
/** An answer as one of the check's own choices, so a measured one works everywhere a picked one does. A fist is about four inches. */
export const pickOf = (id: CheckId, a?: Answer): Answer | undefined => (id === 'ankles' && typeof a === 'number' ? (a >= 4 ? 'fist' : a >= 1 ? 'fingers' : 'close') : a);
const inches = (n: number) => `${n} ${n === 1 ? 'inch' : 'inches'}`;

const known = (a?: Answer): a is string | number => a !== undefined && a !== 'unsure';
/** The answer as it is read back: "touched the wall", "6 seconds", "Not sure". */
export function sayAnswer(id: CheckId, a?: Answer): string {
  const c = checkById[id]; if (a === undefined) return 'Not done yet'; if (a === 'unsure') return 'Not sure';
  if (c.choices && typeof a === 'number') return a < 1 ? 'right at the wall' : `${inches(a)} from the wall`;
  if (c.choices) return c.choices.find((x) => x.id === a)?.said ?? 'Not sure';
  return `${a} ${c.count!.unit === 'sec' ? (a === 1 ? 'second' : 'seconds') : a === 1 ? 'time' : 'times'}${c.count!.unit === 'sec' && Number(a) >= c.count!.max ? ', the whole time' : ''}`;
}
/** The same in a word or two, for a small space. */
export const shortAnswer = (id: CheckId, a?: Answer): string => (known(a) ? checkById[id].choices ? typeof a === 'number' ? inches(a) : { touch: 'Touched', near: 'Nearly', far: 'Further', above: 'Above hip', level: 'Hip height', below: 'Below hip', fist: 'A fist', fingers: 'A few fingers', close: 'At the wall' }[String(a)] ?? '' : `${a} ${checkById[id].count!.unit === 'sec' ? 'sec' : ''}`.trim() : a === 'unsure' ? 'Not sure' : 'Not yet');
/** How far along an answer is, 0 to 1, for a drawing. Null when it isn't known. Never call it a score. */
export function reachOf(id: CheckId, a?: Answer): number | null {
  if (!known(a)) return null; const c = checkById[id]; if (c.choices) return 1 - c.choices.findIndex((x) => x.id === pickOf(id, a)) / c.choices.length; return Math.min(1, Number(a) / c.count!.max);
}
/** Which side went further, `same`, or null when one of them isn't known. Seconds need to be three apart to count as different. */
export function further(id: CheckId, said?: Said): Side | 'same' | null {
  if (!said || said.state !== 'done' || !known(said.left) || !known(said.right) || !checkById[id].sided) return null;
  const c = checkById[id], taped = typeof said.left === 'number' && typeof said.right === 'number', place = (a: Answer) => (c.choices && !taped ? -c.choices.findIndex((x) => x.id === pickOf(id, a)) : Number(a)), by = place(said.left) - place(said.right);
  return Math.abs(by) < (c.choices ? 1 : 3) ? 'same' : by > 0 ? 'left' : 'right';
}

/* ---------------- a result ---------------- */

const more: Partial<Record<CheckId, (a: string, b: string) => string>> = {
  shoulders: (a, b) => `Your ${a} arm went further than your ${b}.`, hips: (a, b) => `Your ${a} knee came up higher than your ${b}.`, ankles: (a, b) => `Your ${a} knee reached the wall from further back than your ${b}.`,
  balance: (a, b) => `You stood longer on your ${a} leg than your ${b}.`, side: (a, b) => `You held longer on your ${a} side than your ${b}.`,
};
const same: Partial<Record<CheckId, string>> = { shoulders: 'Both arms went about as high.', hips: 'Both knees came up about as high.', ankles: 'Both sides reached about as far.', balance: 'You stood about as long on each leg.', side: 'You held about as long on each side.' };
export type Result = {
  id: CheckId; name: string; /** One plain sentence about what happened. */ words: string;
  state: 'known' | 'unsure' | 'cant' | 'skipped' | 'hurt' | 'unseen' | 'notyet'; further: Side | 'same' | null; camera?: boolean;
};
export function resultOf(id: CheckId, said?: Said): Result {
  const c = checkById[id], base = { id, name: c.name, further: further(id, said), camera: said?.camera };
  if (!said) return { ...base, state: 'notyet', words: 'Not done yet. Do it any day.' };
  if (said.state === 'hurt') return { ...base, state: 'hurt', words: 'You stopped because it hurt. We’ll leave it alone.' };
  if (said.state === 'cant') return { ...base, state: 'cant', words: 'You couldn’t do this one today. Your plan starts easy here.' };
  if (said.state === 'unseen') return { ...base, state: 'unseen', words: 'Couldn’t see this one. Your plan starts easy here, or you can do it without the camera.' };
  if (said.state === 'skipped') return { ...base, state: 'skipped', words: 'You skipped it. Your plan starts easy here.' };
  if (c.sided) {
    if (!known(said.left) && !known(said.right)) return { ...base, state: 'unsure', words: 'Not sure. Your plan starts easy here.' };
    if (!known(said.left) || !known(said.right)) { const side = known(said.left) ? 'left' : 'right'; return { ...base, state: 'unsure', words: `${side === 'left' ? 'Left' : 'Right'} was ${sayAnswer(id, said[side])}. Not sure about the other.` }; }
    const f = base.further; return { ...base, state: 'known', words: f === 'same' ? same[id]! : more[id]!(f!, f === 'left' ? 'right' : 'left') };
  }
  if (typeof said.count !== 'number') return { ...base, state: 'unsure', words: 'Not sure how many. Your plan starts easy here.' };
  const n = said.count, full = n >= c.count!.max;
  return { ...base, state: 'known', words: id === 'chair' ? `You stood up ${n} ${n === 1 ? 'time' : 'times'}${said.hands ? ' with your hands helping' : ' without your hands'}${spare(said.effort)}.` : `You did ${full ? `all ${n}` : n} at the counter${spare(said.effort)}.` };
}
export const resultsOf = (said: SaidAll) => checks.map((c) => resultOf(c.id, said[c.id]));
/** Said under every list of results. */
export const NOT_A_GRADE = 'This shows where to start. It isn’t a grade, and it doesn’t say why.';
/** How sure this is. Said once with the results. */
export const ONE_TRY = 'It’s one try on one day. Your first workouts tell us more.';
export const BOTH_SIDES = 'Many people have a side that goes further. You’ll do the same on both.';

/* ---------------- what it changes ---------------- */

export type Change = { check: CheckId | null; /** The movement it was. */ from: PlannedMove; to: PlannedMove; /** Why, in one sentence. */ why: string; kind: 'swap' | 'amount' | 'how' | 'same' };
const reps = (n: number, count: number): SetGoal[] => Array.from({ length: n }, () => ({ reps: count, load: null })), secs = (n: number, time: number): SetGoal[] => Array.from({ length: n }, () => ({ secs: time, load: null }));
const share = (n: number, effort?: Effort) => Math.max(4, Math.min(10, Math.round(n * (effort === 'hard' ? 0.5 : 0.7))));
/** What a movement in the first plan is there for. Only the first one of each kind follows the check. */
const slots = { legs: ['bodyweight-squat', 'goblet-squat', 'sit-to-stand'], over: ['overhead-press'], push: ['wall-push-up', 'incline-push-up', 'push-up', 'knee-push-up'], step: ['step-up', 'split-squat', 'reverse-lunge'], trunk: ['knee-plank', 'forearm-plank', 'dead-bug', 'bird-dog', 'toe-taps'] } as const;
/**
 * How the first plan follows from the answers. Anything not known starts at the easiest comfortable place. Both sides always get the same work.
 * The amounts are our working rules and need a trainer's review.
 */
export function changesFor(f: Facts, said: SaidAll): Change[] {
  const w = f.workouts.find((x) => !x.done); if (!w) return [];
  const has = (id: CheckId) => resultOf(id, said[id]).state === 'known';
  const first = (m: PlannedMove, slot: keyof typeof slots) => w.moves.find((x) => (slots[slot] as readonly string[]).includes(x.id)) === m;
  return w.moves.map((m): Change => {
    const to = (check: CheckId, id: string, sets: SetGoal[], why: string): Change => {
      const ok = id.startsWith('check-') || fits(f, id), next: PlannedMove = ok ? { key: m.key, id, sets, why, ...(/press|row|hinge|goblet/.test(id) && !/push/.test(id) ? { find: true } : null) } : { ...m, why };
      const kind = next.id !== m.id ? 'swap' : sayMove(next) !== sayMove({ ...m, find: next.find }) ? 'amount' : 'how'; return { check, from: m, to: next, why, kind };
    };
    if (first(m, 'legs')) {
      const c = said.chair, a = said.ankles, n = typeof c?.count === 'number' ? c.count : 0;
      if (!has('chair')) return to('chair', 'sit-to-stand', reps(2, 6), 'We don’t know this one yet, so it starts easy, with a chair.');
      if (c!.hands) return to('chair', 'sit-to-stand', reps(2, share(n, c!.effort)), 'Your hands helped you up, so start to a chair and use them as much as you like.');
      if (c!.effort === 'easy' && pickOf('ankles', a?.left) === 'fist' && pickOf('ankles', a?.right) === 'fist') return to('chair', m.id, reps(3, share(n)), `You stood up ${n} times with plenty left, so squats stay in.`);
      return to('chair', 'sit-to-stand', reps(c!.effort === 'hard' ? 2 : 3, share(n, c!.effort)), `You stood up ${n} times, so sets of ${share(n, c!.effort)} leave you some to spare. The chair keeps every one the same depth.`);
    }
    if (first(m, 'over')) {
      const a = said.shoulders; if (has('shoulders') && a!.left === 'touch' && a!.right === 'touch') return to('shoulders', m.id, m.sets, 'Both thumbs touched the wall, so you press overhead from the start.');
      const id = fits(f, 'floor-press') ? 'floor-press' : 'side-raise', short = a && a.left !== 'touch' && a.right !== 'touch' ? 'Your arms' : 'One arm';
      return to('shoulders', id, m.sets, !has('shoulders') ? 'We don’t know this one yet, so you start with your arms lower.' : `${short} stopped short of the wall, so you ${id === 'floor-press' ? 'press lying down first. Overhead comes later.' : 'start at shoulder height.'}`);
    }
    if (first(m, 'push')) {
      const p = said.pushup, n = typeof p?.count === 'number' ? p.count : 0;
      if (!has('pushup')) return to('pushup', 'wall-push-up', reps(2, 6), 'We don’t know this one yet, so your hands stay high, on a wall.');
      return n >= 6 && p!.effort !== 'hard' ? to('pushup', 'check-pushup', reps(2, share(n)), `You did ${n} at the counter, so your sets go there. ${share(n)} at a time leaves you some to spare.`) : to('pushup', 'wall-push-up', reps(2, 6), 'The counter asked a lot, so your hands go higher, on a wall.');
    }
    if (first(m, 'step')) {
      const b = said.balance, h = said.hips, low = h?.state === 'done' && (h.left === 'below' || h.right === 'below'), both = low && h!.left === h!.right, brief = has('balance') && Number(b!.left) < 10 && Number(b!.right) < 10;
      if (has('balance') && b!.left === 10 && b!.right === 10 && !low) return to('balance', m.id, m.sets, 'You stood ten seconds on each leg, so steps stay as planned.');
      return to('balance', m.id, m.sets, `${!has('balance') ? 'We don’t know your balance yet, so' : low ? `${both ? 'Your knees' : 'One knee'} stopped below your hip, so use your lowest step, and` : `You stood less than ten seconds on ${brief ? 'each leg' : 'one leg'}, so`} do these beside a counter.`);
    }
    if (first(m, 'trunk')) {
      const x = said.side; if (!has('side')) return to('side', m.id, secs(2, 10), 'We don’t know this one yet, so the holds are short.');
      const each = Math.max(5, Math.floor(Math.min(Number(x!.left), Number(x!.right)) / 2)); return to('side', standing(f) ? 'check-lean-left' : 'check-side-left', secs(3, each), `${each} seconds is half of your shorter side. Both sides get the same.`);
    }
    return { check: null, from: m, to: m, why: 'Stays as it was. You find the weight in your first workout.', kind: 'same' };
  });
}
/** Every workout still to come gets the same changes. */
export const withChanges = (f: Facts, list: readonly Change[]): Facts => ({ ...f, workouts: f.workouts.map((w) => (w.done ? w : { ...w, moves: w.moves.map((m) => { const c = list.find((x) => x.from.id === m.id); return c ? { ...c.to, key: m.key } : m; }) })) });
/** "Sit to stand, 3 sets, 8 reps" */
export const sayPlanned = (m: PlannedMove) => `${nameOf(m.id)}, ${sayMove({ ...m, find: undefined })}`;

/* ---------------- short lessons ---------------- */

export type LessonId = 'ankles' | 'hips' | 'shoulders' | 'balance' | 'squat' | 'pushup' | 'side-hold' | 'sides' | 'lineup';
export type Lesson = { id: LessonId; title: string; /** What happened that opens it. */ because: string; minutes: number };
/** The checks where one side went further. */
const apartIn = (said: SaidAll) => checks.filter((c) => ['left', 'right'].includes(String(further(c.id, said[c.id]))));
/** At most two, the one that helps most first. Nothing that hurt, was skipped or isn't known opens a lesson. */
export function lessonsFor(said: SaidAll): Lesson[] {
  const list: Lesson[] = [], ok = (id: CheckId) => resultOf(id, said[id]).state === 'known', add = (id: LessonId, because: string) => list.push({ id, title: lessonOf(id).title, because, minutes: 2 });
  if (ok('chair') && (said.chair!.hands || said.chair!.effort === 'hard')) add('squat', said.chair!.hands ? 'Your hands helped you up.' : 'You had one or none left.');
  if (ok('ankles') && SIDES.some((x) => pickOf('ankles', said.ankles![x]) !== 'fist')) add('ankles', 'One or both knees reached the wall from close in.');
  // This one stands on one leg for a moment, so it is only for someone who did that in the check.
  const apart = apartIn(said);
  if (apart.length > 1 && ok('balance')) add('sides', `${apart.length} checks went further on one side.`);
  if (ok('balance') && SIDES.some((x) => Number(said.balance![x]) < 10)) add('balance', 'One leg was up for less than ten seconds.');
  if (ok('shoulders') && SIDES.some((x) => said.shoulders![x] !== 'touch')) add('shoulders', 'One arm stopped short of the wall.');
  if (ok('hips') && SIDES.some((x) => said.hips![x] === 'below')) add('hips', 'One knee stopped below your hip.');
  if (ok('pushup') && (Number(said.pushup!.count) < 6 || said.pushup!.effort === 'hard')) add('pushup', 'The counter asked a lot.');
  if (ok('side') && SIDES.some((x) => Number(said.side![x]) < 10)) add('side-hold', 'One side held for less than ten seconds.');
  return list.length ? list.slice(0, 2) : [{ id: 'lineup', title: lessonOf('lineup').title, because: 'A good first lesson for everyone.', minutes: 2 }];
}

const about: Partial<Record<LessonId, CheckId>> = { ankles: 'ankles', hips: 'hips', shoulders: 'shoulders', balance: 'balance', squat: 'chair', pushup: 'pushup', 'side-hold': 'side' };
/** What someone saw, for a lesson to begin with, always from their own answers. Null when there is nothing to say back. */
export function sawFor(id: LessonId, said: SaidAll): string | null {
  const apart = apartIn(said), check = id === 'sides' ? (apart.find((c) => c.id === 'balance') ?? apart[0])?.id : about[id], r = check && resultOf(check, said[check]);
  return r?.state === 'known' ? `You saw that ${r.words[0].toLowerCase()}${r.words.slice(1)}` : null;
}

/* ---------------- the next check ---------------- */

/** Five weeks on: long enough for the work to show. Changeable, from four weeks to six. */
export const AGAIN = 35, AGAIN_FROM = 28, AGAIN_TO = 42;
export const againOn = (from = TODAY) => addDays(from, AGAIN);

/* ---------------- the camera and the body scan: made-up results ---------------- */

/**
 * What the camera would offer, for the picture only. It counts one thing, getting up from a chair, seen from the front, and someone can correct it.
 * Nothing else has been tested, so nothing else shows a reading: no seconds, no reach, no heel, back or hip position.
 */
export const cameraOffers: Record<CheckId, { count: number } | { unsure: string }> = {
  shoulders: { unsure: 'We can’t tell where your thumbs are. You say.' }, hips: { unsure: 'We can’t tell how high your knee is. You say.' }, ankles: { unsure: 'We can’t see whether your heel stayed down. You say.' }, balance: { unsure: 'The camera doesn’t time this yet. You say.' },
  chair: { count: 11 }, pushup: { unsure: 'The camera doesn’t count these yet. You say.' }, side: { unsure: 'The camera doesn’t time this yet. You say.' },
};
/** What the body scan could show one day: two lengths, each as a range, and sometimes nothing. They change nothing in the plan. */
export const scanSample = { armSpan: { name: 'Arm span', from: '5 ft 6 in', to: '5 ft 10 in' }, hipToAnkle: { name: 'Hip to ankle', from: '32 in', to: '35 in' } } as const;
/** Before a scan. A height that is a little off moves both lengths, so it is checked first. The wall mark is optional and has not passed its own test. */
export const SCAN = { before: 'Check your height against a wall first. Even an inch changes the ranges.', wall: 'Want a closer range? Mark how far your arms reach on a wall.', ranges: 'These are ranges, and your real length can fall outside them.' } as const;
