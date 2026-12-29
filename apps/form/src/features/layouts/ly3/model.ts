// What all ten layouts share: the questions, one sample person's answers, what they lead to, and the state. No layout keeps
// its own copy of a fact. Nothing here scores a body, names a condition or promises a result.
import type { MoveId, Posture } from './person/poses';

export type Side = 'left' | 'right';
export type CheckId = 'head' | 'shoulders' | 'weight' | 'knees';
export type Option = { id: string; /** On a button. */ label: string; /** As a finding. */ found: string; side?: Side; even?: boolean };
export type Check = { id: CheckId; view: 'front' | 'side'; name: string; ask: string; how: string; options: readonly [Option, Option, Option] };
export const other = (s: Side): Side => (s === 'left' ? 'right' : 'left');
export const cap = (t: string): string => t[0].toUpperCase() + t.slice(1);

export const CHECKS: readonly Check[] = [
  { id: 'shoulders', view: 'front', name: 'Shoulders', ask: 'Is one shoulder higher?', how: 'Face a mirror. Let both arms hang.', options: [
    { id: 'left', label: 'Left higher', found: 'Left shoulder a little higher', side: 'left' }, { id: 'even', label: 'About level', found: 'Shoulders about level', even: true }, { id: 'right', label: 'Right higher', found: 'Right shoulder a little higher', side: 'right' }] },
  { id: 'weight', view: 'front', name: 'Weight', ask: 'Which foot carries more?', how: 'Close your eyes for one breath and feel both feet.', options: [
    { id: 'left', label: 'More on the left', found: 'More weight on the left foot', side: 'left' }, { id: 'even', label: 'About even', found: 'Weight about even', even: true }, { id: 'right', label: 'More on the right', found: 'More weight on the right foot', side: 'right' }] },
  { id: 'knees', view: 'front', name: 'Knees', ask: 'Does a knee drift in?', how: 'Bend a little, as if to sit on a high stool.', options: [
    { id: 'left', label: 'Left drifts in', found: 'Left knee drifts in on a small bend', side: 'left' }, { id: 'even', label: 'Both stay put', found: 'Both knees stay over the toes', even: true }, { id: 'right', label: 'Right drifts in', found: 'Right knee drifts in on a small bend', side: 'right' }] },
  { id: 'head', view: 'side', name: 'Head', ask: 'Where does your head sit?', how: 'Stand with your back to a wall. Does your head rest on it easily?', options: [
    { id: 'over', label: 'Over my shoulders', found: 'Head over the shoulders', even: true }, { id: 'little', label: 'A little forward', found: 'Head a little forward' }, { id: 'more', label: 'Further forward', found: 'Head further forward' }] },
];
export const checkOf = (id: CheckId): Check => CHECKS.find((c) => c.id === id)!;
export type Answers = Partial<Record<CheckId, string>>;
export const UNSURE = 'unsure';
export const optionOf = (id: CheckId, a: Answers): Option | null => checkOf(id).options.find((o) => o.id === a[id]) ?? null;
/** What stood out, in the order of the check. */
export const findings = (a: Answers): { id: CheckId; option: Option }[] => CHECKS.flatMap((c) => { const o = optionOf(c.id, a); return o && !o.even ? [{ id: c.id, option: o }] : []; });
export const answered = (a: Answers): number => CHECKS.filter((c) => a[c.id]).length;

/** The 3D person standing the way someone says they stand. */
export function postureOf(a: Answers, only?: CheckId): Posture {
  const at = (id: CheckId) => (!only || only === id ? optionOf(id, a) : null), side = (s?: Side) => (s ? (s === 'left' ? 'L' as const : 'R' as const) : null), head = at('head')?.id;
  return { head: head === 'more' ? 0.8 : head === 'little' ? 0.38 : 0, higher: side(at('shoulders')?.side), lean: side(at('weight')?.side), drift: side(at('knees')?.side), bend: only === 'knees' ? 0.8 : at('knees')?.side ? 0.4 : 0 };
}
/** The same posture as a mirror shows it: your right is on the right of the picture. */
export const mirrored = (p: Posture): Posture => { const flip = (s?: 'L' | 'R' | null) => (s ? (s === 'L' ? 'R' as const : 'L' as const) : null); return { ...p, higher: flip(p.higher), lean: flip(p.lean), drift: flip(p.drift), markSide: flip(p.markSide) }; };

