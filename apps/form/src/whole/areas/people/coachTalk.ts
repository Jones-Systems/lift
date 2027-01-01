// What Coach understands in this prototype. It answers from the shared facts and changes only them.
import { movements } from '../../../movements/data/movements';
import { addDays, longDay, TODAY } from '../../core/dates';
import { lighterNow, moveWorkout, nameOf, nextWorkout, sayLast, shorten, skipMove, todays, workoutOn } from '../../core/facts';
import type { Facts } from '../../core/types';
import { keep, tell } from '../../first/on20/keep';

export type Answer = { text: string; /** Changes the app, with these words in the notice. */ change?: [words: string, update: (f: Facts) => Facts]; go?: [name: string, p?: Record<string, string>]; options?: string[] };
export const openers = (f: Facts): string[] => (f.live ? ['Make this lighter', 'Skip this one', 'What did I do last time?'] : todays(f) && !todays(f)!.done ? ['Make today shorter', 'Move today to tomorrow', 'What did I do last time?'] : ['What is next?', 'Show my progress']);
const WORDS: [RegExp, (f: Facts, said: string) => Answer][] = [
  [/chest pain|faint|dizzy|can.?t breathe/i, () => ({ text: 'Stop now and get help. In the US, call 911.', go: ['get-help'] })],
  [/hurt|pain|sore/i, () => ({ text: 'Stop that movement for now. Tell me where, and we’ll work around it.', go: ['sore'] })],
  [/light(er)?|too heavy/i, (f) => (f.live?.draft.load ? { text: `Done. ${nameOf(f.live.moves[f.live.at].id)} is 5 lb lighter for the sets you have left.`, change: ['5 lb lighter.', (x) => lighterNow(x)] } : { text: 'Start your workout and I can change the weight set by set.', options: openers(f) })],
  [/skip/i, (f) => (f.live?.moves[f.live.at] ? { text: `Skipped ${nameOf(f.live.moves[f.live.at].id)}.`, change: ['Skipped.', skipMove] } : { text: 'There’s nothing to skip right now.', options: openers(f) })],
  [/short|20 min|less time/i, (f) => { const w = todays(f); return w && !w.done && !f.live ? { text: 'Today is now 20 minutes: three movements, two sets each. Look behind me to see it.', change: ['Today is now 20 minutes.', (x) => shorten(x, w.id)], options: ['Move today to tomorrow'] } : { text: 'There’s no workout waiting today.', options: openers(f) }; }],
  [/move|tomorrow|another day/i, (f) => { const w = todays(f), to = addDays(TODAY, 1); return w && !w.done && !f.live ? { text: `${w.name} is now on ${longDay(to)}.${workoutOn(f, to) ? ' The two changed places.' : ''}`, change: [`${w.name} is now on ${longDay(to)}.`, (x) => moveWorkout(x, w.id, to)] } : { text: 'I can move a workout that hasn’t started yet.', options: openers(f) }; }],
  [/last time|last did/i, (f, said) => { const named = movements.find((m) => said.toLowerCase().includes(m.name.toLowerCase())), id = named?.id ?? f.live?.moves[f.live.at]?.id ?? todays(f)?.moves[0]?.id; return id ? { text: sayLast(f, id) } : { text: 'Which movement?' }; }],
  [/progress|stronger/i, () => ({ text: 'Here are your numbers.', go: ['progress'] })],
  [/next|plan/i, (f) => { const n = nextWorkout(f); return n ? { text: `${n.name} on ${longDay(n.date)}, ${n.minutes} minutes.`, go: ['day', { id: n.id }] } : { text: 'Nothing is planned after today.' }; }],
];
/** Something about themselves: kept with everything else Coach knows, and the plan follows. */
const heard = (f: Facts, said: string): Answer | null => { const told = tell(f, said), known = told.known; return known ? { text: told.reply, change: [told.reply, (x) => keep(x, known)], options: openers(f) } : null; };
export function answer(f: Facts, said: string): Answer { const hit = WORDS.find(([words]) => words.test(said)); return hit ? hit[1](f, said) : heard(f, said) ?? { text: 'I can change your plan, answer what you did last time, or show you around. Try one of these.', options: openers(f) }; }
