// How each try goes: one side then the other, how many, how slowly, and the easier way. And how the app says back what someone noticed,
// in their own words. It repeats the answer and never explains what the answer could mean about a body.
import { addDays, daysBetween, longDay, shortDate, TODAY, weekday } from '../../whole/core/dates';
import { useForm } from '../../whole/core/store';
import type { Facts } from '../../whole/core/types';
import { sayAnswer, type Beat, type Lesson, type LessonId } from '../core/lessons';
import type { Kept, NoteOf } from '../core/keep';
import { showsBoth } from '../figure/clips';
import type { Side } from '../figure/Teacher';
import { ownMove, type OwnMove } from './moves';

type Pace = { /** Each side on its own, right first. */ sides?: boolean; /** Times in one turn. */ reps: number; /** Seconds to stay at the far end. */ stay?: number; /** Counted out loud in the words, so counted here. */ count?: boolean; easy?: OwnMove; part?: string };
const pace: Record<LessonId, Pace> = {
  'effort-or-pain': { reps: 8 }, ankles: { sides: true, reps: 3, stay: 1, easy: 'ankle-sit', part: 'knee' }, hips: { sides: true, reps: 3, count: true, part: 'foot' }, 'good-form': { reps: 5 }, squat: { reps: 5, count: true }, sides: { sides: true, reps: 1, stay: 5, easy: 'knee-out', part: 'foot' },
  'sides-time': { sides: true, reps: 2, stay: 2, easy: 'press' }, hinge: { reps: 5 }, lineup: { reps: 2, stay: 3, easy: 'sit-tall' }, balance: { sides: true, reps: 1, stay: 9 }, shoulders: { reps: 4, stay: 1 }, pushup: { reps: 5 }, 'side-hold': { sides: true, reps: 1, stay: 6 },
};
export type Turn = Side | null;
export const paceOf = (l: Lesson) => pace[l.id];
export const turnsOf = (l: Lesson): readonly Turn[] => (pace[l.id].sides ? ['right', 'left'] : [null]);
export const secondsOf = (l: Lesson) => Math.round(l.seconds / turnsOf(l).length);
/** The person for one side of the try, or for its easier way. */
export function tryFor(l: Lesson, turn: Turn, easy: boolean): Beat {
  const side = turn ?? 'right', own = pace[l.id].easy;
  if (easy && own) return { show: ownMove(own, side), marks: own === 'ankle-sit' ? [{ kind: 'spot', at: 'heel', side, good: true }] : own === 'press' ? [{ kind: 'spot', at: 'ankle', side, good: true }] : undefined };
  if (easy && l.gentler) return l.gentler;
  if (l.id === 'ankles') return { show: ownMove('ankle-wall', side), marks: [{ kind: 'spot', at: 'heel', side, good: true, word: 'Heel down' }] };
  return turn ? { ...l.tryIt, marks: l.tryIt.marks?.map((m) => ('side' in m || m.kind === 'heights' ? m : { ...m, side })) } : l.tryIt;
}
/** How much smaller the movement gets when only its size changes. */
export const reachOf = (l: Lesson, easy: boolean) => (easy && !pace[l.id].easy && !l.gentler ? 0.5 : 1);
/** How far along a turn's movement is after some seconds, and how many are done. */
export function shareAt(l: Lesson, seconds: number, out: number): { share: number; done: number; round: number } {
  const { reps, stay = 0 } = pace[l.id], each = secondsOf(l) / reps, t = Math.max(0, seconds), done = Math.min(reps, Math.floor(t / each)), at = Math.min(each, t - done * each), move = Math.min(out, (each - stay - 0.6) / 2), hold = Math.min(each - move * 2 - 0.6, Math.max(stay, 0.6)), smooth = (x: number) => { const v = Math.min(1, Math.max(0, x)); return v * v * (3 - 2 * v); };
  return { share: done >= reps ? 0 : at < 0.3 + move + hold ? smooth((at - 0.3) / move) : 1 - smooth((at - 0.3 - move - hold) / move), done, round: done >= reps ? 0 : at / each };
}

/* ---------------- what someone noticed ---------------- */

