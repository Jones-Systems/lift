// The things someone wants to be able to do, and what each movement adds to them. Everything in this version hangs from here.
// General exercise knowledge in plain words, not checked by a trainer or a clinician. Nothing here promises a result.
import { movementById } from '../../movements/data/movements';
import type { Filters, MovementItem } from '../../movements/contract';
import { answerFor, avoids, insteadOf, suitable, type LimitId } from '../../whole/core/care';
import { addDays, daysBetween, monday, shortDate, TODAY } from '../../whole/core/dates';
import { addMove, carryLoad, lastTime, nameOf, nextWorkout, plannedFrom, plural, timesDone } from '../../whole/core/facts';
import type { DoneMove, Facts, Live, PlannedMove, SetGoal, Workout } from '../../whole/core/types';
import type { Wash } from '../shared/tokens';

/* ---------------- check-ins: something to count at home ---------------- */

export type CheckId = 'chair' | 'bags' | 'floor' | 'bench' | 'foot' | 'wall' | 'steps';
/** One thing to count, the same way each time. `secs` runs a clock; without it someone counts until they want to stop. */
export type Check = { id: CheckId; name: string; say: (n: number) => string; unit: string; move: string; secs?: number; how: string[]; most: number; start: number };
export const checks: Record<CheckId, Check> = {
  chair: { id: 'chair', name: 'Up from a chair in 30 seconds', say: (n) => plural(n, 'time'), unit: 'times', move: 'sit-to-stand', secs: 30, how: ['Use a sturdy chair against a wall.', 'Stand all the way up, then sit. Count each time you stand.', 'Use your hands if you need them, the same way each time.'], most: 60, start: 10 },
  bags: { id: 'bags', name: 'Steps with a full bag in each hand', say: (n) => plural(n, 'step'), unit: 'steps', move: 'suitcase-carry', how: ['Fill two bags the way you would at the store.', 'Walk at your usual pace and count your steps.', 'Put them down when you would like a rest. That is your number.'], most: 400, start: 50 },
  floor: { id: 'floor', name: 'Down to the floor and up, in one minute', say: (n) => plural(n, 'time'), unit: 'times', move: 'split-squat', secs: 60, how: ['Put a sturdy chair beside you to hold.', 'Go down any way you like, then stand all the way up.', 'Take your time. Count each time you are standing.'], most: 30, start: 3 },
  bench: { id: 'bench', name: 'Incline push-ups in one go', say: (n) => plural(n, 'push-up'), unit: 'push-ups', move: 'incline-push-up', how: ['Use the same bench or counter each time.', 'Lower slowly, then push all the way up.', 'Stop when your hips start to sag. That is your number.'], most: 80, start: 6 },
  foot: { id: 'foot', name: 'Seconds on one foot', say: (n) => plural(n, 'second'), unit: 'seconds', move: 'single-leg-calf-raise', how: ['Stand beside a counter you can hold.', 'Lift one foot and count until you touch down.', 'Write down your shorter side.'], most: 120, start: 15 },
  wall: { id: 'wall', name: 'Wall push-ups in one go', say: (n) => plural(n, 'push-up'), unit: 'push-ups', move: 'wall-push-up', how: ['Stand an arm’s length from a wall.', 'Bring your chest near it, then push away.', 'Stop when it stops feeling smooth. That is your number.'], most: 80, start: 10 },
  steps: { id: 'steps', name: 'Step-ups in one minute', say: (n) => plural(n, 'step-up'), unit: 'step-ups', move: 'step-up', secs: 60, how: ['Use the same low step, with a rail or wall near.', 'Step up and down at a pace you could talk at.', 'Count each time you stand on the step.'], most: 90, start: 15 },
};
/** What a check-in asks for, so it is never offered to someone it does not suit. */
const asks: Partial<Record<CheckId, LimitId[]>> = { bags: ['grip', 'stand'], floor: ['floor', 'kneel'], bench: [], foot: ['balance'], steps: ['balance'] };
/** Movements that take someone onto the floor, or nearly. Never pictured or offered when the floor is not for now. */
const low = new Set(['split-squat', 'reverse-lunge', 'bird-dog', 'knee-push-up', 'push-up', 'floor-press', 'dead-bug', 'toe-taps', 'glute-bridge', 'bridge-march', 'single-leg-bridge', 'knee-plank', 'forearm-plank', 'plank-leg-lift', 'back-lift']);

/* ---------------- reasons ---------------- */