/* ---------------- one plain explanation ---------------- */
export type FocusId = 'hip' | 'back' | 'feet';
export type Focus = { id: FocusId; side: Side | null; /** The place, as a title. */ title: string; /** Two short sentences. */ why: string; /** Why this one. */ because: string; /** Muscles to mark on the person. */ marks: readonly string[]; moves: readonly MoveId[] };
export function focusOf(a: Answers, chosen: FocusId | null, hold: Hold = EMPTY): Focus {
  const knee = optionOf('knees', a)?.side, weight = optionOf('weight', a)?.side, held = hold.left !== null && hold.right !== null && Math.abs(hold.left - hold.right) >= 4 ? (hold.left < hold.right ? 'left' : 'right') : undefined;
  const side = knee ?? held ?? (weight ? other(weight) : undefined), upper = !!findings(a).find((f) => f.id === 'head' || f.id === 'shoulders'), id = chosen ?? (side ? 'hip' : upper ? 'back' : 'feet');
  if (id === 'hip') {
    const s = side ?? 'right', seen = [knee && 'the knee drifts in', held && 'one leg tires sooner', !!weight && other(weight) === s && 'you lean to the other leg'].filter(Boolean) as string[];
    return { id, side: s, title: `The side of your ${s} hip`, marks: ['gluteMed'], moves: ['side-leg', 'one-leg', 'small-bend'],
      why: `When you stand on your ${s} leg, a small muscle at the side of the hip keeps you level. If it joins in late, the knee can drift in and you lean the other way.`,
      because: seen.length ? `Chosen because ${seen.slice(0, 2).join(' and ')}.` : 'Useful for anyone who stands, walks or climbs stairs.' };
  }
  if (id === 'back') return { id, side: null, title: 'Between your shoulder blades', marks: ['trapMid', 'trapLower', 'rhomboids'], moves: ['blades', 'chin-back', 'heel-raise'],
    why: 'After a lot of sitting, the head drifts forward and the shoulders follow. Small muscles between the shoulder blades and in front of the neck can hold them back with less effort.', because: upper ? `Chosen because ${optionOf('head', a) && !optionOf('head', a)!.even ? 'your head sits forward' : 'one shoulder sits higher'}.` : 'Useful for anyone who sits for much of the day.' };
  return { id, side: null, title: 'Your feet and lower legs', marks: ['calves'], moves: ['heel-raise', 'one-leg', 'small-bend'],
    why: `${findings(a).length ? '' : 'Nothing stood out today. '}The small muscles of the feet and lower legs do quiet work with every step, so they are a good place to start.`, because: findings(a).length ? 'Useful for anyone who is on their feet a lot.' : 'Chosen because you stood evenly.' };
}
export const FOCUS_NAME: Record<FocusId, string> = { hip: 'Hips', back: 'Upper back and neck', feet: 'Feet and lower legs' };