export type Got = Pick<NoteOf, 'answer' | 'onRight' | 'onLeft'>;
export const some = (g: Got | null | undefined) => !!g && !!(g.answer || g.onRight || g.onLeft);
const each: Partial<Record<LessonId, { part: string; parts: string; say: Record<string, { one: string; both: string }> }>> = {
  ankles: { part: 'knee', parts: 'knees', say: { touch: { one: 'touched the wall', both: 'both knees touched the wall' }, close: { one: 'came close', both: 'both knees came close' }, far: { one: 'wasn’t close', both: 'neither knee was close' } } },
  shoulders: { part: 'arm', parts: 'arms', say: { all: { one: 'went to the wall', both: 'both arms went to the wall' }, close: { one: 'came close', both: 'both arms came close' }, far: { one: 'wasn’t close', both: 'neither arm was close' } } },
};
const level: Partial<Record<LessonId, [one: string, same: string]>> = { hips: ['turned more easily', 'both sides turned about the same'], sides: ['felt steadier', 'both sides felt about the same'], 'sides-time': ['felt easier', 'both sides felt about the same'], balance: ['felt steadier', 'both sides felt about the same'], 'side-hold': ['felt easier', 'both sides felt about the same'] };
const single: Partial<Record<LessonId, Record<string, string>>> = {
  'effort-or-pain': { work: 'your muscles working', little: 'you didn’t feel much' }, squat: { yes: 'your heels stayed down', little: 'your heels lifted a little', unsure: 'it was hard to tell about your heels' }, lineup: { lot: 'you could change it a lot', little: 'you could change it a little', none: 'it didn’t change much' },
  'good-form': { yes: 'you could slow it down', most: 'you could slow it down most of the time', no: 'slowing it down was hard' }, hinge: { legs: 'you felt it in the backs of your legs', hips: 'you felt it in your hips', none: 'you didn’t feel much' }, pushup: { yes: 'you kept one straight line', most: 'you kept one line most of the time', no: 'the line was hard to keep' },
};
/** "your right knee touched the wall and your left knee came close" */
function tell(l: Lesson, g: Got): string | null {
  const two = each[l.id];
  if (two && (g.onRight || g.onLeft)) { const r = g.onRight ? two.say[g.onRight] : null, f = g.onLeft ? two.say[g.onLeft] : null; if (r && f) return r === f ? r.both : `your right ${two.part} ${r.one} and your left ${two.part} ${f.one}`; return r ? `your right ${two.part} ${r.one}` : f ? `your left ${two.part} ${f.one}` : null; }
  if (!g.answer) return null; if (!l.noticed.answers.some((a) => a.id === g.answer)) return null; const lv = level[l.id]; if (lv) return g.answer === 'same' ? lv[1] : `your ${g.answer} side ${lv[0]}`;
  return single[l.id]?.[g.answer] ?? null;
}
export const sayNoticed = (l: Lesson, g: Got) => { const words = tell(l, g); return words ? `You noticed ${words}.` : null; };
export const sayShort = (l: Lesson, g: Got) => { const words = tell(l, g); return words ? `${words[0].toUpperCase()}${words.slice(1)}.` : null; };
/** One line for each side, when each side had its own answer. */
export const bySide = (l: Lesson, g: Got) => (g.onRight || g.onLeft ? ([['left', g.onLeft], ['right', g.onRight]] as const).map(([side, id]) => ({ side, id, word: id ? sayAnswer(l, id) : 'Not tried' })) : null);
/** How far the knee goes for each answer, so the person can do what someone saw. */
export const reached: Record<string, number> = { touch: 1, close: 0.72, far: 0.4, all: 1 };

/** What a movement check already showed, so the lesson can begin there. */
const fromCheck: Partial<Record<LessonId, Got & { say: string }>> = {
  ankles: { say: 'You saw your right knee reach the wall. Your left knee stopped a little short.', onRight: 'touch', onLeft: 'close' }, hips: { say: 'You saw your left knee come up to just below your hip.' },
  sides: { say: 'You saw that you stood longer on your right leg than on your left.' }, squat: { say: 'You saw that you used your hands to get up from the chair.' },
};
export const sawIn = (l: Lesson) => fromCheck[l.id] ?? { say: 'You tried this just now in your check.' };

/* ---------------- the explanation, built around the answer ---------------- */

export type Idea = { key: string; text: string; beat: Beat };
/** The step the answer points to first, then the one point, then the rest. Everyone gets all of it. */
export function ideasFor(l: Lesson, g: Got, chair: boolean): Idea[] {
  const at = [g.onRight, g.onLeft, g.answer].map((id) => l.noticed.answers.find((a) => a.id === id)?.step).filter((x) => x !== undefined), lead = at.length ? Math.max(...at) : null, steps = l.steps.map((text, i): Idea => ({ key: `step-${i}`, text, beat: l.beats[Math.min(i, 2)] })), point: Idea = { key: 'point', text: l.point, beat: chair && l.gentler ? l.gentler : l.main };
  return lead === null ? [point, ...steps] : [steps[lead], point, ...steps.filter((_, i) => i !== lead)];
}

/* ---------------- kept between visits ---------------- */

export type Draft = Got & { id: LessonId; guess?: string };
export const draftIn = (f: Pick<Facts, 'areas'>) => (f.areas.find as { draft?: Draft | null } | undefined)?.draft ?? null;
export function useDraft() { const [{ draft }, keep] = useForm().mine<{ draft: Draft | null }>('find', { draft: null }); return [draft, (next: Draft | null) => keep({ draft: next })] as const; }
/** When the next one comes, in words. */
export function sayWhen(k: Kept): string {
  if (k.often === 'daily') return k.passed >= 3 ? 'Next week' : 'Tomorrow'; if (k.often !== 'weekly') return 'Next, whenever you like'; const days = (k.on - weekday(TODAY) + 7) % 7 || 7, on = addDays(TODAY, days); return days === 1 ? 'Tomorrow' : `On ${longDay(on)}`;
}
export const sayAgo = (iso: string) => { const d = daysBetween(iso, TODAY); return d === 0 ? 'Today' : d === 1 ? 'Yesterday' : shortDate(iso); };
/** What each lesson is about, as part of a person and not as a lesson. */
export const partName: Record<LessonId, string> = { 'effort-or-pain': 'Effort', ankles: 'Your ankles', hips: 'Your hips', 'good-form': 'Good form', squat: 'Your squat', sides: 'Left and right', 'sides-time': 'Left and right, over time', hinge: 'Bending at the hips', lineup: 'How you stand', balance: 'On one leg', shoulders: 'Your shoulders', pushup: 'Your push-up', 'side-hold': 'Your side hold' };
export const twoSided = (b: Beat) => showsBoth(b.show);
