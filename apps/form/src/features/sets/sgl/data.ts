// The sample person, their plan and their goals, shared by all ten takes, and the few rules the takes have in common:
// reading a goal in someone's own words, hearing when something needs a doctor, and one step of Undo.
// Everything here is invented. Weights are what this person lifts. Nothing here says what a weight means for daily life.
import { useCallback, useState } from 'react';
import type { MotionId } from './motions';

export const TODAY = 'Tuesday 2 March';
export type MoveId = 'squat' | 'lunge' | 'deadlift' | 'carry' | 'press' | 'row' | 'pushup' | 'calf';
export type Move = {
  id: MoveId; name: string; /** In a sentence. */ plain: string; motion: MotionId; days: string;
  /** Nine weeks, oldest first. */ history: readonly number[]; unit: 'kg' | 'reps'; each?: boolean; sets: number; reps: string;
  /** The everyday thing it has in common with, and what it leaves out. */ like: string; not: string; cue: string;
};
export const MOVES: Record<MoveId, Move> = {
  squat: { id: 'squat', name: 'Goblet squat', plain: 'squats', motion: 'low', days: 'Tue, Fri', history: [8, 8, 10, 10, 10, 12, 12, 12, 14], unit: 'kg', sets: 3, reps: '8', like: 'Lowering yourself and standing up again, with something in your arms.', not: 'A chair, a bed and a garden are all different heights.', cue: 'Sit between your feet' },
  lunge: { id: 'lunge', name: 'Reverse lunge', plain: 'lunges', motion: 'lunge', days: 'Tue, Fri', history: [0, 0, 0, 2, 2, 4, 4, 6, 6], unit: 'kg', each: true, sets: 3, reps: '8 a side', like: 'One foot in front, then standing up through that leg.', not: 'It starts from standing. Real life starts lower, or on a step.', cue: 'Drop straight down' },
  deadlift: { id: 'deadlift', name: 'Romanian deadlift', plain: 'deadlifts', motion: 'hinge', days: 'Tue', history: [24, 24, 26, 28, 28, 30, 32, 32, 36], unit: 'kg', sets: 3, reps: '8', like: 'Bending at the hips to pick something up, with your back steady.', not: 'A suitcase or a bag of compost is an awkward shape. A bar isn’t.', cue: 'Send your hips back' },
  carry: { id: 'carry', name: 'Farmer’s carry', plain: 'carries', motion: 'low', days: 'Fri', history: [8, 8, 8, 10, 10, 10, 12, 12, 12], unit: 'kg', each: true, sets: 3, reps: '40 m', like: 'Walking with a weight in each hand.', not: 'It is flat here. There are no stairs, no door and no wet shoes.', cue: 'Walk tall, short steps' },
  press: { id: 'press', name: 'Overhead press', plain: 'presses', motion: 'reach', days: 'Fri', history: [4, 4, 5, 5, 5, 6, 6, 6, 7], unit: 'kg', each: true, sets: 3, reps: '8', like: 'Putting something up above your head.', not: 'A rack is in an aisle, with people waiting and one handle to hold.', cue: 'Ribs down, legs still' },
  row: { id: 'row', name: 'Bent-over row', plain: 'rows', motion: 'hinge', days: 'Tue', history: [6, 6, 8, 8, 8, 10, 10, 10, 10], unit: 'kg', each: true, sets: 3, reps: '10', like: 'Pulling a weight in towards you.', not: 'In real life you often pull with one arm and a twist.', cue: 'Pull toward your belly' },
  pushup: { id: 'pushup', name: 'Raised push-up', plain: 'push-ups', motion: 'floor', days: 'Tue, Fri', history: [5, 6, 6, 7, 8, 8, 9, 10, 10], unit: 'reps', sets: 2, reps: '10', like: 'Pushing yourself up with your arms.', not: 'Your hands are on a bench here. The floor is lower.', cue: 'Keep one long line' },
  calf: { id: 'calf', name: 'Calf raise', plain: 'calf raises', motion: 'toes', days: 'Fri', history: [10, 10, 12, 12, 14, 14, 15, 16, 16], unit: 'reps', sets: 2, reps: '16', like: 'Pushing off at every step, uphill most of all.', not: 'A long day of walking is hours, not sixteen reps.', cue: 'Rise, pause, lower' },
};
export const amount = (id: MoveId, at = -1): string => { const m = MOVES[id], n = m.history.at(at) ?? 0; return m.unit === 'reps' ? `${n} reps` : n === 0 ? 'no weight' : m.each ? `2\u00a0×\u00a0${n}\u00a0kg` : `${n}\u00a0kg`; };
/** "from 8 kg to 14 kg". What was lifted, and nothing about what it means. */
export const change = (id: MoveId): string => `${amount(id, 0)} in January, ${amount(id)} now`;