/* ---------------- small exercises ---------------- */
export type Move = { id: MoveId; name: string; /** What it wakes up. */ wakes: string; dose: string; short: string; cue: string; feel: string; sided: boolean; seconds: number };
export const MOVES: Record<MoveId, Move> = {
  'side-leg': { id: 'side-leg', name: 'Side leg lift', wakes: 'Side of the hip', dose: '8 on each leg, bodyweight', short: '8 each', cue: 'Stand tall and lift one leg out. Keep your hips level.', feel: 'You should feel it in the hip you stand on.', sided: true, seconds: 60 },
  'one-leg': { id: 'one-leg', name: 'Stand on one leg', wakes: 'Hip, ankle and foot', dose: '20 seconds on each leg', short: '20 s each', cue: 'Keep a hand near a counter. Look at one spot.', feel: 'Small wobbles are the work.', sided: true, seconds: 50 },
  'small-bend': { id: 'small-bend', name: 'Small knee bend', wakes: 'Hip and thigh', dose: '8 slow, bodyweight', short: '8 slow', cue: 'Bend a little. Point each knee over its second toe.', feel: 'Both feet stay flat.', sided: false, seconds: 50 },
  'chin-back': { id: 'chin-back', name: 'Chin back', wakes: 'Front of the neck', dose: '8, held for a breath', short: '8 held', cue: 'Slide your chin straight back. Keep your eyes level.', feel: 'The back of your neck feels long.', sided: false, seconds: 50 },
  blades: { id: 'blades', name: 'Shoulder blades back', wakes: 'Between the shoulder blades', dose: '8, held for a breath', short: '8 held', cue: 'Turn your hands out and draw the shoulder blades back and down.', feel: 'Your neck stays soft.', sided: false, seconds: 50 },
  'heel-raise': { id: 'heel-raise', name: 'Slow heel raise', wakes: 'Calves and feet', dose: '10 slow, bodyweight', short: '10 slow', cue: 'Rise over the big toe. Take three counts to come down.', feel: 'Hold a counter if you like.', sided: false, seconds: 50 },
};
/** The side a one-sided exercise starts with, as the figure's own side. */
export const figureSide = (f: Focus): 'L' | 'R' => (f.side === 'left' ? 'L' : 'R');
/** Another exercise that is not in the list yet. */
export const spare = (picks: readonly MoveId[], f: Focus): MoveId => ([...f.moves, 'heel-raise', 'blades', 'chin-back', 'small-bend', 'one-leg', 'side-leg'] as MoveId[]).find((m) => !picks.includes(m)) ?? 'heel-raise';
export const minutes = (picks: readonly MoveId[]): number => Math.max(1, Math.round(picks.reduce((n, m) => n + MOVES[m].seconds, 0) / 60));

/* ---------------- where it goes ---------------- */
export type PlaceId = 'snack' | 'warmup' | 'kettle';
export const PLACES: Record<PlaceId, { name: string; line: string }> = {
  snack: { name: 'As a snack, now', line: 'Three minutes, where you are' },
  warmup: { name: 'Thursday’s warm-up', line: 'Before Strength at 5:30' },
  kettle: { name: 'While the kettle boils', line: 'One a day, no timer' },
};
export const TODAY = 'Tuesday, December 29', TODAY_SHORT = 'Dec 29';
export const WEEKS: readonly { weeks: number; day: string; short: string }[] = [{ weeks: 2, day: 'Tuesday, January 12', short: 'Jan 12' }, { weeks: 3, day: 'Tuesday, January 19', short: 'Jan 19' }, { weeks: 4, day: 'Tuesday, January 26', short: 'Jan 26' }];
export const weekOf = (weeks: number) => WEEKS.find((w) => w.weeks === weeks) ?? WEEKS[1];

/* ---------------- when to see someone ---------------- */
export const CARE = {
  title: 'When to see someone',
  now: 'Call 911 for sudden weakness or numbness on one side, a drooping face or trouble speaking.',
  soon: 'See a doctor or physical therapist if a difference is new, came after a fall, or comes with pain that stays, numbness, or a knee or hip that gives way.',
  limit: 'This check only shows how you stand today. It can’t tell you what causes pain.',
} as const;
export const HURTS = 'Stop this one. If it hurts again another day, let a doctor or physical therapist look.';
export const COMMON = 'Almost nobody stands perfectly even. We look for what changes, not for a perfect line.';

