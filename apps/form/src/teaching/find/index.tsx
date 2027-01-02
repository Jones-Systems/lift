// A guess and a short try on yourself first. Then why it happened.
//   Panel    one question over Today          Lesson   guess, try, what you noticed, why        Past   what you have noticed, by part of the body
//   tries    how each try goes, and how an answer is said back      moves   the other side and the easier ways      parts   the stage, answers and page
import { open } from '../../daylight/open';
import type { Version } from '../../daylight/shared/version';
import type { Facts } from '../../whole/core/types';
import { teach } from '../base';
import { keptIn, moments } from '../core/keep';
import { lessonOf } from '../core/lessons';
import { Lesson } from './Lesson';
import { Movement } from './Movement';
import { keepOwnMoves } from './moves';
import { Panel } from './Panel';
import { Past } from './Past';
import type { Draft } from './tries';

/** Left part way yesterday, after trying it: the explanation is still to come. */
const partway = (f: Facts): Facts => { const s = moments.partway(f), draft: Draft = { id: 'squat', guess: 'As low as you can control', answer: 'little' }; return { ...s, areas: { ...s.areas, find: { draft } } }; };
/** A note that isn't one of its lesson's own answers can't be said back, so these moments use one that can. */
const clean = (make: (f: Facts) => Facts) => (f: Facts): Facts => { const s = make(f), kept = keptIn(s); return { ...s, areas: { ...s.areas, teaching: { ...kept, notes: kept.notes.map((n) => (n.answer && !lessonOf(n.lesson).noticed.answers.some((a) => a.id === n.answer) ? { ...n, answer: lessonOf(n.lesson).noticed.answers.at(-1)!.id } : n)) } } }; };
const ours = Object.fromEntries(Object.entries({ ...moments, partway }).map(([name, make]) => [name, clean(make)])), made = teach({
  name: 'Start with your own body', line: 'A guess and a short try on yourself first. Then why it happened.', Panel,
  screens: { lesson: { title: 'Lesson', place: 'cover', Component: Lesson, sample: { lesson: 'ankles' }, states: { ...ours, start: ours.ankles } }, lessons: { title: 'What you’ve noticed', place: 'page', Component: Past, tab: 'more', states: ours }, movement: { ...open.screens.movement, Component: Movement, states: { ...open.screens.movement.states, ...ours, start: ours.ankles } } },
});
export const find: Version = { ...made, before: () => { made.before?.(); keepOwnMoves(); }, screens: { ...made.screens, today: { ...made.screens.today, states: { ...made.screens.today.states, ...ours } } } };