export type Part = { id: string; name: string; motion: MotionId; at: number; moves: readonly MoveId[] };
export type GoalId = 'floor' | 'stairs' | 'case' | 'garden' | 'walk';
export type Goal = { id: GoalId; words: string; short: string; ing: string; parts: readonly Part[] };
export const GOALS: Record<GoalId, Goal> = {
  floor: { id: 'floor', words: 'Get up from the floor without holding on to the sofa', short: 'Up from the floor', ing: 'getting up from the floor', parts: [
    { id: 'push', name: 'Push up off your hands', motion: 'floor', at: 0.02, moves: ['pushup'] }, { id: 'foot', name: 'Bring one foot in front', motion: 'lunge', at: 0.5, moves: ['lunge'] }, { id: 'rise', name: 'Stand up through that leg', motion: 'lunge', at: 0.78, moves: ['lunge', 'squat'] }] },
  stairs: { id: 'stairs', words: 'Carry the shopping up two flights without stopping', short: 'Shopping up the stairs', ing: 'carrying the shopping upstairs', parts: [
    { id: 'hold', name: 'Pick up both bags', motion: 'hinge', at: 0.5, moves: ['deadlift'] }, { id: 'carry', name: 'Keep hold of them', motion: 'low', at: 0, moves: ['carry'] }, { id: 'climb', name: 'Push up each step', motion: 'lunge', at: 0.8, moves: ['lunge', 'calf'] }] },
  case: { id: 'case', words: 'Lift my suitcase into the overhead rack', short: 'Suitcase overhead', ing: 'lifting the suitcase', parts: [
    { id: 'pick', name: 'Pick it up', motion: 'hinge', at: 0.5, moves: ['deadlift'] }, { id: 'chest', name: 'Bring it to your chest', motion: 'reach', at: 0.05, moves: ['row'] }, { id: 'up', name: 'Put it up and let go', motion: 'reach', at: 0.5, moves: ['press'] }] },
  garden: { id: 'garden', words: 'A full day in the garden and still feel all right the next day', short: 'A day in the garden', ing: 'a day in the garden', parts: [
    { id: 'down', name: 'Get down to the beds', motion: 'low', at: 0.5, moves: ['squat'] }, { id: 'bend', name: 'Bend and pick up', motion: 'hinge', at: 0.5, moves: ['deadlift'] }, { id: 'stand', name: 'Stand up again', motion: 'low', at: 0.8, moves: ['squat', 'lunge'] }] },
  walk: { id: 'walk', words: 'Walk the coast path in May, five days in a row', short: 'The coast path in May', ing: 'long days of walking', parts: [
    { id: 'up', name: 'Push off uphill', motion: 'toes', at: 0.45, moves: ['calf'] }, { id: 'down', name: 'Hold yourself back downhill', motion: 'low', at: 0.32, moves: ['squat'] }, { id: 'step', name: 'High steps and stiles', motion: 'lunge', at: 0.6, moves: ['lunge'] }] },
};
export const GOAL_LIST = Object.values(GOALS);

/* ---------------- reading someone's own words ---------------- */

