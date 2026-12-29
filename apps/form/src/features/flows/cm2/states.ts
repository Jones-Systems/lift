// Where `&state=` opens the flow. Each one is reached with the same actions a tap sends, so none is a mock-up.
import { initialFlow, reduce, type Action, type Flow } from './model';
import type { Route, Sheet } from './nav';

export type Opening = { flow: Flow; route: Route; sheet?: Sheet; bell?: boolean; openAt?: string };
const after = (...actions: Action[]): Flow => actions.reduce(reduce, initialFlow);
const chat: Route = { at: 'chat' };
const set = (reps: number, weight: number): Action => ({ do: 'log', id: 'm3', set: { reps, weight } });
const OPENINGS: Record<string, () => Opening> = {
  chat: () => ({ flow: initialFlow, route: chat }),
  groups: () => ({ flow: initialFlow, route: { at: 'groups' } }),
  replies: () => ({ flow: after({ do: 'replies', id: 'm3' }, { do: 'draft', patch: { replyTo: 'm3' } }), route: chat }),
  added: () => ({ flow: after({ do: 'add', id: 'm3' }), route: chat }),
  answered: () => ({ flow: after({ do: 'answer', id: 'm4', option: 1 }), route: chat }),
  'workout-message': () => ({ flow: initialFlow, route: chat, openAt: 'm1' }),
  exercise: () => ({ flow: initialFlow, route: { at: 'exercise', id: 'm3' } }),
  trying: () => ({ flow: after({ do: 'start', id: 'm3' }, set(8, 65)), route: { at: 'train', id: 'm3' } }),
  paused: () => ({ flow: after({ do: 'start', id: 'm3' }, set(8, 65)), route: chat }),
  tried: () => ({ flow: after({ do: 'start', id: 'm3' }, set(8, 65), set(8, 65), set(7, 65), { do: 'finish', id: 'm3' }), route: chat }),
  workout: () => ({ flow: initialFlow, route: { at: 'workout', id: 'm1' } }),
  day: () => ({ flow: after({ do: 'add', id: 'm3' }), route: { at: 'day', day: 'thu', from: chat } }),
  'share-exercise': () => ({ flow: initialFlow, route: chat, sheet: { at: 'exercise' } }),
  'share-workout': () => ({ flow: initialFlow, route: chat, sheet: { at: 'workout' } }),
  attached: () => ({ flow: after({ do: 'draft', patch: { text: 'I keep the bar close to my legs on these.', attach: { kind: 'exercise', move: 'romanian-deadlift', sets: 3, reps: 8 } } }), route: chat }),
  ask: () => ({ flow: initialFlow, route: chat, sheet: { at: 'question' } }),
  mute: () => ({ flow: initialFlow, route: chat, bell: true }),
  muted: () => ({ flow: after({ do: 'mute', length: 'morning' }), route: chat }),
  group: () => ({ flow: initialFlow, route: { at: 'group' } }),
  report: () => ({ flow: initialFlow, route: chat, sheet: { at: 'report', id: 'm2' } }),
  reported: () => ({ flow: after({ do: 'report', id: 'm2', reason: 'Unsafe training advice' }), route: chat, openAt: 'm2' }),
  quiet: () => ({ flow: after({ do: 'open', group: 'home' }), route: chat }),
  new: () => ({ flow: after({ do: 'open', group: 'back' }), route: chat }),
};
export const STATES = Object.keys(OPENINGS);
export const opening = (state: string): Opening => (OPENINGS[state] ?? OPENINGS.chat)();