/** How much a movement adds, 3 the most, and what it adds in one line. */
type Adds = Record<string, readonly [much: 1 | 2 | 3, line: string]>;
type Kind = { /** As someone would say it. */ title: string; /** Inside a sentence, after "for". */ about: string; /** Shown doing it, the closest first. */ leads: string[]; check: CheckId[]; adds: Adds };
export const kinds: Record<string, Kind> = {
  stairs: { title: 'Stairs without stopping', about: 'the stairs', leads: ['step-up', 'standing-march', 'sit-to-stand'], check: ['chair', 'steps'], adds: {
    'step-up': [3, 'Practices the step itself, one leg at a time.'], 'goblet-squat': [3, 'Works the legs that lift you up each step.'], 'sit-to-stand': [3, 'The same push, with a chair to help.'], 'bodyweight-squat': [3, 'Legs and hips, with only your own weight.'], 'single-leg-sit': [3, 'Practices standing up on one leg.'],
    'split-squat': [2, 'One leg at a time, the way stairs ask.'], 'reverse-lunge': [2, 'Keeps you steady while one leg works.'], 'calf-raise': [2, 'The push off your back foot.'], 'single-leg-calf-raise': [2, 'The push off one foot.'], 'glute-bridge': [2, 'Your hips bring you up over each step.'], 'bridge-march': [2, 'Hips stay high while your feet take turns.'], 'single-leg-bridge': [2, 'Works one hip at a time.'], 'standing-march': [2, 'Lifting each knee, slowly.'], 'wall-sit': [2, 'Practices holding on with your thighs.'], 'single-leg-squat': [2, 'One leg lifts nearly all of you.'], 'side-leg-lift': [1, 'Keeps your hips level on one foot.'] } },
  carry: { title: 'Carry it all in one trip', about: 'carrying', leads: ['suitcase-carry', 'hammer-curl', 'supported-row', 'standing-march'], check: ['bags', 'chair'], adds: {
    'suitcase-carry': [3, 'Practices walking with a weight in one hand.'], 'dumbbell-hinge': [3, 'Picking the bags up off the floor.'], 'supported-row': [3, 'The back and arms that hold the bags.'], 'bent-over-row': [3, 'Back and arms, with nothing to lean on.'],
    'hip-hinge': [2, 'The bend you use to pick bags up.'], 'hammer-curl': [2, 'Thumbs on top, the way you hold a bag.'], 'bicep-curl': [2, 'Lifting the bags onto the counter.'], 'overhead-press': [2, 'Putting things away up high.'], 'forearm-plank': [2, 'Keeps your middle firm under a load.'], 'knee-plank': [2, 'Keeps your middle firm under a load.'], 'standing-march': [1, 'Slow, steady steps.'], 'reverse-fly': [1, 'Keeps your shoulders back as you carry.'], 'side-raise': [1, 'Works the tops of your shoulders.'] } },
  floor: { title: 'Get down to the floor and up again', about: 'the floor', leads: ['split-squat', 'sit-to-stand', 'incline-push-up', 'wall-push-up'], check: ['floor', 'chair', 'wall'], adds: {
    'split-squat': [3, 'Low toward one knee, and up again.'], 'reverse-lunge': [3, 'Stepping back, down, and up again.'], 'bird-dog': [3, 'Steady on hands and knees, the halfway point.'], 'incline-push-up': [3, 'Pushing yourself up, with a bench to help.'], 'knee-push-up': [3, 'Pushing yourself up from your knees.'], 'push-up': [3, 'Pushing yourself up off the floor.'],
    'sit-to-stand': [2, 'The last part: from low to standing.'], 'wall-push-up': [2, 'The same push, standing up.'], 'floor-press': [2, 'Works the arms that push you up.'], 'dead-bug': [2, 'Keeps your back steady as you turn over.'], 'triceps-kickback': [2, 'The arms that help you push up.'], 'goblet-squat': [2, 'From low to standing, with a weight.'], 'bodyweight-squat': [2, 'From low to standing.'], 'toe-taps': [1, 'Keeps your back settled as you move.'], 'glute-bridge': [1, 'Lifting your hips off the floor.'], 'knee-plank': [1, 'Holds your middle steady.'] } },
  pushup: { title: 'My first full push-up', about: 'a full push-up', leads: ['push-up', 'incline-push-up', 'wall-push-up'], check: ['bench', 'wall'], adds: {
    'push-up': [3, 'The thing itself.'], 'knee-push-up': [3, 'All of it, with your knees down to help.'], 'incline-push-up': [3, 'The same push, with less of your weight.'], 'wall-push-up': [3, 'The same push, standing up.'], 'floor-press': [2, 'The same push, lying on your back.'], 'forearm-plank': [2, 'Holds the straight line a push-up needs.'], 'knee-plank': [2, 'Holds the line, with your knees down.'], 'plank-leg-lift': [2, 'Holds the line while a foot lifts.'], 'triceps-kickback': [2, 'The backs of your arms finish the push.'], 'overhead-press': [1, 'Works your shoulders, which share the push.'], 'overhead-triceps': [1, 'The backs of your arms finish the push.'], 'dead-bug': [1, 'Keeps your hips from sagging.'] } },
  tennis: { title: 'Back to tennis', about: 'tennis', leads: ['reverse-lunge', 'side-leg-lift', 'bodyweight-squat'], check: ['foot', 'chair'], adds: {
    'reverse-lunge': [3, 'Stepping out for a ball and coming back.'], 'split-squat': [3, 'Getting low, one leg forward.'], 'side-leg-lift': [3, 'Pushing off to the side.'], 'single-leg-deadlift': [3, 'Reaching low on one leg.'], 'single-leg-calf-raise': [3, 'Staying light on your toes.'], 'calf-raise': [2, 'Staying light on your toes.'], 'goblet-squat': [2, 'Staying low between shots.'], 'bodyweight-squat': [2, 'Staying low between shots.'], 'reverse-fly': [2, 'The back of your shoulder slows each swing.'], 'bent-over-row': [2, 'Works the back behind each swing.'], 'supported-row': [2, 'Works the back behind each swing.'], 'forearm-plank': [2, 'Your middle passes the power along.'], 'dead-bug': [1, 'Arms and legs working across your body.'], 'step-up': [1, 'One leg at a time.'] } },
  hike: { title: 'A long hike with energy left', about: 'long hikes', leads: ['step-up', 'standing-march', 'bodyweight-squat'], check: ['steps', 'chair'], adds: {
    'step-up': [3, 'The climb, one step at a time.'], 'goblet-squat': [3, 'Works the legs you climb with.'], 'reverse-lunge': [3, 'Stepping down with control.'], 'split-squat': [2, 'One leg at a time.'], 'glute-bridge': [2, 'Works the hips you climb with.'], 'dumbbell-hinge': [2, 'The backs of your legs, for uphill.'], 'single-leg-calf-raise': [2, 'Each push off the ground.'], 'calf-raise': [2, 'Each push off the ground.'], 'single-leg-deadlift': [2, 'Balance on uneven ground.'], 'standing-march': [2, 'Slow, steady steps.'], 'suitcase-carry': [2, 'Walking with a load.'], 'bent-over-row': [1, 'Works the back that holds a pack.'], 'forearm-plank': [1, 'Works the middle that holds a pack.'] } },
  kids: { title: 'Pick the kids up and keep playing', about: 'the kids', leads: ['dumbbell-hinge', 'goblet-squat', 'bodyweight-squat', 'sit-to-stand'], check: ['chair'], adds: {
    'dumbbell-hinge': [3, 'Lifting someone up from the floor.'], 'goblet-squat': [3, 'Standing up while you hold someone close.'], 'hip-hinge': [2, 'Bending down with a long back.'], 'supported-row': [2, 'Works the arms and back you hold with.'], 'bent-over-row': [2, 'Works the arms and back you hold with.'], 'bicep-curl': [2, 'Bringing someone up to your shoulder.'], 'split-squat': [2, 'Down to play, and up again.'], 'overhead-press': [2, 'Practices lifting up high.'], 'bird-dog': [1, 'Playing on hands and knees.'], 'dead-bug': [1, 'Keeps your back steady.'], 'suitcase-carry': [2, 'Walking with a weight on one side.'] } },
  reach: { title: 'Lift my own bag into the overhead bin', about: 'reaching up', leads: ['overhead-press', 'side-raise', 'calf-raise'], check: ['wall', 'chair'], adds: {
    'overhead-press': [3, 'The lift itself, from your shoulders up.'], 'overhead-triceps': [2, 'Holding steady with your arms up.'], 'side-raise': [2, 'The tops of your shoulders.'], 'bicep-curl': [2, 'Getting the bag up to your chest.'], 'dumbbell-hinge': [2, 'Getting the bag off the floor.'], 'calf-raise': [2, 'The last inch, up on your toes.'], 'incline-push-up': [2, 'Pushing something away from you.'], 'goblet-squat': [1, 'Legs start every lift.'], 'supported-row': [1, 'Keeps your shoulders steady.'], 'forearm-plank': [1, 'Keeps your back from arching.'] } },
  garden: { title: 'A whole afternoon in the garden', about: 'the garden', leads: ['hip-hinge', 'split-squat', 'sit-to-stand'], check: ['chair'], adds: {
    'hip-hinge': [3, 'Bending from your hips, again and again.'], 'dumbbell-hinge': [3, 'Lifting soil and pots.'], 'split-squat': [3, 'Low toward one knee, and up again.'], 'bird-dog': [2, 'Reaching from hands and knees.'], 'supported-row': [2, 'Pulling and digging.'], 'bent-over-row': [2, 'Pulling and digging.'], 'goblet-squat': [2, 'Low, and up again.'], 'sit-to-stand': [2, 'Low, and up again.'], 'suitcase-carry': [2, 'Carrying a full watering can.'], 'glute-bridge': [1, 'Hips that share the work with your back.'] } },
  steady: { title: 'Steady on one foot', about: 'balance', leads: ['single-leg-calf-raise', 'side-leg-lift', 'standing-march'], check: ['foot', 'chair'], adds: {
    'single-leg-deadlift': [3, 'Balance, with a reach.'], 'side-leg-lift': [3, 'Works the side of the hip you stand on.'], 'single-leg-calf-raise': [3, 'Works your foot and ankle, one at a time.'], 'standing-march': [3, 'One foot, then the other, slowly.'], 'reverse-lunge': [2, 'Steady through a long step.'], 'step-up': [2, 'A moment on one leg, each time.'], 'split-squat': [2, 'Steady with your feet apart.'], 'calf-raise': [2, 'Works your ankles.'], 'bird-dog': [2, 'Steady from your middle out.'], 'suitcase-carry': [2, 'Walking straight with a weight on one side.'], 'dead-bug': [1, 'Steady from your middle out.'] } },
};
export type KindId = keyof typeof kinds;
/** Someone's own choice: one of the kinds, in its words or theirs. */
export type Pick = { id: string; kind: string; /** Their own words. */ title?: string };
export type Reason = { id: string; kind: string; title: string; /** "the stairs" */ about: string; own: boolean; tone: Wash; deep: Wash };
/** How it is in real life, next to last time. */
export type Feel = 'easier' | 'same' | 'harder';
export const feels: readonly { id: Feel; label: string }[] = [{ id: 'easier', label: 'Easier' }, { id: 'same', label: 'About the same' }, { id: 'harder', label: 'Harder' }];
export const feelName = (id: Feel) => feels.find((x) => x.id === id)!.label;
export type Checked = { reason: string; check: CheckId; date: string; n: number; feel?: Feel; words?: string; /** Seconds of video, only on this phone. */ clip?: number };
/** Something someone can do now. It leaves the plan’s lead and keeps its check-ins. */
export type Reached = { id: string; kind: string; title?: string; date: string };
export type Mine = {
  picks: Pick[]; checked: Checked[];
  /** A short session for one reason. */ only: string | null; /** The day someone passed on a check-in. */ later: string | null;
  /** How the movements were last looked through. */ find?: Finding;
  /** Days between check-ins for a reason, when someone chose their own. 0 is off. */ every?: Record<string, number>; /** Not before this day. */ wait?: Record<string, string>;
  /** What someone counts for a reason, when they chose another. */ counts?: Record<string, CheckId>; reached?: Reached[]; /** Past workouts show only this movement. */ past?: string | null;
  /** Groups that may read what someone is working toward. */ tells?: string[];
};
export type Finding = { by: 'reason' | 'part' | 'level' | 'name'; gear: Filters['gear']; family: Filters['family']; muscle: Filters['muscle']; level: Filters['level']; star: boolean };
export const anything: Finding = { by: 'reason', gear: null, family: null, muscle: null, level: null, star: false };
/** Three tones that never mean anything on their own: the words are always there too. */
const tones: [Wash, Wash][] = [['aqua', 'aquaDeep'], ['sun', 'glow'], ['leaf', 'leaf']];
export const MOST = 3;

