// What the app remembers about lessons: how often to offer one, what is done, and what someone noticed on their own body.
// Nothing piles up. A lesson that was put off simply comes back another day.
import { addDays, daysBetween, longDay, TODAY, weekday } from '../../whole/core/dates';
import { nameOf, todays } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import type { Facts, Params } from '../../whole/core/types';
import { lessonOf, lessons, type Lesson, type LessonId } from './lessons';

export type Often = 'daily' | 'weekly' | 'off';
export type NoteOf = { lesson: LessonId; date: string; /** The answer's id. With two sides, `onRight` and `onLeft` hold one each. */ answer?: string; onRight?: string; onLeft?: string; guess?: string };
export type Kept = {
  /** Null until someone chooses. Nothing is chosen for them. */ often: Often | null; /** The day of a weekly lesson. Monday is 0. */ on: number;
  done: { id: LessonId; date: string }[]; notes: NoteOf[]; saved: LessonId[];
  /** A lesson left part way, and where. */ at: { id: LessonId; step: number } | null; /** The day it was last put away. */ putOff: string | null; /** Times in a row it was put away. After three it comes once a week. */ passed: number;
  /** Where something hurt, and the day. That lesson stays shut until another day. */ hurt: { id: LessonId; date: string }[];
};
const fresh: Kept = { often: null, on: 0, done: [], notes: [], saved: [], at: null, putOff: null, passed: 0, hurt: [] };
export const keptIn = (f: Pick<Facts, 'areas'>): Kept => ({ ...fresh, ...(f.areas.teaching as Partial<Kept> | undefined) });

const AGAIN = 28, AWAY = 14;
export const isDone = (k: Kept, id: LessonId) => k.done.some((d) => d.id === id);
/** It hurt today, so today it offers nothing to try, no cue and no easier way. */
export const isHurt = (k: Kept, id: LessonId) => k.hurt.some((x) => x.id === id && x.date === TODAY);
export const lastDone = (k: Kept, id: LessonId) => k.done.filter((d) => d.id === id).map((d) => d.date).sort().at(-1) ?? null;
export const notesOf = (k: Kept, id: LessonId) => k.notes.filter((n) => n.lesson === id).sort((a, b) => (a.date < b.date ? 1 : -1));
/** Left part way first, then the next new one, then one worth another look after four weeks. */
export function nextLesson(k: Kept): { lesson: Lesson; kind: 'resume' | 'new' | 'again' } | null {
  if (k.at && !isHurt(k, k.at.id)) return { lesson: lessonOf(k.at.id), kind: 'resume' };
  const next = lessons.find((l) => !isDone(k, l.id) && !isHurt(k, l.id)); if (next) return { lesson: next, kind: 'new' };
  const old = lessons.filter((l) => isDone(k, l.id) && !isHurt(k, l.id)).map((l) => ({ l, on: lastDone(k, l.id)! })).filter((x) => daysBetween(x.on, TODAY) >= AGAIN).sort((a, b) => (a.on < b.on ? -1 : 1))[0]; return old ? { lesson: old.l, kind: 'again' } : null;
}
/** Back after two weeks or more. That day starts with an easy workout, and no lesson gets in front of it. */
export const isBack = (f: Facts) => { const last = f.sessions[0]?.date; return !!last && daysBetween(last, TODAY) >= AWAY; };
export function isDue(f: Facts): boolean {
  const k = keptIn(f), last = k.done.map((d) => d.date).sort().at(-1), pace = k.often === 'daily' && k.passed >= 3 ? 'weekly' : k.often;
  if (pace === 'off' || k.putOff === TODAY || last === TODAY || f.live || f.profile.onHold || isBack(f) || !nextLesson(k)) return false;
  return pace !== 'weekly' || weekday(TODAY) === k.on || !last || daysBetween(last, TODAY) >= 7;
}
/** Why this one today, in a few words, or nothing. */
export function whyNow(f: Facts, l: Lesson): string | null { const m = todays(f)?.moves.find((x) => l.moves.includes(x.id)); return m ? `Goes with today’s ${nameOf(m.id).toLowerCase()}` : null; }
export const sayOften = (k: Kept) => (k.often === 'daily' ? 'Once a day' : k.often === 'weekly' ? `Once a week, on ${longDay(addDays('2027-01-04', k.on))}` : k.often === 'off' ? 'Off' : 'Not chosen yet');

