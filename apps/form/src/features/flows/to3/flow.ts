// The next best thing: what Form suggests today, why, and how the suggestion changes when someone says it doesn't fit.
// Pure rules with invented sample data. Nothing here draws, stores or sends anything.
//
// The steps: 1. Today names one workout, its reason and what is in it. 2. "Not this" asks why; one tap gives a better one.
// 3. Start, log sets, leave whenever. 4. An unfinished workout comes back first. 5. Finish, or rest.
import type { MoveId } from '../../../variants/d/moves';

export type Area = 'knee' | 'hip' | 'back' | 'shoulder' | 'wrist';
export type Half = 'legs' | 'upper';
/** What someone has said about today. Each one is remembered until it is taken back. */
export type Answers = Readonly<{ long?: boolean; tired?: boolean; home?: boolean; /** Trained recently enough to leave alone. */ did?: Half | 'both'; sore?: Area }>;
export type AnswerKey = keyof Answers;

export type Logged = Readonly<{ reps: number; weight: number }>;
export type Item = Readonly<{ move: MoveId; name: string; sets: number; reps: number; /** Pounds. 0 is bodyweight. */ weight: number; /** `lb each hand` for dumbbells. */ each: boolean; logged: readonly Logged[] }>;
export type Plan = Readonly<{ title: string; items: readonly Item[]; reason: string }>;

const item = (move: MoveId, name: string, sets: number, reps: number, weight: number, each = false): Item => ({ move, name, sets, reps, weight, each, logged: [] });
const LEGS: readonly Item[] = [
  item('back-squat', 'Back squat', 3, 8, 95), item('romanian-deadlift', 'Romanian deadlift', 3, 8, 75),
  item('reverse-lunge', 'Reverse lunge', 2, 10, 10, true), item('calf-raise', 'Calf raise', 3, 12, 15, true),
];
const UPPER: readonly Item[] = [
  item('bench-press', 'Bench press', 3, 8, 75), item('bent-over-row', 'Bent-over row', 3, 10, 65),
  item('overhead-press', 'Overhead press', 2, 8, 45), item('biceps-curl', 'Biceps curl', 2, 12, 10, true),
];
const PUSH_UP = item('push-up', 'Push-up', 3, 8, 0);
const LOWER_BODY: readonly MoveId[] = ['back-squat', 'romanian-deadlift', 'reverse-lunge', 'calf-raise'];
/** These work with nothing in the hands. */
const BODYWEIGHT: readonly MoveId[] = ['push-up', 'reverse-lunge', 'calf-raise'];

/** What each sore spot leaves out. */
const AVOID: Record<Area, readonly MoveId[]> = {
  knee: ['back-squat', 'reverse-lunge'],
  hip: ['back-squat', 'reverse-lunge', 'romanian-deadlift'],
  back: ['back-squat', 'romanian-deadlift', 'bent-over-row', 'overhead-press', 'push-up'],
  shoulder: ['back-squat', 'bench-press', 'bent-over-row', 'overhead-press', 'push-up', 'biceps-curl'],
  wrist: ['back-squat', 'romanian-deadlift', 'bench-press', 'bent-over-row', 'overhead-press', 'push-up', 'biceps-curl'],
};
const AREA: Record<Area, string> = { knee: 'knee', hip: 'hip', back: 'lower back', shoulder: 'shoulder', wrist: 'elbow or wrist' };
export const AREAS: readonly { id: Area; label: string }[] = [
  { id: 'knee', label: 'Knee' }, { id: 'hip', label: 'Hip' }, { id: 'back', label: 'Lower back' }, { id: 'shoulder', label: 'Shoulder' }, { id: 'wrist', label: 'Elbow or wrist' },
];
const LEFT_OUT: Record<Area, string> = {
  knee: 'No squats or lunges, to go easy on your knee.', hip: 'No squats, lunges or hip work, to go easy on your hip.',
  back: 'Nothing that bends you forward or loads your back.', shoulder: 'No pressing or pulling, to go easy on your shoulder.',
  wrist: 'Nothing to hold, to go easy on your elbow or wrist.',
};

