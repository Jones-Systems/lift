// What Coach understands here, on top of what it understands everywhere: anything about a reason. It changes only the shared facts.
import { movements } from '../../movements/data/movements';
import { soreLeg } from '../../whole/areas/body/heard';
import { answer as everywhere, opening, type Answer as Everywhere, type Where } from '../../whole/areas/people/coachTalk';
import { longDay, TODAY } from '../../whole/core/dates';
import { addMove, nameOf, saySet, swapMove, swapNow, todays } from '../../whole/core/facts';
import type { Facts } from '../../whole/core/types';
import { adds, chapterAt, checkFor, fix, fixFor, mainFor, nextFor, options, reasonsOf, sayLine, served, weekShare, weekStart, type Reason } from './why';

/** What Coach says back. Everything shared Coach knows comes through as it is; what someone can say next is always plain words to tap. */
export type Answer = Omit<Everywhere, 'picks'> & { options?: string[]; go?: [name: string, p?: Record<string, string>] };
const HERE: Where = { name: 'today', p: {} }, plain = ({ picks, ...a }: Everywhere): Answer => ({ ...a, options: picks?.map((x) => x.say) });
const wordsFor: Record<string, RegExp> = { stairs: /stair|climb|step/i, carry: /carry|bags?|grocer/i, floor: /floor|get(ting)? (down|up)/i, pushup: /push.?up/i, tennis: /tennis/i, hike: /hik/i, kids: /kid|child/i, reach: /reach|overhead|bin/i, garden: /garden/i, steady: /balance|steady|one foot/i };
const meant = (f: Facts, said: string, now: Reason | null) => reasonsOf(f).find((r) => said.toLowerCase().includes(r.about.toLowerCase()) || wordsFor[r.kind]?.test(said)) ?? now;
/** Starters that fit where someone is. */
export function openers(f: Facts, now: Reason | null, at: Where = HERE): string[] {
  if (f.live) return ['Make this lighter', 'Swap this one', 'Why am I doing this?', 'What did I do last time?'];
  if (now) return [`Add something for ${now.about}`, `How am I doing with ${now.about}?`, 'What is next?'];
  return [...(opening(f, at).picks ?? []).slice(0, 2).map((x) => x.say), ...reasonsOf(f).slice(0, 1).map((r) => `Add something for ${r.about}`), 'What is today for?'];
}
export function answer(f: Facts, said: string, now: Reason | null, at: Where = HERE, notes: readonly string[] = []): Answer {
  const r = meant(f, said, now), w = todays(f), live = f.live?.moves[f.live.at];
  const safe = everywhere(f, said, at, notes); if (safe.stop || soreLeg(said) || /hurt|pain|dizzy|faint|breathe/i.test(said)) return plain(safe);
  if (/^why|what.*(is|are).*(this|it|today).* for|why am i/i.test(said)) {
    if (live) { const c = chapterAt(f, f.live!, f.live!.at)?.reason; return { text: c ? `${nameOf(live.id)} is for ${c.about}. ${adds(c, live.id)}` : `${nameOf(live.id)} keeps the rest of you strong.`, options: ['Swap this one'] }; }
    const named = movements.find((m) => said.toLowerCase().includes(m.name.toLowerCase())); if (named) { const s = served(f, named.id); return { text: s.length ? s.map((x) => `For ${x.about}: ${adds(x, named.id)}`).join('\n') : named.everyday }; }
    if (w) return { text: reasonsOf(f).map((x) => { const list = w.moves.filter((m) => mainFor(f, m.id)?.id === x.id).map((m) => nameOf(m.id)); return list.length ? `For ${x.about}: ${list.join(', ')}.` : `Nothing for ${x.about} today.`; }).join('\n') };
  }
  if (/swap|something else|instead|different/i.test(said) && live) {
    const c = chapterAt(f, f.live!, f.live!.at)?.reason, next = c && options(f, c, f.live!.moves.map((m) => m.id)).find((m) => m.level <= 2); if (next && c) return { text: `${nameOf(next.id)} instead. It is for ${c.about} too: ${adds(c, next.id)}`, change: [`${nameOf(next.id)} instead of ${nameOf(live.id)}.`, (x) => swapNow(x, next.id)], options: ['Make this lighter'] };
  }
  const named = movements.find((m) => said.toLowerCase().includes(m.name.toLowerCase())), into = r && w && !w.done ? options(f, r, w.moves.map((m) => m.id))[0] : undefined;
  if (/swap|instead|don.?t (want|like)/i.test(said) && named && w && !w.done) { const m = w.moves.find((x) => x.id === named.id), own = mainFor(f, named.id), to = own && options(f, own, w.moves.map((x) => x.id))[0]; if (m && to && own) return { text: `${nameOf(to.id)} is there now. It serves ${own.about} too.`, change: [`${nameOf(to.id)} instead of ${nameOf(m.id)}.`, (x) => swapMove(x, w.id, m.key, to.id)] }; }
  if (/add|more|extra/i.test(said) && r && !f.live) {
    if (w && !w.done && into) return { text: `${nameOf(into.id)} is in today now. ${adds(r, into.id)}`, change: [`${nameOf(into.id)} is in today, for ${r.about}.`, (x) => addMove(x, w.id, into.id)], options: ['Make today shorter'] };
    const way = fixFor(f, r, weekStart()); if (way) return { text: `${nameOf(way.id)} is added on ${longDay(way.workout.date)}.`, change: [`${nameOf(way.id)} is added on ${longDay(way.workout.date)}.`, (x) => fix(x, way)] };
  }
  if (/how am i|how.*doing|progress|better/i.test(said) && r) { const line = sayLine(f, r), week = weekShare(f, weekStart()).find((x) => x.reason.id === r.id); return { text: `${line ? `${checkFor(f, r).name}: ${line}.` : 'Nothing counted for it yet.'}${week ? ` This week: ${week.done} of ${week.sets} sets done.` : ''}`, go: ['reason', { id: r.id }] }; }
  if (/next/i.test(said) && r) { const n = nextFor(f, r, w && !w.done ? '' : TODAY); if (n) return { text: `For ${r.about}, next is ${n.moves.map((m) => `${nameOf(m.id)}, ${m.sets.length} sets of ${saySet(m.sets[0], m.id, f.profile.units)}`).join('. ')}, ${n.workout.date === TODAY ? 'today' : `on ${longDay(n.workout.date)}`}.` }; }
  const a = plain(everywhere(f, said, at, notes)); return a.lost ? { ...a, options: openers(f, now, at) } : a;
}
