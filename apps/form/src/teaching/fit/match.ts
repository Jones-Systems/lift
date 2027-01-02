// Which lesson goes with what you train, when it shows up, and what was noticed there. `core/keep.ts` holds what every version remembers.
// This adds only what belongs to a workout: a lesson that waits at a movement, the one under way, and what was noticed mid-workout.
import { answerFor } from '../../whole/core/care';
import { addDays, daysBetween, longDay, TODAY } from '../../whole/core/dates';
import { beginWorkout, endRest, finishWorkout, logSet, nameOf, pause, skipMove, todays } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import type { Facts, Live, PlannedMove } from '../../whole/core/types';
import { warmOver } from '../../whole/areas/workout/moves';
import { isDone, isDue, isHurt, keptIn, lastDone, moments, nextLesson, notesOf, type Kept } from '../core/keep';
import { cueFor, lessonOf, lessons, lessonsFor, type Lesson, type LessonId } from '../core/lessons';
import { lookOf, sayNote } from './looks';
import { k } from './tokens';

/** What was noticed on one movement, in a workout. */
export type Seen = { lesson: LessonId; move: string; date: string; answer?: string };
/** The one lesson of the workout under way. */
export type Run = { lesson: LessonId; move: string; /** The movement in this workout. */ key: string; date: string; /** The thing to look for has been shown. */ looked?: boolean; answer?: string; /** Nothing more about it in this workout. */ over?: boolean; /** The reason has been read. */ read?: boolean };
export type Fit = { /** Someone asked to see it at a movement. */ wait: { lesson: LessonId; move: string; date: string } | null; run: Run | null; seen: Seen[] };
export const fresh: Fit = { wait: null, run: null, seen: [] };
export const fitIn = (f: Pick<Facts, 'areas'>): Fit => ({ ...fresh, ...(f.areas.fit as Partial<Fit> | undefined) });
export const putFit = (f: Facts, patch: Partial<Fit>): Facts => ({ ...f, areas: { ...f.areas, fit: { ...fitIn(f), ...patch } } });
const putKept = (f: Facts, patch: Partial<Kept>): Facts => ({ ...f, areas: { ...f.areas, teaching: { ...keptIn(f), ...patch } } });

/** "goblet squats", "push-ups", "overhead presses": how people say a movement they are about to do. */
export function many(id: string): string { const n = nameOf(id).toLowerCase().replace(/sit to stand$/, 'sit-to-stand'); return /(ss|ch)$/.test(n) ? `${n}es` : /s$/.test(n) ? n : /[^aeiou]y$/.test(n) ? n.replace(/y$/, 'ies') : `${n}s`; }
const may = (f: Facts, id: string) => { const a = answerFor(f, id).is; return a === 'yes' || a === 'help'; };
/** The first of some movements that a lesson has something to look for in. */
export const moveFor = (f: Facts, l: Lesson, moves: readonly { id: string }[]): string | null => moves.find((m) => l.moves.includes(m.id) && cueFor(l, m.id) && may(f, m.id))?.id ?? null;
const metOn = (f: Facts, id: LessonId) => fitIn(f).seen.some((x) => x.lesson === id);

