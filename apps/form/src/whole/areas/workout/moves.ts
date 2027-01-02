// What someone can do to a workout under way, beyond logging and resting, as plain functions. No screen code in here.
import { movementById } from '../../../movements/data/movements';
import { answerFor, fits, helpFor, insteadOf, limits, mayChoose, whyNot } from '../../core/care';
import { shortDate } from '../../core/dates';
import { allDone, lastTime, markSeen, nameOf, sayLoad } from '../../core/facts';
import type { Facts, Live, PlannedMove, SetGoal } from '../../core/types';

type Who = Pick<Facts, 'areas' | 'profile'>;
const withLive = (f: Facts, make: (live: Live) => Live): Facts => { if (!f.live) return f; const next = make(f.live); return next === f.live ? f : { ...f, live: next }; };
const goal = (m: PlannedMove | undefined, set: number): SetGoal => ({ ...(m?.sets[Math.min(set, m.sets.length - 1)] ?? { reps: 8, load: null }) });
export const pairOf = (id: string) => /each/i.test(movementById[id]?.loadLabel ?? '');
export const takesWeight = (id: string) => !/body/i.test(movementById[id]?.loadLabel ?? 'body');

/* ---------------- changing the order ---------------- */

/** Does a later movement now. What is left of this one comes straight after it, and sets already done stay where they are. */
export const bringNow = (f: Facts, index: number): Facts => withLive(f, (live) => {
  const now = live.moves[live.at], next = live.moves[index]; if (!now || !next || index <= live.at) return live;
  const kept = live.set ? [{ ...now, sets: now.sets.slice(0, live.set) }] : [], left = live.set ? { ...now, key: `${now.key}-later`, sets: now.sets.slice(live.set) } : now;
  const moves = [...live.moves.slice(0, live.at), ...kept, next, left, ...live.moves.slice(live.at + 1).filter((m) => m !== next)];
  return { ...live, moves, at: live.at + kept.length, set: 0, draft: goal(next, 0), seen: live.seen.includes(now.key) ? [...live.seen, left.key] : live.seen };
});
export const canWait = (live: Live) => live.at + 1 < live.moves.length;
export const laterNow = (f: Facts): Facts => (f.live ? bringNow(f, f.live.at + 1) : f);
export const moreNow = (f: Facts): Facts => withLive(f, (live) => ({ ...live, moves: live.moves.map((m, i) => (i === live.at && m.sets.length < 6 ? { ...m, sets: [...m.sets, { ...m.sets[m.sets.length - 1] }] } : m)) }));

/* ---------------- the set just logged ---------------- */

/** The last set logged, which may belong to the movement before. */
export function lastLogged(live: Live): { key: string; id: string; index: number; at: number; set: SetGoal } | null {
  for (let at = Math.min(live.at, live.moves.length - 1); at >= 0; at -= 1) { const m = live.moves[at], sets = live.done[m.key]; if (sets?.length) return { key: m.key, id: m.id, index: sets.length - 1, at, set: sets[sets.length - 1] }; }
  return null;
}
/** Back to the set that was logged too soon, with its numbers still in place. */
export const unlog = (f: Facts): Facts => withLive(f, (live) => {
  const last = lastLogged(live); if (!last) return live;
  return { ...live, done: { ...live.done, [last.key]: live.done[last.key].slice(0, -1) }, at: last.at, set: last.index, draft: { ...last.set }, phase: 'move', restEnds: null };
});

/* ---------------- a first weight ---------------- */

/** Something light to try, never a guess at what someone can lift. Still to be checked by a coach before release. */
export const firstTry = (id: string) => (pairOf(id) || movementById[id]?.family === 'arms' ? 5 : 10);
export const stepOf = (id: string, load: number) => (!pairOf(id) && load >= 30 ? 10 : 5);
export type Tried = 'light' | 'right' | 'heavy';
/** One answer after a set changes the sets that are left. Answering again starts from the same logged set. */
export const answerTry = (f: Facts, how: Tried): Facts => withLive(f, (live) => {
  const m = live.moves[live.at], was = m && live.done[m.key]?.at(-1); if (!m || !was) return live;
  const now = was.load ?? 0, step = stepOf(m.id, now), load = how === 'right' ? was.load : how === 'light' ? now + step : now - 5 > 0 ? now - 5 : null;
  return { ...live, draft: { ...live.draft, load }, moves: live.moves.map((x, i) => (i === live.at ? { ...x, sets: x.sets.map((s, n) => (n >= live.set ? { ...s, load } : s)) } : x)) };
});

/* ---------------- something else instead ---------------- */

