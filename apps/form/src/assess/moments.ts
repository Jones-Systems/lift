// One made-up person at each point of their first check, so any screen can be opened by its address. Every result here is a sample.
import { noOneYet } from '../whole/areas/people/groups';
import { fromFirst } from '../whole/core/facts';
import type { Facts, FirstResult } from '../whole/core/types';
import type { CheckId } from './checks';
import type { Answer, SaidAll } from './results';
import { applied, START, warned, type Kept } from './useCheck';

/** What first launch hands over: a first plan that has not seen them move yet. */
export const firstPlan: FirstResult = {
  name: 'Alex', planName: 'Full body', minutes: 30, days: ['wed', 'fri', 'mon'], units: 'lb', onHold: false, place: 'At home',
  moves: [
    { id: 'bodyweight-squat', sets: 2, amount: 8, unit: 'reps' }, { id: 'wall-push-up', sets: 2, amount: 8, unit: 'reps' }, { id: 'supported-row', sets: 2, amount: 8, unit: 'reps' },
    { id: 'step-up', sets: 2, amount: 6, unit: 'reps' }, { id: 'overhead-press', sets: 2, amount: 8, unit: 'reps' }, { id: 'knee-plank', sets: 2, amount: 15, unit: 'seconds' },
  ],
};
const sides = (left: Answer, right: Answer) => ({ left, right });
/** The sample results every version shows. */
export const sampleSaid: SaidAll = {
  shoulders: { state: 'done', ...sides('touch', 'near') }, hips: { state: 'done', ...sides('level', 'level') }, ankles: { state: 'done', ...sides('fist', 'fingers') }, balance: { state: 'done', ...sides(10, 6) },
  chair: { state: 'done', count: 11, hands: false, effort: 'okay' }, pushup: { state: 'done', count: 8, effort: 'okay' }, side: { state: 'done', ...sides(20, 16) },
};
const some = (ids: readonly CheckId[]): SaidAll => Object.fromEntries(ids.map((id) => [id, sampleSaid[id]]));
const fresh = (f: Facts, kept: Partial<Kept> = {}, more: Partial<FirstResult> = {}): Facts => { const x = fromFirst(f, { ...firstPlan, ...more }); return { ...x, areas: { ...x.areas, people: { ...f.areas.people, ...noOneYet }, coach: { notes: [] }, check: { ...START, ...(kept.ready ? { fell: 'no' as const } : null), ...kept } } }; };
const all: Partial<Kept> = { ready: true, said: sampleSaid, finished: '2027-01-06' };
type Moment = (f: Facts) => Facts;
/** `&state=` names. `start` is someone who has just finished first launch. A version may add its own. */
export const moments = {
  start: (f) => fresh(f),
  /** Said not now. */ later: (f) => fresh(f, { later: true }),
  /** Answered the questions before starting. */ ready: (f) => fresh(f, { ready: true }),
  /** Stopped after three, back another time. */ part: (f) => fresh(f, { ready: true, said: some(['shoulders', 'hips', 'ankles']) }),
  /** One left to do. */ almost: (f) => fresh(f, { ready: true, said: some(['shoulders', 'hips', 'ankles', 'balance', 'chair', 'pushup']) }),
  /** Every check answered, plan not changed yet. */ done: (f) => fresh(f, all),
  /** The plan follows the results. */ applied: (f) => applied(fresh(f, all)),
  /** Not sure about two, skipped one. */ unsure: (f) => fresh(f, { ...all, said: { ...sampleSaid, hips: { state: 'done', ...sides('level', 'unsure') }, balance: { state: 'skipped' }, chair: { state: 'done', count: 'unsure' } } }),
  /** One the camera couldn't see, and one they couldn't do. */ unseen: (f) => fresh(f, { ...all, camera: true, said: { ...sampleSaid, balance: { state: 'unseen' }, side: { state: 'cant' } } }),
  /** One side hurt, so it stopped there. */ hurt: (f) => fresh(f, { ready: true, hurts: ['knee'], said: { ...some(['shoulders', 'hips']), ankles: { state: 'hurt', where: 'right knee' } } }),
  /** Felt unwell, so everything ended for today. */ unwell: (f) => fresh(f, { ready: true, unwell: true, said: some(['shoulders', 'hips']) }),
  /** Picked a warning sign, so workouts wait. */ warned: (f) => warned(fresh(f)),
  /** Used a tape measure for the knee to the wall. */ measured: (f) => fresh(f, { ...all, said: { ...sampleSaid, ankles: { state: 'done', ...sides(5, 3) } } }),
  /** Left out everything. */ none: (f) => fresh(f, { ready: true, finished: '2027-01-06', said: Object.fromEntries((['shoulders', 'hips', 'ankles', 'balance', 'chair', 'pushup', 'side'] as const).map((id) => [id, { state: 'skipped' as const }])) }),
  /** With the camera on. */ camera: (f) => fresh(f, { ready: true, camera: true }),
  /** Fell in the past year, so nobody asks them to stand on one leg. */ unsteady: (f) => fresh(f, { ready: true, fell: 'yes' }),
  /** The same person afterwards: everything else is known, and that one was never asked. */ leftout: (f) => fresh(f, { ...all, fell: 'yes', said: Object.fromEntries(Object.entries(sampleSaid).filter(([id]) => id !== 'balance')) }),
  /** Can't get down to the floor or stand on one leg. */ limits: (f) => fresh(f, { ready: true }, { limits: ['floor', 'balance'] }),
  /** Needed hands on the chair, and both sides about the same. */ gentle: (f) => fresh(f, { ...all, said: { shoulders: { state: 'done', ...sides('near', 'near') }, hips: { state: 'done', ...sides('below', 'below') }, ankles: { state: 'done', ...sides('close', 'close') }, balance: { state: 'done', ...sides(3, 4) }, chair: { state: 'done', count: 5, hands: true, effort: 'hard' }, pushup: { state: 'done', count: 4, effort: 'hard' }, side: { state: 'done', ...sides(9, 8) } } }),
} satisfies Record<string, Moment>;