const doneSets = (i: Item) => i.logged.length;
const leftSets = (i: Item) => Math.max(0, i.sets - doneSets(i));
export const setsIn = (items: readonly Item[]) => items.reduce((n, i) => n + i.sets, 0);
export const setsDone = (items: readonly Item[]) => items.reduce((n, i) => n + doneSets(i), 0);
export const setsLeft = (items: readonly Item[]) => items.reduce((n, i) => n + leftSets(i), 0);
/** About three minutes for a set and its rest, to the nearest five. */
export const minutes = (items: readonly Item[]) => Math.max(5, Math.round((setsLeft(items) * 3 + 1) / 5) * 5);
export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
export const load = (i: Pick<Item, 'weight' | 'each'>, weight = i.weight) => (weight ? `${weight} lb${i.each ? ' each hand' : ''}` : 'bodyweight');
/** A name in the middle of a sentence. */
export const inline = (name: string) => (name.startsWith('Romanian') ? name : name[0].toLowerCase() + name.slice(1));
export const listed = (names: readonly string[]) => {
  const words = names.map((n, i) => (i ? inline(n) : n));
  return words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}`;
};

/** Bodyweight where nothing is to hand, a third lighter when tired (one set fewer without weights), and when short of time the first two movements, or one of two. */
function fit(items: readonly Item[], a: Answers): Item[] {
  const avoid = a.sore ? AVOID[a.sore] : [];
  let next = items.filter((i) => !avoid.includes(i.move));
  if (a.home || a.sore === 'wrist') next = next.filter((i) => BODYWEIGHT.includes(i.move)).map((i) => ({ ...i, weight: 0, each: false }));
  if (a.tired) next = next.map((i) => (i.weight ? { ...i, weight: Math.max(5, Math.round((i.weight * 0.68) / 5) * 5) } : { ...i, sets: Math.max(doneSets(i), i.sets - 1, 1) }));
  if (a.long) next = next.length === 1 ? next.map((i) => ({ ...i, sets: Math.max(doneSets(i), i.sets - 1, 1) })) : next.slice(0, Math.min(2, next.length - 1));
  return next;
}

function named(items: readonly Item[]): string {
  if (items.length === 1) return `${items[0].name}s`.replace('presss', 'presses');
  const low = items.filter((i) => LOWER_BODY.includes(i.move)).length;
  return low === items.length ? 'Legs and hips' : low === 0 ? 'Upper body' : 'Full body';
}

const easier = (items: readonly Item[]) => (items.some((i) => i.weight) ? 'About a third less weight than usual.' : 'One set fewer of each.');
const REASON = 'You last trained legs on Thursday. Sunday was upper body.';
function reasonFor(a: Answers, items: readonly Item[]): string {
  const said: string[] = [];
  if (a.sore) said.push(LEFT_OUT[a.sore]);
  if (a.did) said.push(`Gives your ${a.did === 'legs' ? 'legs' : 'upper body'} a rest.`);
  if (a.home) said.push('No equipment needed.');
  if (a.tired) said.push(easier(items));
  if (a.long) said.push(items.length > 1 ? 'Just the first two movements.' : 'One movement, then you’re done.');
  return said.length ? said.join(' ') : REASON;
}

/** Today's best suggestion for what has been said so far, or null when a day off is the honest answer. */
export function suggest(a: Answers): Plan | null {
  const usual = { ...a, long: false, tired: false };
  const legs = a.did === 'legs' || a.did === 'both' ? [] : fit(LEGS, usual), upper = a.did === 'upper' || a.did === 'both' ? [] : fit(a.home ? [PUSH_UP] : UPPER, usual);
  const pool = a.home ? [...legs.slice(0, 1), ...upper, ...legs.slice(1)] : !a.sore ? (legs.length ? legs : upper) : legs.length > 2 ? legs : upper.length > 2 ? upper : [...upper.slice(0, 1), ...legs, ...upper.slice(1)];
  const items = fit(pool, a);
  return items.length ? { title: named(items), items, reason: reasonFor(a, items) } : null;
}

/** Which half of the body a workout is for, or both. */
export const halfOf = (title: string): Half | 'both' => (title === 'Legs and hips' ? 'legs' : title === 'Upper body' || title === 'Push-ups' ? 'upper' : 'both');

/** What is left of an unfinished workout, changed for what has been said. Finished sets always stay. Null when nothing left fits. */
export function carryOn(session: Session, a: Answers): readonly Item[] | null {
  const open = session.items.filter((i) => leftSets(i) > 0), kept = fit(open, a.long ? { ...a, long: false } : a);
  const next = a.long ? kept.slice(0, 1) : kept;
  if (!next.length || !setsLeft(next)) return null;
  const changed = new Map(next.map((i) => [i.move, i]));
  return session.items.flatMap((i) => (leftSets(i) === 0 ? [i] : changed.has(i.move) ? [changed.get(i.move)!] : i.logged.length ? [{ ...i, sets: i.logged.length }] : []));
}

export type Session = Readonly<{ title: string; items: readonly Item[]; at: number; /** When it was left, in words. Null while it is open. */ stopped: string | null }>;
export type Finished = Readonly<{ title: string; items: readonly Item[]; early: boolean }>;
export type Screen = 'today' | 'workout' | 'done' | 'rest';
type Facts = Readonly<{
  screen: Screen; answers: Answers; session: Session | null; /** Chose something else while a workout is unfinished. */ aside: boolean; finished: Finished | null;
  /** What just changed, in words, shown where it changed with Undo beside it. */ note: string | null;
}>;
export type State = Facts & Readonly<{ past: readonly Facts[]; /** The why panel, and its second question. */ ask: 'closed' | 'why' | 'where'; lost: boolean }>;

export type Action =
  | { type: 'ask'; ask: State['ask'] } | { type: 'say'; answers: Answers; note: string } | { type: 'words'; text: string } | { type: 'full' } | { type: 'over' } | { type: 'rest' }
  | { type: 'start' } | { type: 'carryOn' } | { type: 'aside' } | { type: 'finishHere' }
  | { type: 'log'; reps: number; weight: number } | { type: 'fix'; set: number; reps: number; weight: number } | { type: 'skip' } | { type: 'leave' } | { type: 'more' } | { type: 'undo' };

export const FRESH: State = { screen: 'today', answers: {}, session: null, aside: false, finished: null, note: null, past: [], ask: 'closed', lost: false };

const facts = ({ screen, answers, session, aside, finished, note }: State): Facts => ({ screen, answers, session, aside, finished, note });
const change = (s: State, next: Partial<Facts>): State => ({ ...s, ...next, past: [...s.past, facts(s)].slice(-40), ask: 'closed', lost: false });
/** Moves somewhere without anything to undo there. */
const go = (s: State, next: Partial<Facts>): State => ({ ...s, note: null, ...next, past: [], ask: 'closed', lost: false });

/** Whether today opens on the unfinished workout. */
export const resuming = (s: State): boolean => !!s.session?.stopped && !s.aside;
/** The workout on offer: the rest of the unfinished one, or today's suggestion. */
export function offered(s: State): Plan | null {
  if (!resuming(s) || !s.session) return suggest(s.answers);
  const items = carryOn(s.session, s.answers); if (!items) return null;
  const done = setsDone(s.session.items), a = s.answers;
  const reason = Object.values(a).some(Boolean) ? resumeReason(a, items) : `You stopped ${s.session.stopped}, ${plural(done, 'set')} in.`;
  return { title: s.session.title, items, reason };
}
function resumeReason(a: Answers, items: readonly Item[]): string {
  const said: string[] = [];
  if (a.sore) said.push(LEFT_OUT[a.sore]); if (a.home) said.push('No equipment needed.'); if (a.tired) said.push(easier(items));
  if (a.long) said.push(`Only the ${inline(nextItem(items)?.name ?? 'next one')}, then you’re done.`);
  return said.join(' ');
}
export const nextItem = (items: readonly Item[]): Item | undefined => items.find((i) => leftSets(i) > 0);

/** Understands the few things the buttons already cover. Anything else is answered honestly with the buttons. */
export function understand(text: string): { answers: Answers; rest: boolean } | null {
  const t = text.toLowerCase(), has = (r: RegExp) => r.test(t), a: { -readonly [K in AnswerKey]?: Answers[K] } = {};
  const sore: [Area, RegExp][] = [['knee', /knee/], ['hip', /\bhips?\b|groin/], ['back', /\bback (is|hurts|aches|feels|pain)|(lower|my|bad|sore|stiff) back/], ['shoulder', /shoulder|neck/], ['wrist', /wrist|elbow|\bhands?\b/]];
  for (const [area, words] of sore) if (has(words)) { a.sore = area; break; }
  if (has(/tired|exhaust|slept|sleep|low energy|worn out|lighter|too (hard|heavy)|easier/)) a.tired = true;
  if (has(/minutes?|\bmins?\b|\btime\b|busy|rush|quick|short|too long|hour/)) a.long = true;
  if (has(/\bhome\b|hotel|travel|away|no (gym|equipment|weights)|not at the gym|gym is|outside/)) a.home = true;
  if (has(/already|yesterday|just did|just trained|did (this|legs|it)|again/)) a.did = has(/upper|chest|arms|bench/) ? 'upper' : 'legs';
  const rest = has(/\brest\b|day off|\bskip\b|\bill\b|\bsick\b|fever|\bcold\b|not today/);
  return rest || Object.keys(a).length ? { answers: a, rest } : null;
}

function withItem(session: Session, at: number, next: Item): Session { return { ...session, items: session.items.map((i, k) => (k === at ? next : i)) }; }
const firstOpen = (items: readonly Item[]) => Math.max(0, items.findIndex((i) => leftSets(i) > 0));

export function reduce(s: State, a: Action): State {
  switch (a.type) {
    case 'ask': return { ...s, ask: a.ask, lost: false };
    case 'say': return change(s, { answers: { ...s.answers, ...a.answers }, note: a.note, aside: resuming(s) && s.session && !carryOn(s.session, { ...s.answers, ...a.answers }) ? true : s.aside });
    case 'words': {
      const heard = understand(a.text);
      if (!heard) return { ...s, ask: 'why', lost: true };
      if (heard.rest) return reduce(s, { type: 'rest' });
      return reduce(s, { type: 'say', answers: heard.answers, note: 'Changed for what you told us.' });
    }
    case 'full': return change(s, { answers: { ...s.answers, long: false, tired: false }, note: 'Back to the full version.' });
    case 'over': return change(s, { answers: {}, note: 'Back to the first suggestion.' });
    case 'rest': return change(s, { screen: 'rest', note: null });
    case 'start': {
      const plan = offered(s); if (!plan) return s;
      return go(s, { screen: 'workout', session: { title: plan.title, items: plan.items, at: firstOpen(plan.items), stopped: null }, aside: false });
    }
    case 'carryOn': return change(s, { aside: false, answers: {}, note: null });
    case 'aside': return change(s, { aside: true, answers: s.session ? { did: halfOf(s.session.title) } : {}, note: 'The unfinished one is kept below.' });
    case 'finishHere': return s.session ? change(s, { screen: 'done', finished: { title: s.session.title, items: s.session.items, early: true }, session: null, aside: false, answers: {}, note: null }) : s;
    case 'log': {
      const now = s.session; if (!now) return s;
      const was = now.items[now.at], next = { ...was, weight: a.weight, logged: [...was.logged, { reps: a.reps, weight: a.weight }] };
      const after = withItem(now, now.at, next);
      if (!setsLeft(after.items)) return change(s, { screen: 'done', session: null, answers: {}, finished: { title: now.title, items: after.items, early: false }, note: null });
      const over = !leftSets(next), at = over ? firstOpen(after.items) : now.at;
      return change(s, { session: { ...after, at }, note: over ? `${was.name} done, ${plural(next.logged.length, 'set')}.` : `Set ${next.logged.length} logged.` });
    }
    case 'fix': {
      const now = s.session; if (!now) return s; const was = now.items[now.at];
      return change(s, { session: withItem(now, now.at, { ...was, logged: was.logged.map((l, k) => (k === a.set ? { reps: a.reps, weight: a.weight } : l)) }), note: `Set ${a.set + 1} changed.` });
    }
    case 'skip': {
      const now = s.session; if (!now) return s; const was = now.items[now.at];
      const items = now.items.flatMap((i, k) => (k !== now.at ? [i] : was.logged.length ? [{ ...was, sets: was.logged.length }] : []));
      if (!setsLeft(items)) return setsDone(items) ? change(s, { screen: 'done', session: null, answers: {}, finished: { title: now.title, items, early: true }, note: null }) : change(s, { screen: 'today', session: null, note: null });
      return change(s, { session: { ...now, items, at: firstOpen(items) }, note: `${was.name} skipped.` });
    }
    // Nothing logged leaves nothing behind. Otherwise the workout waits, and comes first next time.
    case 'leave': return s.session && setsDone(s.session.items) ? go(s, { screen: 'today', session: { ...s.session, stopped: 'just now' }, answers: {}, aside: false }) : go(s, { screen: 'today', session: null });
    case 'more': return go(s, { screen: 'today', finished: null, answers: s.finished ? { did: halfOf(s.finished.title) } : {} });
    case 'undo': { const last = s.past[s.past.length - 1]; return last ? { ...s, ...last, past: s.past.slice(0, -1), ask: 'closed', lost: false } : s; }
  }
}

export type Choice = Readonly<{ id: string; label: string; detail: string; action: Action }>;
/** Two honest alternatives: what each one is, and what it leaves out. */
export function alternatives(s: State): readonly Choice[] {
  if (resuming(s) && s.session) {
    const done = setsDone(s.session.items);
    return [
      { id: 'finish', label: 'Finish here', detail: `Saves the ${plural(done, 'set')} you did.`, action: { type: 'finishHere' } },
      { id: 'aside', label: 'Something else today', detail: 'This one waits for you.', action: { type: 'aside' } },
    ];
  }
  const a = s.answers, plan = suggest(a), list: Choice[] = [];
  if (s.session?.stopped) {
    const left = setsLeft(s.session.items);
    list.push({ id: 'resume', label: `Carry on with ${inline(s.session.title)}`, detail: `${plural(left, 'set')} left, about ${minutes(s.session.items)} minutes.`, action: { type: 'carryOn' } });
  }
  if (!plan) return list;
  const time = (next: Answers) => { const p = suggest(next); return p ? minutes(p.items) : 0; };
  if (a.long || a.tired) {
    const full = suggest({ ...a, long: false, tired: false })!;
    list.push({ id: 'full', label: `The full version, ${minutes(full.items)} minutes`, detail: a.long ? `${full.items.length > 1 ? full.items.length === 2 ? 'Both movements' : `All ${full.items.length} movements` : 'Every set'}${a.tired ? ' at your usual weight' : ''}.` : 'Every set at your usual weight.', action: { type: 'full' } });
  }
  if (!a.tired) list.push({ id: 'lighter', label: `Lighter, ${time({ ...a, tired: true })} minutes`, detail: plan.items.some((i) => i.weight) ? 'Same movements, a third less weight.' : 'Same movements, one set fewer.', action: { type: 'say', answers: { tired: true }, note: 'Made lighter.' } });
  if (!a.long && plan.items.length > 1) list.push({ id: 'shorter', label: `Shorter, ${time({ ...a, long: true })} minutes`, detail: `${listed((suggest({ ...a, long: true })?.items ?? []).map((i) => i.name))} only.`, action: { type: 'say', answers: { long: true }, note: 'Made shorter.' } });
  list.push({ id: 'rest', label: 'Rest today', detail: `${plan.title} waits until tomorrow.`, action: { type: 'rest' } });
  return list.slice(0, 2);
}

/** What could be in the way. One tap each; only a sore spot needs a second. Answers already given are left out. */
export function reasons(s: State): readonly { id: string; label: string; action: Action }[] {
  const a = s.answers, back = resuming(s), half = halfOf(offered(s)?.title ?? ''), all: ({ id: string; label: string; action: Action } | false | undefined)[] = [
    !a.long && { id: 'long', label: 'Too long', action: { type: 'say', answers: { long: true }, note: 'Made shorter.' } },
    !a.tired && { id: 'tired', label: 'Tired today', action: { type: 'say', answers: { tired: true }, note: 'Made lighter.' } },
    !a.sore && { id: 'sore', label: 'Something’s sore', action: { type: 'ask', ask: 'where' } },
    !a.home && { id: 'home', label: 'Not at the gym', action: { type: 'say', answers: { home: true }, note: 'Changed to no equipment.' } },
    half !== 'both' && !back && { id: 'did', label: `Just trained ${half === 'legs' ? 'legs' : 'upper body'}`, action: { type: 'say', answers: { did: a.did && a.did !== half ? 'both' : half }, note: `Changed to leave your ${half === 'legs' ? 'legs' : 'upper body'} alone.` } },
    { id: 'rest', label: 'I’d rather rest', action: { type: 'rest' } },
  ];
  return all.filter((x): x is { id: string; label: string; action: Action } => !!x);
}
export const soreAction = (area: Area): Action => ({ type: 'say', answers: { sore: area }, note: `Changed for your ${AREA[area]}.` });

/** Every main state opens directly from the address. */
export const STATES = ['today', 'notthis', 'sore', 'shorter', 'lighter', 'home', 'nofit', 'unfinished', 'unfinished-notthis', 'workout', 'done', 'rest'] as const;
export type StateName = (typeof STATES)[number];
const run = (from: State, ...actions: Action[]) => actions.reduce(reduce, from);
export function opening(name: string): State {
  const log = (reps: number, weight: number): Action => ({ type: 'log', reps, weight });
  const partWay = run(FRESH, { type: 'start' }, log(8, 95), log(8, 95), log(7, 95), log(8, 75)), waiting = run(partWay, { type: 'leave' });
  const unfinished: State = { ...waiting, session: waiting.session && { ...waiting.session, stopped: 'yesterday evening' } };
  switch (name as StateName) {
    case 'notthis': return run(FRESH, { type: 'ask', ask: 'why' });
    case 'sore': return run(FRESH, soreAction('knee'));
    case 'shorter': return run(FRESH, { type: 'say', answers: { long: true }, note: 'Made shorter.' });
    case 'lighter': return run(FRESH, { type: 'say', answers: { tired: true }, note: 'Made lighter.' });
    case 'home': return run(FRESH, { type: 'say', answers: { home: true }, note: 'Changed to no equipment.' });
    case 'nofit': return run(FRESH, { type: 'say', answers: { did: 'legs' }, note: 'Changed to leave your legs alone.' }, soreAction('shoulder'));
    case 'unfinished': return unfinished;
    case 'unfinished-notthis': return run(unfinished, { type: 'ask', ask: 'why' });
    case 'workout': return partWay;
    case 'done': return run(partWay, log(8, 75), log(8, 75), log(10, 10), log(10, 10), log(12, 15), log(12, 15), log(12, 15));
    case 'rest': return run(FRESH, { type: 'rest' });
    default: return FRESH;
  }
}
