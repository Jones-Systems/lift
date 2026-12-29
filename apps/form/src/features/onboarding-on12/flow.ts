// The order of the screens, which ground each stands on, and what must be answered before moving on.
import { START, suggestsWeights, type Answers } from './model';
import type { GroundId } from './tokens';
import type { PathView } from './Path';

export const SCREENS = ['welcome', 'look', 'goal', 'experience', 'notice', 'week', 'missed', 'research', 'place', 'choices', 'care', 'session', 'weights', 'plan', 'save', 'ready', 'workout'] as const;
export type ScreenName = (typeof SCREENS)[number];
export const isScreen = (x: unknown): x is ScreenName => typeof x === 'string' && (SCREENS as readonly string[]).includes(x);

type Spec = { ground: GroundId; path: 'tall' | 'mid' | 'low' | 'slim' | 'none'; view: PathView; question?: true };
/** Questions are asked by day. Looking ahead, the lights go down and the path takes more of the screen. */
export const SPEC: Record<ScreenName, Spec> = {
  welcome: { ground: 'deep', path: 'tall', view: 'spread' },
  look: { ground: 'light', path: 'slim', view: 'plain', question: true },
  goal: { ground: 'light', path: 'low', view: 'plan', question: true },
  notice: { ground: 'deep', path: 'tall', view: 'spread' },
  experience: { ground: 'light', path: 'low', view: 'plan', question: true },
  week: { ground: 'light', path: 'low', view: 'plan', question: true },
  missed: { ground: 'deep', path: 'mid', view: 'plan' },
  place: { ground: 'light', path: 'low', view: 'plan', question: true },
  care: { ground: 'light', path: 'low', view: 'plan', question: true },
  session: { ground: 'deep', path: 'low', view: 'plan' },
  research: { ground: 'light', path: 'slim', view: 'plain', question: true },
  choices: { ground: 'deep', path: 'low', view: 'plan' },
  weights: { ground: 'light', path: 'slim', view: 'plain', question: true },
  plan: { ground: 'light', path: 'low', view: 'plan' },
  save: { ground: 'light', path: 'slim', view: 'plain' },
  ready: { ground: 'deep', path: 'mid', view: 'plan' },
  workout: { ground: 'light', path: 'none', view: 'plain' },
};

/** Body weight is only asked when there is a weight to suggest. */
export const routeFor = (a: Answers): ScreenName[] => SCREENS.filter((s) => s !== 'weights' || a.place === null || suggestsWeights(a));
export const questionsFor = (a: Answers): ScreenName[] => routeFor(a).filter((s) => SPEC[s].question);

export function readyFor(screen: ScreenName, a: Answers): boolean {
  switch (screen) {
    case 'goal': return a.goal !== null;
    case 'experience': return a.experience !== null;
    case 'week': return a.days.length > 0;
    case 'place': return a.place !== null;
    case 'care': return (a.areasDone !== null || (a.areas.length > 0 && (a.worse !== null || a.condition === 'skipped'))) && a.condition !== null;
    case 'research': return a.age !== null;
    default: return true;
  }
}

/** Example answers, so any screen can be opened on its own with everything before it already answered. */
const SAMPLE: readonly [ScreenName, Partial<Answers>][] = [
  ['goal', { goal: 'floor' }], ['experience', { experience: 'returning' }], ['week', { days: [0, 2, 4], minutes: 30 }], ['place', { place: 'home', kit: ['dumbbells'] }],
  ['care', { areas: ['knee'], worse: 'no', condition: 'no' }], ['research', { age: '50' }], ['weights', { bodyKg: 75 }],
];
export function sampleFor(screen: ScreenName): Answers {
  const upTo = SCREENS.indexOf(screen);
  return SAMPLE.reduce<Answers>((a, [s, patch]) => (SCREENS.indexOf(s) < upTo ? { ...a, ...patch } : a), START);
}