export type Offer = { lesson: Lesson; /** The movement it goes with today. */ move: string | null; kind: 'resume' | 'new' | 'recall' | 'again' };
/** Looked for once, a few days ago. The next time that movement comes up, it starts with what someone remembers. */
const toRecall = (f: Facts, moves: readonly { id: string }[]) => { const { seen } = fitIn(f), kept = keptIn(f); return seen.find((x) => x.date < TODAY && !isHurt(kept, x.lesson) && daysBetween(x.date, TODAY) <= k.recall && seen.filter((y) => y.lesson === x.lesson).length === 1 && moves.some((m) => m.id === x.move) && may(f, x.move)); };
/** Noticed on this movement before today, and how it went. */
export const before = (f: Facts, lesson: LessonId, move: string): string | null => { const x = fitIn(f).seen.find((y) => y.lesson === lesson && y.move === move && y.date < TODAY && y.answer); return x ? lookOf(lessonOf(lesson)).answers.find((a) => a.id === x.answer)?.say ?? null : null; };
/** The lesson for today: one left part way, or the next one that goes with what you are about to do. Without a workout, the next one that needs none. */
export function offerFor(f: Facts): Offer | null {
  const kept = keptIn(f), next = nextLesson(kept); if (!next) return null;
  const w = todays(f), moves = f.live?.moves ?? (w && !w.done ? w.moves : []); if (next.kind === 'resume') return { ...next, move: moveFor(f, next.lesson, moves) };
  const again = toRecall(f, moves); if (again) return { lesson: lessonOf(again.lesson), move: again.move, kind: 'recall' };
  // One already looked for in a workout gives way to a new one.
  const rank = (l: Lesson) => (metOn(f, l.id) ? 50 : 0) + l.order, open = lessons.filter((l) => !isDone(kept, l.id) && !isHurt(kept, l.id)).sort((a, b) => rank(a) - rank(b)), old = lessons.filter((l) => isDone(kept, l.id) && !isHurt(kept, l.id) && daysBetween(lastDone(kept, l.id)!, TODAY) >= 28).sort((a, b) => (lastDone(kept, a.id)! < lastDone(kept, b.id)! ? -1 : 1));
  for (const [list, kind] of [[open, 'new'], [old, 'again']] as const) { const l = list.find((x) => moveFor(f, x, moves)); if (l) return { lesson: l, move: moveFor(f, l, moves), kind }; }
  const l = open[0] ?? old[0]; return l ? { lesson: l, move: null, kind: open[0] ? 'new' : 'again' } : null;
}
/** The one that shows up in the workout under way, and where. Nothing comes for someone who said "Not today" or turned lessons off. */
export function lookIn(f: Facts): Omit<Run, 'date'> | null {
  const { live } = f; if (!live || live.snack) return null; const { wait, run } = fitIn(f), kept = keptIn(f);
  if (run && run.date === TODAY && live.moves.some((m) => m.key === run.key)) return run;
  /* After pain, nothing about that lesson shows up again today. */ const at = (l: Lesson, id: string | null): Omit<Run, 'date'> | null => { if (isHurt(kept, l.id)) return null; const m = live.moves.find((x) => (id ? x.id === id : moveFor(f, l, [x]) !== null)); return m ? { lesson: l.id, move: m.id, key: m.key } : null; };
  if (wait?.date === TODAY) return at(lessonOf(wait.lesson), wait.move) ?? at(lessonOf(wait.lesson), null);
  const today = kept.done.find((d) => d.date === TODAY); if (today) return at(lessonOf(today.id), null);
  if (!kept.often || !isDue({ ...f, live: null })) return null; const offer = offerFor(f); return offer?.move ? at(offer.lesson, offer.move) : null;
}
/** It hurt in the set just done. The workout waits until someone chooses what to do. */
export function waitsAfterPain(f: Facts): boolean { const { live } = f, { run } = fitIn(f); return !!live && live.phase === 'rest' && !!run && run.date === TODAY && !run.over && isHurt(keptIn(f), run.lesson) && live.done[run.key]?.length === 1 && (live.set ? live.moves[live.at]?.key : live.moves[live.at - 1]?.key) === run.key; }
/** After pain: nothing more of the movement that hurt. With its last set done, the next one is already up. */
export const passHurt = (f: Facts): Facts => { const { live } = f, { run } = fitIn(f); if (!live || !run) return f; return putFit(live.moves[live.at]?.key === run.key ? skipMove(f) : endRest(f), { run: { ...run, over: true } }); };
/** When a movement of this lesson comes up next: today if it is still ahead, or a day to come. */
export function nextTime(f: Facts, l: Lesson): { move: string; day: string; name: string; today: boolean } | null {
  if (!l.cue) return null; const list = f.workouts.filter((w) => !w.done && w.date >= TODAY).sort((a, b) => (a.date < b.date ? -1 : 1));
  for (const w of list) { const left = w.date === TODAY && f.live ? f.live.moves.slice(f.live.at + (f.live.set ? 1 : 0)) : w.moves, move = moveFor(f, l, left); if (move) return { move, day: w.date === TODAY ? 'Today' : longDay(w.date), name: w.name.toLowerCase(), today: w.date === TODAY }; }
  return null;
}
/** Everything noticed about a lesson, newest first: in workouts and in its own try. */
export function noticedOf(f: Facts, id: LessonId, move?: string): { date: string; say: string; move?: string }[] {
  const look = lookOf(lessonOf(id)), here = fitIn(f).seen.filter((x) => x.lesson === id && x.answer && (!move || x.move === move)).map((x) => ({ date: x.date, move: x.move, say: look.answers.find((a) => a.id === x.answer)?.say ?? '' }));
  return [...here, ...notesOf(keptIn(f), id).filter((n) => n.answer !== 'skip').map((n) => ({ date: n.date, say: sayNote(n) }))].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
}
/** The movements someone does, this week's first, then the rest of the plan. */
export function movesOf(f: Facts): { id: string; day: string }[] { const out: { id: string; day: string }[] = []; for (const w of [...f.workouts].filter((x) => x.date >= TODAY).sort((a, b) => (a.date < b.date ? -1 : 1))) for (const m of w.moves) if (!out.some((x) => x.id === m.id)) out.push({ id: m.id, day: w.date === TODAY ? 'Today' : daysBetween(TODAY, w.date) < 7 ? longDay(w.date) : `Next ${longDay(w.date)}` }); return out; }
export { lessonsFor };

export function useFit() {
  const { s, set, change } = useForm(), fit = fitIn(s);
  return {
    fit, offer: offerFor(s),
    /** It waits at the movement. That is choosing it, so it isn't counted as put away. */
    waitAt: (lesson: LessonId, move: string) => change(`It waits at your ${many(move)}.`, (f) => putKept(putFit(f, { wait: { lesson, move, date: TODAY } }), { putOff: TODAY, passed: 0 })),
    /** Keeps the one lesson of this workout. */ run: (patch: Partial<Run>) => set((f) => { const now = lookIn(f); return now ? putFit(f, { run: { ...now, ...patch, date: TODAY } }) : f; }),
    answer: (answer: string) => set((f) => { const now = lookIn(f); if (!now) return f; const seen: Seen = { lesson: now.lesson, move: now.move, date: TODAY, answer }; return putFit(f, { run: { ...now, answer, date: TODAY }, seen: [seen, ...fitIn(f).seen.filter((x) => !(x.lesson === seen.lesson && x.date === TODAY))] }); }),
  };
}