export function useLessons() {
  const { s, go, back, mine } = useForm(), [kept, keep] = mine<Kept>('teaching', fresh), next = nextLesson(kept);
  return {
    kept, keep, lessons, /** What the panel offers today, or nothing. */ due: isDue(s) ? next : null, next, done: lessons.filter((l) => isDone(kept, l.id)),
    /** Opens a lesson over anything. Closing it goes back to where it came from. */ open: (id: LessonId, p: Params = {}) => go('lesson', { lesson: id, ...p }),
    /** Changing to once a week starts from today, so a lesson on screen doesn't vanish. */ setOften: (often: Often, on = kept.often === 'weekly' ? kept.on : weekday(TODAY)) => keep({ often, on, passed: 0 }), /** Puts today's panel away. Nothing is lost and nothing adds up. */ notNow: () => keep({ putOff: TODAY, passed: kept.passed + 1 }),
    /** Remembers the place, for closing part way. */ leaveAt: (id: LessonId, step: number) => keep({ at: step > 0 ? { id, step } : null, putOff: TODAY }),
    /** Pain, unwell or unsteady. Kept at once, so closing, going back or opening it again can't lead to another try. */ hurts: (id: LessonId) => keep({ hurt: [{ id, date: TODAY }, ...kept.hurt.filter((x) => x.id !== id)], at: kept.at?.id === id ? null : kept.at, putOff: TODAY }),
    note: (n: Omit<NoteOf, 'date'>) => keep({ notes: [{ ...n, date: TODAY }, ...kept.notes.filter((x) => !(x.lesson === n.lesson && x.date === TODAY))] }),
    /** Done, with what was noticed. It doesn't close the lesson. */ finish: (id: LessonId, n?: Omit<NoteOf, 'date' | 'lesson'>) => keep({ at: null, passed: 0, done: [{ id, date: TODAY }, ...kept.done.filter((d) => !(d.id === id && d.date === TODAY))], ...(n ? { notes: [{ lesson: id, date: TODAY, ...n }, ...kept.notes.filter((x) => !(x.lesson === id && x.date === TODAY))] } : null) }),
    save: (id: LessonId) => keep({ saved: kept.saved.includes(id) ? kept.saved.filter((x) => x !== id) : [id, ...kept.saved] }), close: back,
  };
}

/* ---------------- ready-made moments, for `&state=` ---------------- */

const has = (patch: Partial<Kept>) => (f: Facts): Facts => ({ ...f, areas: { ...f.areas, teaching: { ...fresh, ...patch } } }), ago = (days: number) => addDays(TODAY, -days);
const first4: Partial<Kept> = { often: 'daily', done: [{ id: 'good-form', date: ago(1) }, { id: 'hips', date: ago(2) }, { id: 'ankles', date: ago(5) }, { id: 'effort-or-pain', date: ago(6) }], notes: [{ lesson: 'hips', date: ago(2), answer: 'right', guess: 'Knee' }, { lesson: 'ankles', date: ago(5), onRight: 'touch', onLeft: 'close', guess: 'Yes' }, { lesson: 'effort-or-pain', date: ago(6), answer: 'work' }], saved: ['ankles'] };
const twice: NoteOf[] = [{ lesson: 'sides', date: ago(9), answer: 'right' }, { lesson: 'ankles', date: ago(12), onRight: 'touch', onLeft: 'touch' }, { lesson: 'squat', date: ago(16), answer: 'yes' }, { lesson: 'hips', date: ago(38), answer: 'same' }, { lesson: 'ankles', date: ago(41), onRight: 'touch', onLeft: 'far' }, { lesson: 'effort-or-pain', date: ago(43), answer: 'work' }];
export const moments: Record<string, (f: Facts) => Facts> = {
  /** The very first offer: no pace chosen. */ start: has({}), ankles: has({ often: 'daily', done: [{ id: 'effort-or-pain', date: ago(1) }] }),
  /** Four done, the squat is next. */ midway: has(first4), /** Left part way yesterday. */ partway: has({ ...first4, at: { id: 'squat', step: 2 } }), /** The two-sides lesson is next. */ sides: has({ ...first4, done: [{ id: 'squat', date: ago(1) }, ...first4.done!] }),
  /** A month and more in: every lesson done, one worth another look. */ all: has({ often: 'weekly', on: 2, done: lessons.map((l, i) => ({ id: l.id, date: ago(44 - i * 3) })).concat([{ id: 'ankles', date: ago(12) }]), notes: twice, saved: ['ankles', 'squat'] }),
  /** Today's is done. */ finished: has({ ...first4, done: [{ id: 'squat', date: TODAY }, ...first4.done!], notes: [{ lesson: 'squat', date: TODAY, answer: 'little' }, ...first4.notes!] }),
  /** The squat hurt earlier today. */ hurt: has({ ...first4, hurt: [{ id: 'squat', date: TODAY }], putOff: TODAY }),
  /** Put away for today. */ away: has({ ...first4, putOff: TODAY, passed: 1 }), /** Turned off. */ off: has({ ...first4, often: 'off' }),
  /** Back after three weeks: the easy workout leads, not a lesson. */ break: (f) => has({ ...first4, done: first4.done!.map((d) => ({ ...d, date: addDays(d.date, -21) })) })({ ...f, sessions: f.sessions.filter((x) => daysBetween(x.date, TODAY) > 20), workouts: f.workouts.map((w) => (daysBetween(w.date, TODAY) > 0 && daysBetween(w.date, TODAY) <= 20 ? { ...w, done: undefined } : w)) }),
};
