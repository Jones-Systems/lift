// What Coach understands here. It reads the shared facts and changes only them, and it only offers what suits this person.
import { withHelp } from '../shared/care';
import { movements, searchMovements } from '../../movements/data/movements';
import { answerFor } from '../../whole/core/care';
import { addDays, longDay, TODAY } from '../../whole/core/dates';
import { addMove, fewerNow, lastTime, lighterNow, moveWorkout, nameOf, nextWorkout, shorten, skipMove, swapMove, swapNow, todays, workoutOn } from '../../whole/core/facts';
import type { Facts, SetGoal } from '../../whole/core/types';
import { soreLeg } from '../../whole/areas/body/heard';
import { answer, type Answer, type Where } from '../../whole/areas/people/coachTalk';
import { allLoads, moreNow, near } from './edits';

/** An answer of this Coach, or all of one from the shared Coach: nothing it says is left behind. */
export type Said = Answer & { /** A log to show under the words. */ log?: { id: string; date: string; sets: SetGoal[] }; go?: [name: string, p?: Record<string, string>]; options?: string[] };
export function openers(f: Facts): string[] {
  const w = todays(f); if (f.live) return ['Make it lighter', 'Swap this one', 'One set fewer', 'What did I do last time?'];
  return w && !w.done && !f.profile.onHold ? ['Make today shorter', 'Swap a movement', 'Lighter weights today', 'Move it to tomorrow', 'What did I do last time?'] : ['What is next?', 'Show my numbers'];
}
const low = (x: string) => x.toLowerCase(), named = (said: string) => [...movements].sort((a, b) => b.name.length - a.name.length).find((m) => low(said).includes(low(m.name)));
export function reply(f: Facts, said: string, at?: Where, notes?: readonly string[]): Said {
  const w = todays(f), ready = !!w && !w.done && !f.live && !f.profile.onHold, m = f.live?.moves[f.live.at], words = said.trim();
  const pair = /(?:swap|change|trade)?\s*(.+?)\s+(?:for|to|with)\s+(.+)/i.exec(words), from = pair && named(pair[1]), to = pair && named(pair[2]);
  // Warning signs come before anything else, in the shared Coach's own words and with every way to get help.
  const shared = withHelp(words, answer(f, words, at, notes)); if (shared.stop || soreLeg(words) || /\b(hurt|hurts|hurting|pain|sore|ache|aches)\b/i.test(words)) return shared;
  if (to && (from || /this/i.test(pair[1]))) {
    const no = answerFor(f, to.id); if (no.is === 'never') return { text: `${no.why}, so I left ${low(to.name)} out. These suit you:`, options: near(f, from?.id ?? m?.id ?? to.id).map((id) => `Swap ${from ? from.name : 'this'} for ${nameOf(id)}`) };
    if (m) return { text: `${to.name} is in. Sets you’ve done stay as they are.`, change: [`${to.name} instead of ${nameOf(m.id)}.`, (x) => swapNow(x, to.id)] };
    const old = ready ? w.moves.find((x) => x.id === from?.id) : undefined; if (old) return { text: `${to.name} is in for ${low(from!.name)}.`, change: [`${to.name} instead of ${from!.name}.`, (x) => swapMove(x, w!.id, old.key, to.id)] };
  }
  if (/swap|instead|something else/i.test(words)) {
    const one = m?.id ?? named(words)?.id, taken = (f.live?.moves ?? w?.moves ?? []).map((x) => x.id);
    if (one) { const list = near(f, one, taken); return list.length ? { text: `These work the same part as ${low(nameOf(one))}.`, options: list.map((id) => `Swap ${m ? 'this' : nameOf(one)} for ${nameOf(id)}`) } : { text: 'Nothing close suits you right now.' }; }
    return ready ? { text: 'Which one?', options: w!.moves.map((x) => `Swap ${nameOf(x.id)}`) } : { text: 'I can swap a movement in a workout that isn’t done.' };
  }
  if (/fewer|one less|too many|not up to/i.test(words) && m) return { text: `One set fewer of ${low(nameOf(m.id))}.`, change: ['One set fewer.', fewerNow], options: ['Make it lighter', 'Swap this one'] };
  if (/one more|another set|more sets/i.test(words) && m) return { text: 'Added one more set.', change: ['One more set.', moreNow] };
  if (/skip|leave it out/i.test(words) && m) return { text: `${nameOf(m.id)} is out for today.`, change: [`${nameOf(m.id)} is out for today.`, skipMove] };
  if (/light|too heavy|heavier|more weight/i.test(words)) {
    const up = /heavier|more weight/i.test(words); if (m) return f.live?.draft.load ? up ? { text: 'Press plus beside the weight when you’re ready for more. I won’t add it for you in the middle of a set.' } : { text: `${nameOf(m.id)} is 5 lb lighter for the sets you have left.`, change: ['5 lb lighter.', (x) => lighterNow(x)], options: ['Make it lighter', 'One set fewer'] } : { text: 'This one uses no weight. I can take a set off or swap it.', options: ['One set fewer', 'Swap this one'] };
    return ready ? { text: `Every weight today is 5 lb ${up ? 'heavier' : 'lighter'}.`, change: [`Today is 5 lb ${up ? 'heavier' : 'lighter'}.`, (x) => allLoads(x, w!.id, up ? 5 : -5)] } : { text: 'There is no workout waiting today.', options: openers(f) };
  }
  if (/short|20 min|less time|quick/i.test(words)) return ready ? { text: 'Today is 20 minutes now: three movements, two sets each.', change: ['Today is now 20 minutes.', (x) => shorten(x, w!.id)], options: ['Move it to tomorrow'] } : { text: 'I can shorten a workout that hasn’t started.', options: openers(f) };
  if (/tomorrow|another day|move (it|today)/i.test(words)) { const day = addDays(TODAY, 1), there = workoutOn(f, day); return ready ? { text: `${w!.name} is on ${longDay(day)} now.${there ? ` ${there.name} took its place.` : ''}`, change: [`${w!.name} is now on ${longDay(day)}.`, (x) => moveWorkout(x, w!.id, day)], go: ['plan'] } : { text: 'I can move a workout that hasn’t started.', options: openers(f) }; }
  if (/last time|last did/i.test(words)) { const id = named(words)?.id ?? m?.id, last = id ? lastTime(f, id) : null; if (id) return last ? { text: nameOf(id), log: { id, ...last } } : { text: `You haven’t logged ${low(nameOf(id))} yet.` }; return { text: 'Which one?', options: (w?.moves ?? []).map((x) => `Last time: ${nameOf(x.id)}`) }; }
  const extra = /^(?:add|put in|include)\s+(.+)/i.exec(words); if (extra && ready) { const id = named(extra[1])?.id ?? searchMovements(movements, { query: extra[1] })[0]?.id, a = id ? answerFor(f, id) : null; if (id && a) return a.is === 'never' ? { text: `${a.why}, so I left it out.` } : { text: `${nameOf(id)} is in today.${a.help ? ` ${a.help}` : ''}`, change: [`${nameOf(id)} is in ${w!.name}.`, (x) => addMove(x, w!.id, id)] }; }
  if (/number|progress|stronger/i.test(words)) return { text: 'Here are your numbers.', go: ['progress'] };
  if (/next|plan/i.test(words)) { const n = nextWorkout(f); return n ? { text: `${n.name} on ${longDay(n.date)}, ${n.minutes} minutes.`, go: ['day', { id: n.id }] } : { text: 'Nothing is planned after today.' }; }
  return shared.lost ? { text: 'I didn’t follow that. I can change today or your plan, or tell you what you did last time.', options: openers(f) } : shared;
}
