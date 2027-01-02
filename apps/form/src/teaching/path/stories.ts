// The ready-made moments, with a month of looking again that these screens can show.
import { addDays, TODAY } from '../../whole/core/dates';
import type { Facts } from '../../whole/core/types';
import { keptIn, moments as shared, type NoteOf } from '../core/keep';
import { lessons } from '../core/lessons';

const ago = (days: number) => addDays(TODAY, -days), put = (f: Facts, patch: object): Facts => ({ ...f, areas: { ...f.areas, teaching: { ...keptIn(f), ...patch } } });
/** The shared moments keep an older answer about the hips. */
const hips = (id?: string) => (id && !['right', 'left', 'same', 'skip', 'hurt'].includes(id) ? 'left' : id), fits = (f: Facts): Facts => put(f, { notes: keptIn(f).notes.map((n) => (n.lesson === 'hips' ? { ...n, answer: hips(n.answer) } : n)) });
const month: NoteOf[] = [{ lesson: 'sides', date: ago(29), answer: 'right' }, { lesson: 'ankles', date: ago(12), onRight: 'touch', onLeft: 'touch' }, { lesson: 'squat', date: ago(32), answer: 'yes' }, { lesson: 'hips', date: ago(38), answer: 'left' }, { lesson: 'ankles', date: ago(41), onRight: 'touch', onLeft: 'far' }, { lesson: 'effort-or-pain', date: ago(44), answer: 'work' }];
export const moments: typeof shared = { ...Object.fromEntries(Object.entries(shared).map(([id, make]) => [id, (f: Facts) => fits(make(f))])), /** Ankles are known, hips are next. */ hips: (f) => put(shared.ankles(f), { done: [{ id: 'ankles', date: ago(1) }, { id: 'effort-or-pain', date: ago(2) }], notes: [{ lesson: 'ankles', date: ago(1), onRight: 'touch', onLeft: 'close' }] }), /** Left and right are known, and what a gap means over time is next. */ time: (f) => { const g = fits(shared.sides(f)), was = keptIn(g); return put(g, { done: [{ id: 'sides', date: ago(1) }, ...was.done.map((d) => (d.id === 'squat' ? { ...d, date: ago(2) } : d))], notes: [{ lesson: 'sides', date: ago(1), answer: 'right' }, ...was.notes] }); }, all: (f) => { const g = shared.all(f); return put(g, { done: lessons.map((l, i) => ({ id: l.id, date: ago(44 - i * 3) })).concat([{ id: 'ankles', date: ago(12) }]), notes: month }); } };