/* ---------------- state ---------------- */
export type Hold = { left: number | null; right: number | null };
const EMPTY: Hold = { left: null, right: null };
/** Seconds on the left leg, then on the right. */
const held = (left: number, right: number): Hold => ({ left, right });
export type Core = { answers: Answers; hold: Hold; focus: FocusId | null; picks: readonly MoveId[] | null; place: PlaceId | null; weeks: number; done: readonly MoveId[]; sore: readonly MoveId[]; /** The first check, once someone checks again. */ before: { answers: Answers; hold: Hold } | null };
export type State = Core & { undo: { text: string; at: string; back: Core } | null };
export const SAMPLE: Answers = { shoulders: 'right', weight: 'left', knees: 'right', head: 'little' };
export const SAMPLE_HOLD = held(14, 6);
/** The same person three weeks on: two things changed, two did not. */
export const LATER: Answers = { shoulders: 'right', weight: 'even', knees: 'even', head: 'little' };
export const LATER_HOLD = held(15, 11);

export const start = (): State => ({ answers: {}, hold: EMPTY, focus: null, picks: null, place: null, weeks: 3, done: [], sore: [], before: null, undo: null });
export type StateName = 'check' | 'noticed' | 'why' | 'small' | 'doing' | 'saved' | 'again';
export const STATES: readonly StateName[] = ['check', 'noticed', 'why', 'small', 'doing', 'saved', 'again'];
export const nameOf = (raw: string): StateName => (STATES.includes(raw as StateName) ? raw as StateName : 'check');
export function open(name: StateName): State {
  if (name === 'check') return start();
  const base = { ...start(), answers: SAMPLE, hold: SAMPLE_HOLD };
  if (name === 'saved') return { ...base, place: 'warmup' };
  if (name === 'again') return { ...base, place: 'warmup', before: { answers: SAMPLE, hold: SAMPLE_HOLD }, answers: LATER, hold: LATER_HOLD };
  return name === 'doing' ? { ...base, place: 'snack' } : base;
}

export type Action =
  | { type: 'answer'; id: CheckId; value: string | null } | { type: 'hold'; side: Side; seconds: number | null } | { type: 'focus'; id: FocusId } | { type: 'swap'; move: MoveId } | { type: 'drop'; move: MoveId } | { type: 'place'; place: PlaceId | null }
  | { type: 'weeks'; weeks: number } | { type: 'done'; move: MoveId } | { type: 'sore'; move: MoveId } | { type: 'again' } | { type: 'over' } | { type: 'undo' } | { type: 'quiet' };
export const focusIn = (s: Core): Focus => focusOf(s.answers, s.focus, s.hold);
export const picksIn = (s: Core): readonly MoveId[] => s.picks ?? focusIn(s).moves;

export function reduce(s: State, a: Action): State {
  const { undo: last, ...core } = s, say = (text: string, at: string, next: Partial<Core>): State => ({ ...core, ...next, undo: { text, at, back: core } });
  switch (a.type) {
    case 'answer': {
      const answers = { ...s.answers }; if (a.value === null) delete answers[a.id]; else answers[a.id] = a.value;
      const was = optionOf(a.id, s.answers), now = checkOf(a.id).options.find((o) => o.id === a.value);
      // An answer that replaces another one can be taken back; the small exercises follow it unless someone chose their own.
      return s.answers[a.id] !== undefined && s.answers[a.id] !== a.value ? say(now ? `Changed to “${now.label.toLowerCase()}”.` : was ? `Took back “${was.label.toLowerCase()}”.` : 'Taken back.', a.id, { answers }) : { ...core, answers, undo: null };
    }
    case 'hold': return { ...core, hold: { ...s.hold, [a.side]: a.seconds }, undo: null };
    case 'focus': return say(`Now for ${FOCUS_NAME[a.id].toLowerCase()}.`, 'focus', { focus: a.id, picks: null });
    case 'swap': { const picks = picksIn(s), next = spare(picks, focusIn(s)); return say(`${MOVES[next].name} instead of ${MOVES[a.move].name.toLowerCase()}.`, next, { picks: picks.map((m) => (m === a.move ? next : m)) }); }
    case 'drop': { const picks = picksIn(s); return picks.length <= 1 ? s : say(`Left out ${MOVES[a.move].name.toLowerCase()}.`, 'picks', { picks: picks.filter((m) => m !== a.move) }); }
    case 'place': return a.place === s.place ? s : s.place ? say(a.place ? `Moved to ${PLACES[a.place].name.toLowerCase()}.` : 'Taken out of your plan.', 'place', { place: a.place }) : { ...core, place: a.place, undo: null };
    case 'weeks': return a.weeks === s.weeks ? s : say(`Next check ${weekOf(a.weeks).day}.`, 'weeks', { weeks: a.weeks });
    case 'done': return { ...core, done: s.done.includes(a.move) ? s.done : [...s.done, a.move], undo: null };
    case 'sore': return say(`${MOVES[a.move].name} left out.`, 'sore', { sore: [...s.sore, a.move], picks: picksIn(s).length > 1 ? picksIn(s).filter((m) => m !== a.move) : picksIn(s) });
    case 'again': return { ...start(), place: s.place, weeks: s.weeks, focus: s.focus, picks: s.picks, before: { answers: s.answers, hold: s.hold } };
    case 'over': return Object.keys(s.answers).length ? say('Started again.', 'over', { ...start(), before: s.before }) : { ...start(), before: s.before };
    case 'undo': return last ? { ...last.back, undo: null } : s;
    case 'quiet': return { ...core, undo: null };
  }
}