const onFloor = (id: string) => !!movementById[id] && limits.floor.out(movementById[id]);
/** Why a planned movement may not suit this person today, and whether it is still theirs to choose. Null when it is fine. */
export function notToday(f: Who, id: string): { why: string; choose: boolean } | null { const { is, why } = answerFor(f, id); return why ? { why, choose: is !== 'never' } : null; }
/** The closest movement that suits them, for one tap. */
export const standFor = (f: Pick<Facts, 'areas' | 'profile' | 'workouts'>, id: string, taken: readonly string[]): string | null => insteadOf(f, id, taken) ?? instead(f, id, taken)[0]?.id ?? null;
export type Other = { id: string; why: string };
/** Movements that can stand in, the easier step first, only ones that suit this person. */
export function instead(f: Who, id: string, taken: readonly string[] = [], bare = false): Other[] {
  const m = movementById[id]; if (!m) return [];
  const near: Other[] = [...(m.easier ? [{ id: m.easier.id, why: `Easier. ${m.easier.how}` }] : []), ...(m.harder ? [{ id: m.harder.id, why: `Harder. ${m.harder.how}` }] : [])];
  const rest = Object.values(movementById).filter((x) => x.family === m.family && x.level <= Math.max(2, m.level)).sort((a, b) => a.level - b.level).map((x) => ({ id: x.id, why: x.everyday }));
  const all = [...near, ...rest, ...['standing-march', 'suitcase-carry', 'calf-raise'].map((x) => ({ id: x, why: movementById[x].everyday }))];
  const ok = all.filter((x, i) => x.id !== id && !taken.includes(x.id) && all.findIndex((y) => y.id === x.id) === i && fits(f, x.id) && (!bare || !movementById[x.id].gear.length)).slice(0, 6);
  // What they can do with a little help comes last, with the help said.
  return [...ok.filter((x) => !helpFor(f, x.id)), ...ok.filter((x) => helpFor(f, x.id)).map((x) => ({ ...x, why: helpFor(f, x.id)! }))];
}

/** Close movements Form would not pick for them, but that are theirs to choose, each with the reason. */
export function yours(f: Who, id: string, taken: readonly string[] = [], bare = false): Other[] {
  const m = movementById[id]; if (!m) return [];
  const close = [m.easier?.id, m.harder?.id, ...Object.values(movementById).filter((x) => x.family === m.family && x.level <= m.level).sort((a, b) => a.level - b.level).map((x) => x.id)].filter((x): x is string => !!x);
  return [...new Set(close)].filter((x) => x !== id && !taken.includes(x) && !fits(f, x) && mayChoose(f, x) && (!bare || !movementById[x].gear.length)).slice(0, 3).map((x) => ({ id: x, why: `${whyNot(f, x)}.` }));
}

/* ---------------- words for a rest ---------------- */