type Rule = { find: RegExp; move?: MoveId; /** What Form hears in the word. */ hears: string };
const RULES: readonly Rule[] = [
  { find: /\b(without [a-z’']+(?:ing)?(?: (?:on to|onto|for|at|to) (?:the |a |my )?[a-z]+)?|all day|(?:a )?full day|easily|the next day|in a row|on my own)\b/i, hears: 'How it should go. Only you can judge this part.' },
  { find: /\b(floor|ground|kneel\w*|knees)\b/i, move: 'lunge', hears: 'Getting down and up again.' },
  { find: /\b(chair|sofa|bed|bath|toilet|low|garden\w*|weed\w*|crouch\w*)\b/i, move: 'squat', hears: 'Lowering yourself and standing up.' },
  { find: /\b(carry\w*|shopping|bags?|groceries|boxe?s?)\b/i, move: 'carry', hears: 'Holding on while you walk.' },
  { find: /\b(stairs?|flights?|steps|climb\w*|hills?|uphill|stiles?)\b/i, move: 'lunge', hears: 'Pushing up, one leg at a time.' },
  { find: /\b(overhead|rack|shelf|shelves|cupboard|reach\w*)\b/i, move: 'press', hears: 'Putting something up above your head.' },
  { find: /\b(lift\w*|pick\w*|suitcase|case|compost|heavy|dig\w*|grandchild\w*|grandson|granddaughter)\b/i, move: 'deadlift', hears: 'Picking something up.' },
  { find: /\b(walk\w*|hik\w*|path|dance|dancing)\b/i, move: 'calf', hears: 'Time on your feet.' },
];
export type Heard = { text: string; hears?: string; move?: MoveId };
/** Cuts a sentence into plain words and the words Form can do something with. Each rule is used once. */
export function understand(sentence: string): Heard[] {
  const found: { from: number; to: number; rule: Rule }[] = [];
  for (const rule of RULES) { const m = rule.find.exec(sentence); if (m && !found.some((f) => m.index < f.to && m.index + m[0].length > f.from)) found.push({ from: m.index, to: m.index + m[0].length, rule }); }
  found.sort((a, b) => a.from - b.from); const out: Heard[] = []; let at = 0;
  for (const f of found) { if (f.from > at) out.push({ text: sentence.slice(at, f.from) }); out.push({ text: sentence.slice(f.from, f.to), hears: f.rule.hears, move: f.rule.move }); at = f.to; }
  if (at < sentence.length) out.push({ text: sentence.slice(at) });
  return out;
}
export const movesIn = (sentence: string): MoveId[] => [...new Set(understand(sentence).flatMap((h) => (h.move ? [h.move] : [])))];

/** Words that mean a person should look at this, not an app. */
const WORRY = /\b(pains?|painful|hurts?|hurting|dizzy|dizziness|faint\w*|numb\w*|tingl\w*|chest|suddenly|sudden|fell|falls?|falling|can’?'?t (?:any ?more|do it any ?more)|breathless|swollen|collapsed?)\b/i;
export const worrying = (words: string): boolean => WORRY.test(words);

/* ---------------- state ---------------- */

export type StateName = 'none' | 'new' | 'going' | 'hard' | 'paused' | 'done';
export const STATES: readonly StateName[] = ['none', 'new', 'going', 'hard', 'paused', 'done'];
export type VersionProps = { start: StateName | null };

/** What a take remembers, with the last change named and one step of Undo. */
export function useKept<S extends object>(first: S) {
  const [kept, setKept] = useState<{ now: S; was: S | null; said: string | null }>({ now: first, was: null, said: null });
  const change = useCallback((patch: Partial<S>, said?: string) => setKept((x) => ({ now: { ...x.now, ...patch }, was: said ? x.now : x.was, said: said ?? x.said })), []);
  const undo = useCallback(() => setKept((x) => (x.was ? { now: x.was, was: null, said: null } : x)), []);
  const quiet = useCallback(() => setKept((x) => ({ ...x, was: null, said: null })), []);
  return { s: kept.now, change, undo, quiet, said: kept.said };
}