/* ---------------- ready-made moments ---------------- */

const now = () => Date.now(), live = (f: Facts, make: (l: Live) => Live): Facts => (f.live ? { ...f, live: make(f.live) } : f), open = (f: Facts) => (f.live || !todays(f) ? f : warmOver(beginWorkout(f, todays(f)!, now() - 4 * 60_000)));
const did = (f: Facts, sets: number): Facts => { let x = f; for (let i = 0; i < sets && x.live && x.live.at < x.live.moves.length; i += 1) x = endRest(logSet(x, now())); return x; }, seenAll = (f: Facts) => live(f, (l) => ({ ...l, seen: [...l.seen, ...l.moves.map((m) => m.key)] }));
/** In today's workout, at the first set of one movement, with its lesson waiting there. */
const at = (kept: string, lesson: LessonId, move: string, sets: number) => (f: Facts): Facts => did(open(putFit(moments[kept](f), { wait: { lesson, move, date: TODAY } })), sets);
const looking = (f: Facts) => { const run = lookIn(f); return run ? putFit(f, { run: { ...run, looked: true, date: TODAY } }) : f; }, rest = (f: Facts) => logSet(looking(f), now());
const answered = (answer: string) => (f: Facts): Facts => { const x = rest(f), run = fitIn(x).run; return run ? putFit(x, { run: { ...run, answer }, seen: [{ lesson: run.lesson, move: run.move, date: TODAY, answer }, ...fitIn(x).seen] }) : x; };
const ended = (f: Facts) => finishWorkout(live(did(endRest(f), 40), (l) => ({ ...l, startedAt: now() - 34 * 60_000 })), now());
const squat = at('midway', 'squat', 'goblet-squat', 0), ankles = at('ankles', 'ankles', 'goblet-squat', 0), row = at('sides', 'sides', 'supported-row', 3), hinge = at('ankles', 'hips', 'dumbbell-hinge', 9);
const ago = (days: number) => addDays(TODAY, -days);
/** A few weeks of noticing things in workouts, for the lists. */
const past: Seen[] = [{ lesson: 'sides', move: 'supported-row', date: ago(11), answer: 'same' }, { lesson: 'ankles', move: 'goblet-squat', date: ago(14), answer: 'yes' }, { lesson: 'hips', move: 'dumbbell-hinge', date: ago(12), answer: 'most' }, { lesson: 'ankles', move: 'goblet-squat', date: ago(35), answer: 'little' }];
/** Looked for once, five days ago. */
const lately: Seen[] = [{ lesson: 'ankles', move: 'goblet-squat', date: ago(5), answer: 'little' }];
const withPast = (make: (f: Facts) => Facts, list = past) => (f: Facts): Facts => make(putFit(f, { seen: list }));
const noWorkout = (f: Facts): Facts => ({ ...f, workouts: f.workouts.filter((w) => w.date !== TODAY) });
export const kinds: Record<string, (f: Facts) => Facts> = { ...moments, all: withPast(moments.all), midway: withPast(moments.midway, past.slice(2, 3)), sides: withPast(moments.sides, past.slice(2, 3)), finished: withPast(moments.finished, past.slice(2, 3)), again: withPast(moments.midway, lately), 'rest-day': (f) => noWorkout(moments.ankles(f)), waiting: (f) => putKept(putFit(moments.midway(f), { wait: { lesson: 'squat', move: 'goblet-squat', date: TODAY } }), { putOff: TODAY, passed: 0 }) };
export const inWorkout: Record<string, (f: Facts) => Facts> = {
  look: ankles, recall: withPast(ankles, lately), 'look-squat': squat, 'look-sides': row, 'look-hips': hinge, during: (f) => seenAll(looking(ankles(f))), 'during-sides': (f) => seenAll(looking(row(f))), question: (f) => rest(ankles(f)), /** It hurt in the first set: the clock waits. */ hurt: (f) => { const x = pause(rest(ankles(f)), now()); return putKept(x, { hurt: [{ id: 'ankles', date: TODAY }], putOff: TODAY }); }, 'question-sides': (f) => rest(row(f)), reason: (f) => answered('little')(ankles(f)), 'reason-squat': (f) => answered('yes')(squat(f)), 'reason-sides': (f) => answered('left')(row(f)),
};
export const atFinish: Record<string, (f: Facts) => Facts> = { looked: (f) => ended(answered('little')(ankles(f))), 'looked-sides': (f) => ended(answered('same')(row(f))), 'looked-known': (f) => ended(answered('yes')(putKept(ankles(f), { done: [{ id: 'ankles', date: TODAY }, { id: 'effort-or-pain', date: ago(1) }] }))), unanswered: (f) => ended(rest(ankles(f))) };
export type { PlannedMove };
