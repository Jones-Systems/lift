// What a doctor or therapist told someone to avoid. Set-up keeps it in their own words and promises that Coach goes through it
// before the first workout. Coach never judges the words: it asks, and the person decides what goes against them.
import { movementById } from '../../../movements/data/movements';
import { insteadOf, limitIds, limits, limitWord, sayLimit, takenOut, toGoThrough, toldToAvoid, type LimitId } from '../../core/care';
import { TODAY } from '../../core/dates';
import { nameOf, removeMove, swapMove, todays } from '../../core/facts';
import type { Facts } from '../../core/types';
import type { Answer, Pick } from './coachTalk';

const body = (f: Facts, patch: Record<string, unknown>): Facts => ({ ...f, areas: { ...f.areas, body: { ...f.areas.body, ...patch } } });
/** Workouts from today on. One that was missed stays as it was. */
const coming = (f: Facts) => f.workouts.filter((w) => !w.done && w.date >= TODAY);
/** Changes every workout still to come: the closest movement that suits them, or nothing when none does. A workout is never emptied. */
export function swapOut(f: Facts, goes: (id: string) => boolean): Facts {
  let next = f;
  for (const w of coming(f)) for (const m of w.moves.filter((x) => goes(x.id))) {
    const now = next.workouts.find((x) => x.id === w.id)!, to = insteadOf(next, m.id, now.moves.map((x) => x.id));
    if (to) next = swapMove(next, w.id, m.key, to, `Instead of ${nameOf(m.id)}.`); else if (now.moves.length > 1) next = removeMove(next, w.id, m.key);
  }
  return next;
}
/** Something they can't do: never offered again, and out of the plan. */
export const leaveOut = (f: Facts, id: LimitId): Facts => swapOut({ ...f, profile: sayLimit(f.profile, id, 'cant') }, (x) => limits[id].out(movementById[x]));
/** One movement, out of the plan and no longer suggested. It stays theirs to choose. */
export const takeOut = (f: Facts, id: string): Facts => swapOut(body(f, { leave: [...takenOut(f).filter((x) => x !== id), id] }), (x) => x === id);

const SOUNDS: [RegExp, LimitId][] = [
  [/over ?-?head|(over|above) (my|the|your) (head|shoulders?)/i, 'overhead'], [/\bbend|\bstoop|fold(ing)? forward|touch(ing)? my toes/i, 'bend'], [/\bkneel|on my knees/i, 'kneel'], [/\bfloor\b|\bground\b/i, 'floor'],
  [/\blying\b|\blie (down|flat)|flat on my back/i, 'lie'], [/\bgrip|hold(ing)? (any |heavy )?(weights?|dumbbells?)/i, 'grip'], [/\b(one|single)[ -](leg|foot)|\bbalanc/i, 'balance'], [/stand(ing)? (for )?(too )?long/i, 'stand'],
];
/** The one of the eight limits their words sound like, if it is not left out already. */
const soundsLike = (f: Facts): LimitId | undefined => SOUNDS.find(([words, id]) => words.test(toldToAvoid(f)) && limitWord(f, id) !== 'cant')?.[1];
const NONE = 'Nothing goes against it', CHOOSE = 'Let me choose', THROUGH = 'Go through what I was told to avoid';
export const goThroughWords = THROUGH;
/** Every movement still to come, each once, to tap if it goes against what they were told. */
const planned = (f: Facts, first: string): Pick[] => [{ label: first, say: NONE }, ...[...new Set(coming(f).flatMap((w) => w.moves.map((m) => m.id)))].map((id) => ({ id, label: nameOf(id), say: `Take out ${nameOf(id)}`, sub: 'Tap to take it out' }))];

/** The first question. */
export function beforeFirst(f: Facts): Answer & { context?: string } {
  const like = soundsLike(f), said = `You were told to avoid this: “${toldToAvoid(f)}”`, context = toGoThrough(f) ? 'Before your first workout' : undefined;
  return like ? { context, text: `${said}. That sounds like ${limits[like].said}. Should I leave all of it out?`, picks: [{ label: 'Yes, leave it out', say: `Leave out ${limits[like].said}` }, { label: CHOOSE, say: CHOOSE }, { label: 'No, nothing goes against it', say: NONE }] }
    : { context, text: `${said}. What in your plan goes against it?`, picks: planned(f, NONE) };
}
/** The rest of that talk. Null when the words are about something else. */
export function aboutTold(f: Facts, said: string): Answer | null {
  if (!toldToAvoid(f)) return null;
  const more = (x: Facts) => planned(x, 'Nothing else does');
  if (/told to avoid|(doctor|therapist) (said|told)/i.test(said)) return beforeFirst(f);
  if (said === CHOOSE) return { text: 'Tap anything that goes against it. I can’t judge that for you.', picks: planned(f, NONE) };
  const limit = limitIds.find((id) => said.toLowerCase() === `leave out ${limits[id].said}`);
  if (limit) { const next = leaveOut(f, limit); return { text: `Done. I won’t suggest ${limits[limit].said}. Does anything else go against it?`, change: [`No more ${limits[limit].said}.`, (x) => leaveOut(x, limit)], picks: more(next) }; }
  const one = /^take out (.+)$/i.exec(said.trim())?.[1].toLowerCase(), id = one && coming(f).flatMap((w) => w.moves).find((m) => nameOf(m.id).toLowerCase() === one)?.id;
  if (id) return { text: 'Done, in every workout. Does anything else go against it?', change: [`${nameOf(id)} is out of your plan.`, (x) => takeOut(x, id)], picks: more(takeOut(f, id)) };
  if (said === NONE) { const w = todays(f); return { text: 'Good, we’ve gone through it. If you’re not sure about something, ask the person who told you.', keep: (x) => body(x, { through: toldToAvoid(x) }), links: w && !w.done && !f.live && !f.profile.onHold ? [{ label: `Start ${w.name}`, to: ['workout'], start: w }] : undefined }; }
  return null;
}