const said: Record<string, Part<Checked, 'feel' | 'words' | 'clip'>> = {
  'stairs 2026-10-19': { words: 'Stopped twice on the way up at the station.', clip: 5 }, 'stairs 2026-11-16': { feel: 'same', words: 'Still hold the rail.' }, 'stairs 2026-12-14': { feel: 'easier', words: 'Up to the third floor without stopping.', clip: 6 },
  'carry 2026-11-25': { feel: 'easier' }, 'carry 2026-12-23': { feel: 'easier', words: 'Two trips, not four.' }, 'floor 2026-11-23': { feel: 'harder', words: 'Stiff after a long drive.' }, 'floor 2026-12-21': { feel: 'easier', words: 'One hand on the sofa.' },
};
const sampleChecks: Checked[] = ([
  ['stairs', 'chair', '2026-10-19', 11], ['stairs', 'chair', '2026-11-16', 12], ['stairs', 'chair', '2026-12-14', 14],
  ['carry', 'bags', '2026-10-23', 60], ['carry', 'bags', '2026-11-25', 85], ['carry', 'bags', '2026-12-23', 110],
  ['floor', 'floor', '2026-10-28', 4], ['floor', 'floor', '2026-11-23', 4], ['floor', 'floor', '2026-12-21', 6],
  ['tennis', 'foot', '2026-11-04', 18], ['tennis', 'foot', '2026-12-16', 27], ['pushup', 'bench', '2026-11-11', 5], ['pushup', 'bench', '2026-12-18', 9],
] as const).map(([reason, check, date, n]) => ({ reason, check, date, n, ...said[`${reason} ${date}`] }));
export const first: Mine = { picks: [{ id: 'stairs', kind: 'stairs' }, { id: 'carry', kind: 'carry' }, { id: 'floor', kind: 'floor' }], checked: sampleChecks, only: null, later: null };
type Pick_<T, K extends keyof T> = { [P in K]: T[P] };
type Has = Part<Facts, 'areas' | 'sessions'>; type Part<T, K extends keyof T> = Pick_<T, K>;
/** What this version keeps. Someone new has chosen nothing yet. */
export const keptBy = (f: Has): Mine => ({ ...first, ...(f.areas.reasons || f.sessions.length ? null : { picks: [], checked: [] }), ...(f.areas.reasons as Partial<Mine> | undefined) });
export const keep = (f: Facts, patch: Partial<Mine>): Facts => ({ ...f, areas: { ...f.areas, reasons: { ...keptBy(f), ...patch } } });

