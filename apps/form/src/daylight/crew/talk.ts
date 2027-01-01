// What Coach understands here. It answers from the shared facts, changes only them, and says plainly what it changed.
import { movements } from '../../movements/data/movements';
import { insteadOf } from '../../whole/core/care';
import { addDays, longDay, TODAY } from '../../whole/core/dates';
import { fewerNow, lastTime, lighterNow, moveWorkout, nameOf, nextWorkout, shorten, skipMove, swapMove, swapNow, todays, workoutOn } from '../../whole/core/facts';
import type { Facts, Params } from '../../whole/core/types';
import { together, type Pal } from './people';

export type Said = { text: string; change?: [words: string, update: (f: Facts) => Facts]; go?: [name: string, p?: Params]; /** Shows the sets from the last time. */ log?: string; more?: string[]; stop?: boolean };
export const openers = (f: Facts): string[] => {
  const w = todays(f);
  return f.live?.moves[f.live.at] ? ['Skip my last sets of this', 'Make this lighter', 'Swap this one', 'What did I do last time?'] : w && !w.done ? ['Make today shorter', 'Move today to tomorrow', `Swap the ${nameOf(w.moves[0].id).toLowerCase()}`, 'What did I do last time?'] : ['What is next?', 'Show my progress'];
};
const named = (said: string) => movements.filter((m) => said.toLowerCase().includes(m.name.toLowerCase())).sort((a, b) => b.name.length - a.name.length)[0]?.id;
export function answer(f: Facts, said: string, pals: readonly Pal[]): Said {
  const has = (words: RegExp) => words.test(said), live = f.live, now = live?.moves[live.at], w = todays(f), ready = !!w && !w.done && !live, pick = named(said);
  if (has(/chest pain|faint|dizzy|can.?t breathe/i)) return { stop: true, text: 'Stop now and get help. In the US, call 911.', go: ['get-help'] };
  if (has(/hurt|pain|sore/i)) return { text: 'Stop that movement for now. Show me where it is, and we will work around it.', go: ['sore', now ? { from: 'workout', id: now.id } : {}] };
  if (now && has(/last (two |few |)sets|fewer|one less|not up to/i)) return { text: `Done. ${nameOf(now.id)} has one set fewer now.`, change: ['One set fewer.', fewerNow], more: ['Skip this one', 'Swap this one'] };
  if (has(/light(er)?|too heavy/i)) return now && live!.draft.load ? { text: `${nameOf(now.id)} is 5 lb lighter for the sets you have left.`, change: ['5 lb lighter.', (x) => lighterNow(x)], more: ['Lighter again'] } : { text: now ? 'This one uses only your body weight. I can swap it for an easier one.' : 'Start your workout, and I can change the weight set by set.', more: now ? ['Swap this one'] : undefined };
  if (has(/swap|instead|something else|different|change the/i)) {
    if (now) { const to = insteadOf(f, now.id, live!.moves.map((m) => m.id)); return to ? { text: `${nameOf(to)} instead. It works the same part and suits you.`, change: [`${nameOf(to)} instead of ${nameOf(now.id)}.`, (x) => swapNow(x, to)] } : { text: 'I have nothing close enough that suits you. You could skip it.', more: ['Skip this one'] }; }
    const from = ready ? w.moves.find((m) => m.id === pick) ?? w.moves[0] : undefined, to = from && insteadOf(f, from.id, w!.moves.map((m) => m.id));
    return from && to ? { text: `${nameOf(to)} is in for ${nameOf(from.id)}. It works the same part.`, change: [`${nameOf(to)} instead of ${nameOf(from.id)}.`, (x) => swapMove(x, w!.id, from.key, to)] } : { text: 'Tell me which movement to swap, by its name.' };
  }
  if (has(/skip/i)) return now ? { text: `Skipped ${nameOf(now.id)}.`, change: [`Skipped ${nameOf(now.id)}.`, skipMove] } : { text: 'There is nothing to skip right now.' };
  if (has(/short|20 min|less time/i)) return ready ? { text: 'Today is 20 minutes now: three movements, two sets of each.', change: ['Today is now 20 minutes.', (x) => shorten(x, w.id)] } : { text: 'No workout is waiting today.' };
  if (has(/move|tomorrow|another day/i)) { const to = addDays(TODAY, 1); return ready ? { text: `${w.name} is on ${longDay(to)} now.${workoutOn(f, to) ? ' The two changed places.' : ''}`, change: [`${w.name} is now on ${longDay(to)}.`, (x) => moveWorkout(x, w.id, to)] } : { text: 'I can move a workout that has not started yet.' }; }
  if (has(/last time|last did/i)) { const id = pick ?? now?.id ?? w?.moves[0]?.id; return id && lastTime(f, id) ? { text: nameOf(id), log: id } : { text: id ? `You have not logged ${nameOf(id)} yet.` : 'Which movement?' }; }
  if (has(/who|training|group/i)) { const on = pals.filter((p) => p.today === 'doing').map((p) => p.name); return { text: on.length ? `${together(on)} ${on.length > 1 ? 'are' : 'is'} training now.` : 'Nobody is training right now, as far as they let you see.' }; }
  if (has(/progress|stronger/i)) return { text: 'Here is your record. Tap a bar to read it.', go: ['progress'] };
  if (has(/next|plan/i)) { const n = nextWorkout(f); return n ? { text: `${n.name} on ${longDay(n.date)}, ${n.minutes} minutes.`, go: ['day', { id: n.id }] } : { text: 'Nothing is planned after today.' }; }
  return { text: 'I can change your plan or your workout, and look up what you did. Here are some things to try.' };
}