/** What is different from last time, in plain words. */
export function compare(s: Core): { id: CheckId; name: string; then: string; now: string; same: boolean }[] {
  return s.before ? CHECKS.flatMap((c) => { const was = optionOf(c.id, s.before!.answers), now = optionOf(c.id, s.answers); return was && now ? [{ id: c.id, name: c.name, then: was.found, now: now.found, same: was.id === now.id }] : []; }) : [];
}
export function changeLine(s: Core): string {
  const all = compare(s), changed = all.filter((x) => !x.same).length;
  return !all.length ? 'Your next check will sit beside this one.' : !changed ? 'About the same as last time. That is common after a few weeks.' : `${changed === 1 ? 'One thing looks' : `${['', '', 'Two', 'Three', 'Four'][changed]} things look`} different from last time. The rest is about the same.`;
}
/** What the two counts say, without calling a side good or bad. */
export function heldLine(h: Hold): string {
  if (h.left === null || h.right === null) return 'No count today, and that’s fine';
  const more = h.left - h.right, by = Math.abs(more);
  return by < 2 ? 'About the same on both legs' : `You held ${by} seconds longer on your ${more > 0 ? 'left' : 'right'} leg`;
}
/** The leg that gained most since last time, or nothing when neither did. */
export function gained(s: Core): string | null {
  const was = s.before?.hold, now = s.hold; if (!was) return null;
  const best = (['left', 'right'] as const).map((side) => ({ side, by: was[side] === null || now[side] === null ? 0 : now[side]! - was[side]! })).sort((a, b) => b.by - a.by)[0];
  return best.by >= 2 ? `Your ${best.side} leg holds ${best.by} seconds longer` : null;
}
/** What a screen reader hears for the person. */
export function describe(a: Answers): string { const f = findings(a); return f.length ? `3D person standing the way you said: ${f.map((x) => x.option.found.toLowerCase()).join(', ')}.` : '3D person standing evenly.'; }
export const describeMove = (m: MoveId): string => `3D person doing: ${MOVES[m].name.toLowerCase()}. ${MOVES[m].cue}`;
/** The note someone can take along. */
export function note(s: Core): string {
  const f = findings(s.answers), hold = s.hold.left !== null && s.hold.right !== null ? `On one leg: left ${s.hold.left} seconds, right ${s.hold.right} seconds.\n` : '';
  return `How I stand, ${TODAY}\n${(f.length ? f.map((x) => x.option.found) : ['Nothing stood out']).join('.\n')}.\n${hold}What I am trying: ${picksIn(s).map((m) => MOVES[m].name.toLowerCase()).join(', ')}.\nI noticed these myself. This is not a diagnosis.`;
}