/** Everything someone chose, in their order. Three tones take turns. */
export const allReasons = (f: Has): Reason[] => keptBy(f).picks.filter((p) => kinds[p.kind]).map((p, i) => ({ id: p.id, kind: p.kind, title: p.title ?? kinds[p.kind].title, about: p.title ? `“${p.title}”` : kinds[p.kind].about, own: !!p.title, tone: tones[i % 3][0], deep: tones[i % 3][1] }));
/** The first three lead the plan. Any others wait behind them, and can still be opened and counted. */
export const reasonsOf = (f: Has): Reason[] => allReasons(f).slice(0, MOST);
export const waits = (f: Has, id: string) => allReasons(f).findIndex((r) => r.id === id) >= MOST;
export const reasonById = (f: Has, id: string) => allReasons(f).find((r) => r.id === id);
/** "The stairs" */
export const Name = (r: Reason) => (r.own ? r.title : r.about[0].toUpperCase() + r.about.slice(1));
export const andList = (words: readonly string[]) => (words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}`);

/* ---------------- which movement serves which reason ---------------- */

const much = (r: Reason, id: string) => kinds[r.kind].adds[id]?.[0] ?? 0;
/** What a movement adds to a reason, in one line. */
export const adds = (r: Reason, id: string): string | null => kinds[r.kind].adds[id]?.[1] ?? null;
/** Every reason a movement serves, the one it adds most to first. */
export const served = (f: Has, id: string): Reason[] => reasonsOf(f).filter((r) => much(r, id)).sort((a, b) => much(b, id) - much(a, id));
/** The reason a movement is listed under. */
export const mainFor = (f: Has, id: string): Reason | null => served(f, id)[0] ?? null;

type Who = Parameters<typeof answerFor>[0];
const offFloor = (f: Part<Facts, 'profile'>) => avoids(f, 'floor') || avoids(f, 'kneel');
const fine = (f: Who, id: string) => ['yes', 'help'].includes(answerFor(f, id).is) && !(low.has(id) && avoids(f, 'floor'));
/** The person in this reason's picture. Never shown doing something they told us they can’t. */
export const leadOf = (f: Who, r: Reason): string => kinds[r.kind].leads.find((id) => fine(f, id)) ?? Object.keys(kinds[r.kind].adds).find((id) => fine(f, id)) ?? (['standing-march', 'calf-raise', 'wall-push-up', 'bicep-curl', 'sit-to-stand'].find((id) => fine(f, id)) ?? 'calf-raise');
const canDo = (f: Who, id: CheckId) => !(asks[id] ?? []).some((x) => avoids(f, x)) && fine(f, checks[id].move);
/** Everything someone could count for a reason, their own choice first. */
export const countsFor = (f: Who, r: Reason): Check[] => { const own = keptBy(f as Facts).counts?.[r.id], ids = [...(own ? [own] : []), ...kinds[r.kind].check, ...(['chair', 'wall', 'foot'] as const)]; return [...new Set(ids)].filter((x) => canDo(f, x)).slice(0, 4).map((x) => checks[x]); };
/** The check-in that fits this reason and this person. Null when none does, and then none is offered. */
export const checkThatFits = (f: Who, r: Reason): Check | null => { const own = keptBy(f as Facts).counts?.[r.id], id = (own && canDo(f, own) ? own : null) ?? kinds[r.kind].check.find((x) => canDo(f, x)) ?? (['wall', 'chair', 'foot'] as const).find((x) => canDo(f, x)); return id ? checks[id] : null; };
export const checkFor = (f: Who, r: Reason): Check => checkThatFits(f, r) ?? checks[kinds[r.kind].check[0]];
/** A reason whose own movement is one of the things someone can’t or would rather not do. Said kindly, and worked around. */
export function around(f: Facts, r: Reason): string | null {
  if (r.kind === 'floor' && offFloor(f)) return 'You told us the floor is not for now, so nothing here asks you to get down. These build the same legs and arms, standing or at a chair.';
  if (r.kind === 'carry' && avoids(f, 'grip')) return 'You told us holding weights is hard, so these build the same back and middle without them.';
  if ((r.kind === 'steady' || r.kind === 'tennis') && avoids(f, 'balance')) return 'You told us one foot is hard, so these keep both feet down.';
  return null;
}

/** The same in a few words, for the top of home. */
export function aroundToday(f: Facts, r: Reason): string | null {
  return !around(f, r) ? null : r.kind === 'floor' ? 'Nothing today asks you to get down to the floor.' : r.kind === 'carry' ? 'Nothing today asks you to hold a weight.' : 'Everything today keeps both feet down.';
}

/** Movements that serve a reason and suit this person, the closest first. Ones they know come before new ones. */
export function options(f: Facts, r: Reason, taken: readonly string[] = []): MovementItem[] {
  const known = new Set([...f.sessions, ...f.workouts].flatMap((s) => s.moves.map((m) => m.id))), gear = new Set<string>(['chair', 'wall', 'step', ...[...known].flatMap((id) => movementById[id]?.gear ?? [])]);
  const score = (m: MovementItem) => much(r, m.id) * 4 + (known.has(m.id) ? 2 : 0) - (m.level > 2 && !known.has(m.id) ? m.level * 2 : 0) - (m.gear.every((g) => gear.has(g)) ? 0 : 5);
  return suitable(f).filter((m) => much(r, m.id) && !taken.includes(m.id) && !(low.has(m.id) && avoids(f, 'floor'))).sort((a, b) => score(b) - score(a));
}

/** What to do instead of a movement that no longer suits: another for the same reason first, never a harder one. */
export function standIn(f: Facts, id: string, taken: readonly string[] = []): string | null {
  const r = mainFor(f, id), level = Math.max(2, movementById[id]?.level ?? 2); return (r && options(f, r, [id, ...taken]).find((m) => m.level <= level)?.id) ?? insteadOf(f, id, [...taken]);
}

/* ---------------- chapters ---------------- */

export type Chapter<M extends { id: string } = PlannedMove> = { key: string; reason: Reason | null; moves: M[] };
/** A workout by reason. The reason of its first movement comes first, and what serves none of them comes last. */
export function chaptersOf<M extends { id: string }>(f: Has, moves: readonly M[]): Chapter<M>[] {
  const out: Chapter<M>[] = [];
  for (const m of moves) { const reason = mainFor(f, m.id), key = reason?.id ?? 'rest', there = out.find((c) => c.key === key); if (there) there.moves.push(m); else out.push({ key, reason, moves: [m] }); }
  return [...out.filter((c) => c.reason), ...out.filter((c) => !c.reason)];
}
export const inOrder = (f: Has, moves: readonly PlannedMove[]) => chaptersOf(f, moves).flatMap((c) => c.moves);
/** The open workout in chapters. A movement swapped in stays in the chapter it was swapped into when it serves it. */
export function liveChapters(f: Facts, live: Live): (Chapter & { from: number })[] {
  const only = keptBy(f).only, out: (Chapter & { from: number })[] = [];
  live.moves.forEach((m, i) => {
    const last = out[out.length - 1], own = only ? reasonById(f, only) ?? null : mainFor(f, m.id), stays = last?.reason && m.key.startsWith('new-') && adds(last.reason, m.id), reason = stays ? last.reason : own;
    if (last && last.reason?.id === reason?.id) last.moves.push(m); else out.push({ key: `${reason?.id ?? 'rest'}-${m.key}`, reason, moves: [m], from: i });
  });
  return out;
}
export const chapterAt = (f: Facts, live: Live, at: number) => { const all = liveChapters(f, live); return [...all].reverse().find((c) => c.from <= at) ?? all[0]; };
/** Ready to begin: in chapters, with fresh names so a later swap can be told apart. */
export const toBegin = (f: Facts, w: Part<Workout, 'moves'>) => inOrder(f, w.moves).map((m, i) => ({ ...m, key: `go-${i}-${m.id}` }));
/** One movement earlier or later, staying with the others for its reason. */
export function shiftInside(f: Facts, workout: string, key: string, by: -1 | 1): Facts {
  return { ...f, workouts: f.workouts.map((w) => {
    if (w.id !== workout) return w; const chapters = chaptersOf(f, w.moves), c = chapters.find((x) => x.moves.some((m) => m.key === key)); if (!c) return w;
    const at = c.moves.findIndex((m) => m.key === key), to = at + by;
    if (to >= 0 && to < c.moves.length) [c.moves[at], c.moves[to]] = [c.moves[to], c.moves[at]];
    else { const n = chapters.indexOf(c), next = n + by; if (next < 0 || next >= chapters.length) return w; [chapters[n], chapters[next]] = [chapters[next], chapters[n]]; }
    return { ...w, moves: chapters.flatMap((x) => x.moves) };
  }) };
}

/* ---------------- a week, by reason ---------------- */

/** Fewer sets than this in a week and a reason is nearly left out. A plain rule of thumb. */
export const FEW = 2;
export type Share = { reason: Reason; sets: number; done: number; /** Nearly left out, and the week still has a day to fix it. */ thin: boolean };
const setsFor = (f: Has, r: Reason, moves: readonly (PlannedMove | DoneMove)[]) => moves.reduce((n, m) => n + (mainFor(f, m.id)?.id === r.id ? m.sets.length : 0), 0);
export function weekShare(f: Facts, from: string): Share[] {
  const to = addDays(from, 7), inWeek = (d: string) => d >= from && d < to, plans = f.workouts.filter((w) => inWeek(w.date) && !w.done), past = f.sessions.filter((s) => inWeek(s.date));
  return reasonsOf(f).map((reason) => { const done = past.reduce((n, s) => n + setsFor(f, reason, s.moves), 0), sets = done + plans.reduce((n, w) => n + setsFor(f, reason, w.moves), 0); return { reason, sets, done, thin: sets < FEW && plans.some((w) => w.date >= TODAY) }; });
}
/** One tap that gives a thin reason its share: the best movement for it, on the day with the least in it. */
export function fixFor(f: Facts, r: Reason, from: string): { workout: Workout; id: string } | null {
  if (f.profile.onHold) return null; const to = addDays(from, 7);
  const days = f.workouts.filter((w) => w.date >= from && w.date < to && w.date >= TODAY && !w.done && w.id !== f.live?.workoutId).sort((a, b) => a.moves.length - b.moves.length || b.date.localeCompare(a.date));
  for (const workout of days) { const m = options(f, r, workout.moves.map((x) => x.id)).find((x) => mainFor(f, x.id)?.id === r.id); if (m) return { workout, id: m.id }; }
  return null;
}
export const fix = (f: Facts, x: { workout: Workout; id: string }) => addMove(f, x.workout.id, x.id);
/** When a reason comes up next, after a day. */
export function nextFor(f: Facts, r: Reason, after = TODAY): { workout: Workout; moves: PlannedMove[] } | null {
  const days = [...f.workouts].filter((w) => !w.done && w.date > after).sort((a, b) => a.date.localeCompare(b.date));
  for (const workout of days) { const moves = workout.moves.filter((m) => mainFor(f, m.id)?.id === r.id); if (moves.length) return { workout, moves }; }
  return null;
}

/* ---------------- where someone is ---------------- */

/** A reason's check-ins of one kind, first to latest. */
export function line(f: Facts, r: Reason): Checked[] { const c = checkFor(f, r).id; return keptBy(f).checked.filter((x) => x.reason === r.id && x.check === c).sort((a, b) => a.date.localeCompare(b.date)); }
export const WEEKS = 3;
/** Offered every few weeks, for the reason that has waited longest. Never on a day someone passed on it. */
export function due(f: Facts): Reason | null {
  const k = keptBy(f); if (f.profile.onHold || k.later === TODAY) return null;
  const waiting = reasonsOf(f).filter((r) => checkThatFits(f, r)).map((r) => ({ r, last: line(f, r).at(-1)?.date ?? '', on: asksOn(f, r) })).filter((x) => x.on !== null && x.on <= TODAY).sort((a, b) => a.last.localeCompare(b.last));
  return waiting[0]?.r ?? null;
}
export const everyFor = (f: Has, r: Reason) => keptBy(f).every?.[r.id] ?? WEEKS * 7;
/** The day Form asks about a reason again. Null when someone turned it off. */
export function asksOn(f: Facts, r: Reason): string | null { const k = keptBy(f), every = everyFor(f, r), last = line(f, r).at(-1)?.date, wait = k.wait?.[r.id]; if (!every) return null; const on = last ? addDays(last, every) : TODAY; return wait && wait > on ? wait : on; }
export const addCheck = (f: Facts, r: Reason, n: number, more: Part<Checked, 'feel' | 'words' | 'clip'> = {}): Facts => { const c = checkFor(f, r).id, k = keptBy(f); return keep(f, { checked: [...k.checked.filter((x) => !(x.reason === r.id && x.check === c && x.date === TODAY)), { reason: r.id, check: c, date: TODAY, n, ...more }] }); };
/** It is theirs now: out of what the plan works toward, and kept where it can be picked up again. */
export const reach = (f: Facts, r: Reason): Facts => { const k = keptBy(f), p = k.picks.find((x) => x.id === r.id); return p ? keep(f, { picks: k.picks.filter((x) => x.id !== r.id), reached: [{ ...p, date: TODAY }, ...(k.reached ?? []).filter((x) => x.id !== r.id)] }) : f; };
/** The movements done for a reason since a day, with how many days. */
export function since(f: Facts, r: Reason, date: string | null): { id: string; days: number }[] { const n = new Map<string, number>(); for (const s of f.sessions) if (!date || s.date > date) for (const id of new Set(s.moves.map((m) => m.id))) if (mainFor(f, id)?.id === r.id) n.set(id, (n.get(id) ?? 0) + 1); return [...n].map(([id, days]) => ({ id, days })).sort((a, b) => b.days - a.days); }
/** "11 in October, 14 in December" */
const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const inMonth = (iso: string) => months[Number(iso.slice(5, 7)) - 1];
export function sayLine(f: Facts, r: Reason): string | null {
  const all = line(f, r), a = all[0], z = all.at(-1); if (!a || !z) return null;
  return a === z ? `${z.n} on ${shortDate(z.date)}` : inMonth(a.date) === inMonth(z.date) ? `${a.n} on ${shortDate(a.date)}, ${z.n} on ${shortDate(z.date)}` : `${a.n} in ${inMonth(a.date)}, ${z.n} in ${inMonth(z.date)}`;
}
/** The movements behind a reason that someone has really done, most often first, each with its first and latest heaviest set. */
export function behind(f: Facts, r: Reason) {
  const ids = [...new Set(f.sessions.flatMap((s) => s.moves.map((m) => m.id)))].filter((id) => mainFor(f, id)?.id === r.id), top = (sets: readonly SetGoal[]) => sets.reduce((a, b) => ((b.load ?? 0) > (a.load ?? 0) || ((b.load ?? 0) === (a.load ?? 0) && (b.reps ?? b.secs ?? 0) > (a.reps ?? a.secs ?? 0)) ? b : a));
  return ids.map((id) => { const times = timesDone(f, id); return { id, times: times.length, last: times[0].date, from: top(times[times.length - 1].sets), to: top(times[0].sets) }; }).sort((a, b) => b.times - a.times);
}
/** Everything logged for a reason, newest day first. */
export const logFor = (f: Facts, r: Reason) => f.sessions.map((s) => ({ session: s.id, date: s.date, name: s.name, moves: s.moves.filter((m) => mainFor(f, m.id)?.id === r.id) })).filter((x) => x.moves.length);

/* ---------------- short sessions ---------------- */

/** About five minutes that serve one reason, with nothing to set up. */
export function shortFor(f: Facts, r: Reason): { id: null; name: string; minutes: number; moves: PlannedMove[]; snack: true } | null {
  const easy = options(f, r).filter((m) => m.level <= 2 && m.gear.every((g) => g === 'chair' || g === 'wall' || g === 'step')).slice(0, 2); if (!easy.length) return null;
  const sets = easy.length > 1 ? 2 : 3;
  return { id: null, name: `Five minutes for ${r.about}`, minutes: 5, snack: true, moves: easy.map((m, i) => { const p = carryLoad(f, plannedFrom(m.id)); return { ...p, key: `go-${i}-${m.id}`, sets: Array.from({ length: sets }, () => ({ ...p.sets[0] })) }; }) };
}
export const weekStart = () => monday(TODAY);
export { lastTime, nameOf, nextWorkout };