const things = { bench: 'a bench', chair: 'a sturdy chair', wall: 'a clear wall', step: 'a low step' } as const;
const list = (words: string[]) => (words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}`);
/** What to fetch for a movement: "Get a bench and one 25 lb dumbbell." */
export function bring(id: string, load: number | null, units: 'lb' | 'kg'): string {
  const m = movementById[id]; if (!m) return '';
  const weight = load ? sayLoad({ load }, id, units).replace(' each', '') : '', bells = m.gear.includes('dumbbells') || load ? [pairOf(id) ? `two ${weight ? `${weight} ` : ''}dumbbells` : `one ${weight ? `${weight} ` : ''}dumbbell`] : [];
  const need = [...m.gear.flatMap((g) => (g === 'dumbbells' ? [] : [things[g]])), ...bells], floor = onFloor(id);
  return need.length ? `Get ${list(need)}.${floor ? ' You’ll be on the floor.' : ''}` : floor ? 'Clear a space on the floor.' : 'Nothing to get. Just some room.';
}
export type Ready = { title: string; sub: string };
/** The one job to do before the next set. */
export function readyFor(f: Pick<Facts, 'live' | 'profile'>, cues: readonly string[]): Ready {
  const live = f.live!, m = live.moves[live.at], { units } = f.profile, load = live.draft.load, was = live.done[m.key]?.at(-1);
  if (!was) return { title: nameOf(m.id), sub: bring(m.id, load, units) };
  const keep = cues.length ? cues[live.set % cues.length] : 'Same as your last set.', say = (n: number | null) => sayLoad({ load: n }, m.id, units), by = (load ?? 0) - (was.load ?? 0);
  if (!by) return { title: load ? `Stay at ${say(load)}` : 'Same again', sub: keep };
  if (!load) return { title: 'Put the weight down', sub: 'The next set is with body weight.' };
  return { title: `${by > 0 ? 'Pick up' : 'Go down to'} ${say(load)}`, sub: `${say(Math.abs(by))} ${by > 0 ? 'more' : 'less'} than your last set.` };
}

/* ---------------- against last time ---------------- */

const most = (sets: readonly SetGoal[]) => Math.max(0, ...sets.map((s) => s.load ?? 0)), total = (sets: readonly SetGoal[]) => sets.reduce((n, s) => n + (s.reps ?? s.secs ?? 0), 0);
/** What went up since the time before, or null. It never points out that something went down. */
export function wentUp(before: Pick<Facts, 'sessions'>, id: string, sets: readonly SetGoal[], units: 'lb' | 'kg'): string | null {
  const last = lastTime(before, id); if (!last || !sets.length) return null;
  const day = shortDate(last.date), heavier = most(sets) - most(last.sets), more = total(sets) - total(last.sets), timed = sets[0].secs !== undefined;
  if (heavier > 0) return `${sayLoad({ load: heavier }, id, units)} heavier than ${day}`;
  return heavier === 0 && more > 0 ? `${more} more ${timed ? 'second' : 'rep'}${more === 1 ? '' : 's'} than ${day}` : null;
}

/* ---------------- a warm-up ---------------- */

export type Warm = { id: string; reps: number; why: string };
/** A few easy movements for the parts this workout uses. Only ones that suit this person. */
export function warmUpFor(f: Who, moves: readonly PlannedMove[]): Warm[] {
  const used = new Set(moves.map((m) => movementById[m.id]?.family)), legs = fits(f, 'bodyweight-squat') ? 'bodyweight-squat' : 'sit-to-stand';
  const all: (Warm & { on: boolean })[] = [
    { id: 'standing-march', reps: 20, why: 'Gets your whole body moving.', on: true },
    { id: 'hip-hinge', reps: 8, why: 'Gets your hips and the backs of your legs ready.', on: used.has('hips') || used.has('back') },
    { id: legs, reps: 8, why: 'Your legs, with no weight.', on: used.has('legs') },
    { id: 'wall-push-up', reps: 8, why: 'Chest, shoulders and arms.', on: used.has('chest') || used.has('arms') },
  ];
  const ok = all.filter((x) => x.on && fits(f, x.id)).map(({ on: _, ...x }) => x);
  // When little of that suits someone, other gentle movements fill in.
  const more: Warm[] = [{ id: 'sit-to-stand', reps: 8, why: 'Your legs, with a chair behind you.' }, { id: 'wall-push-up', reps: 8, why: 'Chest, shoulders and arms.' }, { id: 'calf-raise', reps: 10, why: 'Gets your ankles moving.' }, { id: 'glute-bridge', reps: 8, why: 'Wakes up your hips.' }];
  return ok.length > 1 ? ok : [...ok, ...more.filter((x) => fits(f, x.id) && !ok.some((y) => y.id === x.id))].slice(0, 3);
}
/** How long each one lasts, in seconds. */
export const WARM = 45;
export const warmMinutes = (list: readonly Warm[]) => Math.max(1, Math.round((list.length * WARM) / 60));
/** Skipped this many times in a row, it stops coming first. It can still be done any time. */
export const SKIPS = 3;
const OVER = 'warm-up', ASKED = 'warm-up-asked', step = (id: string) => `warm-up-${id}`;
/** Nothing is logged yet, so a warm-up still makes sense. A short session has none: it would last longer than the session. */
export const canWarm = (live: Live) => !live.snack && live.at === 0 && live.phase === 'move' && !allDone(live) && !Object.values(live.done).some((x) => x.length);
/** The warm-up under way, or null. What is over is kept with the open workout, never in what was logged. */
export function warmNow(f: Pick<Facts, 'areas' | 'profile' | 'live'>, skips: number): { now: Warm; at: number; of: number } | null {
  const { live } = f; if (!live || !canWarm(live) || live.seen.includes(OVER) || (skips >= SKIPS && !live.seen.includes(ASKED))) return null;
  const list = warmUpFor(f, live.moves), at = list.findIndex((x) => !live.seen.includes(step(x.id))); return at < 0 ? null : { now: list[at], at, of: list.length };
}
export const warmNext = (f: Facts, id: string): Facts => markSeen(f, step(id));
export const warmOver = (f: Facts): Facts => markSeen(f, OVER);
/** From the start, because someone asked for it. */
export const warmAgain = (f: Facts): Facts => withLive(f, (live) => ({ ...live, seen: [...live.seen.filter((x) => !x.startsWith(OVER)), ASKED] }));
