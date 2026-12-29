// The one state and the one set of sample data behind all ten layouts of "Straight into the workout, cues first".
// Every name and number is invented. Nothing is sent or kept.
export type MoveId = 'back-squat' | 'bent-over-row' | 'push-up' | 'calf-raise' | 'reverse-lunge' | 'lateral-raise';
/** The part of the body a cue is about. */
export type Place = 'shoulders' | 'elbows' | 'hands' | 'hips' | 'knees' | 'feet';
export type Cue = { id: string; /** A whole sentence to carry into the set. */ lead: string; /** The same in a few words, to read from further away. */ short: string; /** What it feels like. */ more: string; place: Place; /** The moment of the rep where it matters, 0 to 1. */ at: number };
export type Move = { id: MoveId; name: string; sets: number; reps: number; /** Pounds, or null for bodyweight. */ load: number | null; step: number; inEachHand?: boolean; minutes: number; setup: string; cues: readonly Cue[] };
const cue = (id: string, lead: string, short: string, more: string, place: Place, at: number): Cue => ({ id, lead, short, more, place, at });

export const MOVES: Record<MoveId, Move> = {
  'back-squat': { id: 'back-squat', name: 'Back squat', sets: 3, reps: 8, load: 95, step: 5, minutes: 10, setup: 'Rest the bar across your upper back, with your feet a little wider than your hips.', cues: [
    cue('sq-foot', 'Keep your whole foot on the floor.', 'Whole foot down', 'Feel your heel, your big toe and your little toe press down together.', 'feet', 0.5),
    cue('sq-knee', 'Let your knees follow your toes.', 'Knees follow toes', 'As you sit down, they travel forward and slightly out.', 'knees', 0.42),
    cue('sq-bar', 'Keep the bar above the middle of your feet.', 'Bar over mid-foot', 'If your weight moves to your toes, sit back a little.', 'shoulders', 0.3)] },
  'bent-over-row': { id: 'bent-over-row', name: 'Bent-over row', sets: 3, reps: 10, load: 65, step: 5, minutes: 9, setup: 'Hold the bar at your thighs, then lean forward from your hips.', cues: [
    cue('row-back', 'Hold your back at one angle.', 'Back stays still', 'Only your arms move. Your chest neither rises nor drops.', 'hips', 0.1),
    cue('row-bar', 'Bring the bar to your belly.', 'Bar to your belly', 'Your elbows pass close to your ribs.', 'hands', 0.48),
    cue('row-elbow', 'Let your elbows lead.', 'Elbows lead', 'Then draw your shoulder blades together for a moment.', 'elbows', 0.4)] },
  'push-up': { id: 'push-up', name: 'Push-up', sets: 2, reps: 8, load: null, step: 0, minutes: 6, setup: 'Set your hands under your shoulders and step your feet back.', cues: [
    cue('pu-line', 'Stay in one line from head to heels.', 'One long line', 'Tighten your legs and your middle before you lower.', 'hips', 0.2),
    cue('pu-elbow', 'Let your elbows angle back.', 'Elbows angle back', 'About halfway between your ribs and straight out.', 'elbows', 0.52)] },
  'calf-raise': { id: 'calf-raise', name: 'Calf raise', sets: 2, reps: 12, load: 15, step: 5, inEachHand: true, minutes: 5, setup: 'Stand tall with a dumbbell in each hand.', cues: [
    cue('calf-top', 'Pause for a moment at the top.', 'Pause at the top', 'Rise over your big toe and the one beside it, then wait.', 'feet', 0.42),
    cue('calf-low', 'Lower until your heels touch.', 'Heels all the way down', 'Come down slowly, and all the way, before the next one.', 'feet', 0.86)] },
  'reverse-lunge': { id: 'reverse-lunge', name: 'Reverse lunge', sets: 2, reps: 8, load: 10, step: 5, inEachHand: true, minutes: 7, setup: 'Stand tall with a dumbbell in each hand and room behind you.', cues: [
    cue('lunge-down', 'Go straight down between your feet.', 'Straight down', 'Your back knee stops just above the floor.', 'hips', 0.52),
    cue('lunge-foot', 'Keep your front foot flat.', 'Front foot flat', 'Push through all of it to stand up again.', 'feet', 0.5)] },
  'lateral-raise': { id: 'lateral-raise', name: 'Lateral raise', sets: 2, reps: 10, load: 5, step: 1, inEachHand: true, minutes: 5, setup: 'Stand tall with a light dumbbell in each hand.', cues: [
    cue('lat-height', 'Stop at the height of your shoulders.', 'Stop at the shoulder', 'Your shoulders stay away from your ears.', 'hands', 0.42),
    cue('lat-front', 'Raise your arms a little in front of you.', 'A little in front', 'Not straight out to the side.', 'elbows', 0.36)] },
};

export type PlanId = 'full' | 'short' | 'nobar';
export type Plan = { id: PlanId; name: string; moves: readonly MoveId[]; /** How it reads as a choice. */ choice: string };
export const PLANS: Record<PlanId, Plan> = {
  full: { id: 'full', name: 'Legs and back', moves: ['back-squat', 'bent-over-row', 'push-up', 'calf-raise'], choice: 'The whole workout' },
  short: { id: 'short', name: 'Legs and back, shorter', moves: ['back-squat', 'bent-over-row'], choice: 'Only the first two movements' },
  nobar: { id: 'nobar', name: 'Legs and arms, no barbell', moves: ['reverse-lunge', 'push-up', 'lateral-raise', 'calf-raise'], choice: 'A workout without a barbell' },
};

export type Log = { move: MoveId; set: number; reps: number; load: number | null; /** The cue that was carried into the set. */ cue: string };
export type Screen = 'open' | 'resume' | 'work' | 'done' | 'later';
export type State = {
  screen: Screen; /** The choices for doing something else are open. */ choosing: boolean;
  plan: PlanId; at: { move: number; set: number }; logs: readonly Log[]; draft: { reps: number; load: number | null };
  /** True while the set is being done, for layouts that change over between reading and lifting. */ lifting: boolean;
  /** When the last set was logged, or null outside a rest. */ restFrom: number | null;
  /** A cue chosen for the coming set instead of the next in line. */ picked: string | null;
  /** Cues to be reminded of next time. */ kept: readonly string[];
  /** What the last change was, in words, and the state to go back to. */ note: string | null; before: State | null;
};
export type Action =
  | { type: 'begin'; now?: number } | { type: 'choose'; open: boolean } | { type: 'plan'; to: PlanId } | { type: 'later' } | { type: 'again' }
  | { type: 'lift' } | { type: 'read' } | { type: 'reps'; by: number } | { type: 'load'; by: number } | { type: 'log'; now: number; reps?: number; load?: number | null }
  | { type: 'pick'; cue: string | null } | { type: 'keep'; cue: string } | { type: 'skip' } | { type: 'finish' } | { type: 'undo' } | { type: 'home' };

export const planOf = (s: State): Plan => PLANS[s.plan];
export const movesOf = (s: State): readonly Move[] => planOf(s).moves.map((id) => MOVES[id]);
export const moveOf = (s: State): Move => movesOf(s)[s.at.move];
export const minutesOf = (plan: PlanId): number => PLANS[plan].moves.reduce((n, id) => n + MOVES[id].minutes, 0);
/** Minutes still to go, from the sets that are left. */
export const minutesLeft = (s: State): number => Math.max(1, Math.round(movesOf(s).reduce((n, m, i) => n + (i < s.at.move ? 0 : i > s.at.move ? m.minutes : m.minutes * (m.sets - s.at.set) / m.sets), 0)));
/** Each set has its own cue, in order, unless one was picked. */
export const cueFor = (m: Move, set: number): Cue => m.cues[Math.min(set, m.cues.length - 1)];
export const cueOf = (s: State): Cue => { const m = moveOf(s); return m.cues.find((c) => c.id === s.picked) ?? cueFor(m, s.at.set); };
export const logsOf = (s: State, move: MoveId): readonly Log[] => s.logs.filter((l) => l.move === move);
export const allCues = (): Cue[] => Object.values(MOVES).flatMap((m) => [...m.cues]);

export const loadText = (m: Move, load: number | null): string => (load === null ? 'bodyweight' : m.inEachHand ? `${load} lb each hand` : `${load} lb`);
export const setText = (m: Move, reps: number, load: number | null): string => (load === null ? `${reps} reps, bodyweight` : `${reps} reps at ${m.inEachHand ? `${load} lb in each hand` : `${load} lb`}`);
export const planLine = (m: Move): string => `${m.sets} sets of ${m.reps}, ${m.load === null ? 'bodyweight' : m.inEachHand ? `${m.load} lb in each hand` : `${m.load} lb`}`;
const words = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
export const inWords = (n: number): string => words[n] ?? String(n);
export const listOf = (names: readonly string[]): string => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`);
const sentence = (text: string) => text[0].toUpperCase() + text.slice(1);
/** The workout in one sentence. */
export const contentsOf = (plan: PlanId): string => `${sentence(listOf(PLANS[plan].moves.map((id) => MOVES[id].name.toLowerCase())))}.`;
export const clockText = (ms: number): string => { const n = Math.max(0, Math.floor(ms / 1000)); return `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`; };

const draftOf = (m: Move, logs: readonly Log[]) => { const last = [...logs].reverse().find((l) => l.move === m.id); return { reps: m.reps, load: last ? last.load : m.load }; };
const fresh = (screen: Screen, plan: PlanId = 'full'): State => ({ screen, choosing: false, plan, at: { move: 0, set: 0 }, logs: [], draft: draftOf(MOVES[PLANS[plan].moves[0]], []), lifting: false, restFrom: null, picked: null, kept: [], note: null, before: null });
const log = (id: MoveId, set: number, reps: number, load: number | null): Log => ({ move: id, set, reps, load, cue: cueFor(MOVES[id], set).id });

/** The addresses `&state=<name>` opens. */
export const STATES = ['open', 'change', 'resume', 'first', 'lifting', 'after', 'next', 'pushup', 'nobar', 'done', 'later'] as const;
export function startIn(name: string | null | undefined, now = 0): State {
  const open = fresh('open'), squats = [log('back-squat', 0, 8, 95), log('back-squat', 1, 8, 95)];
  if (name === 'change') return { ...open, choosing: true };
  if (name === 'resume') return { ...fresh('resume'), logs: squats, at: { move: 0, set: 2 } };
  if (name === 'first') return { ...open, screen: 'work' };
  if (name === 'lifting') return { ...open, screen: 'work', lifting: true };
  if (name === 'after') return reduce({ ...open, screen: 'work' }, { type: 'log', now });
  if (name === 'next') return reduce({ ...open, screen: 'work', logs: squats, at: { move: 0, set: 2 } }, { type: 'log', now });
  if (name === 'pushup') return go({ ...open, screen: 'work', logs: [...squats, log('back-squat', 2, 8, 95), ...[0, 1, 2].map((i) => log('bent-over-row', i, 10, 65))] }, 2, 0);
  if (name === 'nobar') return fresh('work', 'nobar');
  if (name === 'done') return { ...fresh('done'), logs: PLANS.full.moves.flatMap((id) => Array.from({ length: MOVES[id].sets }, (_, i) => log(id, i, MOVES[id].reps, MOVES[id].load))) };
  if (name === 'later') return { ...fresh('later'), note: 'Moved to tomorrow.', before: open };
  return open;
}

const clamp = (n: number, a: number, b: number) => Math.min(b, Math.max(a, n));
export function reduce(s: State, a: Action): State {
  // One step back is enough, and it never keeps a chain of old states alive.
  const from = { ...s, before: null };
  switch (a.type) {
    case 'choose': return { ...s, choosing: a.open };
    case 'plan': {
      if (a.to === s.plan) return { ...s, choosing: false };
      // In the middle of a workout only what is still to come changes; every logged set stays.
      if (s.screen === 'work') return PLANS[a.to].moves[s.at.move] === moveOf(s).id && s.logs.every((l) => PLANS[a.to].moves.includes(l.move)) ? { ...s, plan: a.to, choosing: false, note: a.to === 'full' ? 'Back to the whole workout.' : 'Shortened to two movements.', before: { ...from, choosing: false } } : { ...s, choosing: false };
      return { ...fresh('open', a.to), kept: s.kept, note: a.to === 'full' ? 'Back to the whole workout.' : a.to === 'short' ? 'Shortened to two movements.' : 'Changed to a workout without a barbell.', before: { ...from, choosing: false } };
    }
    case 'later': return { ...s, screen: 'later', choosing: false, note: 'Moved to tomorrow.', before: { ...from, choosing: false } };
    case 'begin': return { ...s, screen: 'work', choosing: false, lifting: false, note: null, before: null, restFrom: null, draft: draftOf(moveOf(s), s.logs) };
    case 'again': return { ...fresh('work', s.plan), kept: s.kept, note: s.logs.length ? 'Started again from the first set.' : null, before: s.logs.length ? from : null };
    case 'lift': return { ...s, lifting: true, note: null, before: null };
    case 'read': return { ...s, lifting: false };
    case 'reps': return { ...s, draft: { ...s.draft, reps: clamp(s.draft.reps + a.by, 0, 50) } };
    case 'load': return s.draft.load === null ? s : { ...s, draft: { ...s.draft, load: clamp(s.draft.load + a.by * moveOf(s).step, 0, 600) } };
    case 'pick': return { ...s, picked: a.cue };
    case 'keep': return { ...s, kept: s.kept.includes(a.cue) ? s.kept.filter((id) => id !== a.cue) : [...s.kept, a.cue] };
    case 'log': {
      const m = moveOf(s), reps = a.reps ?? s.draft.reps, load = a.load === undefined ? s.draft.load : a.load;
      const next = onward({ ...s, logs: [...s.logs, { move: m.id, set: s.at.set, reps, load, cue: cueOf(s).id }] });
      return { ...next, lifting: false, restFrom: next.screen === 'work' ? a.now : null, note: `Set ${s.at.set + 1} is saved: ${setText(m, reps, load)}.`, before: from };
    }
    case 'skip': { const last = s.at.move === movesOf(s).length - 1; return { ...(last ? { ...s, screen: 'done' as const } : go(s, s.at.move + 1, 0)), lifting: false, restFrom: null, note: `${moveOf(s).name} is left out from here.`, before: from }; }
    case 'finish': return { ...s, screen: 'done', lifting: false, restFrom: null, note: s.logs.length ? 'Stopped here. Every set you did is saved.' : 'Stopped before the first set.', before: from };
    case 'undo': return s.before ?? s;
    case 'home': return { ...fresh('open', s.screen === 'later' ? s.plan : 'full'), kept: s.kept };
  }
}
const go = (s: State, move: number, set: number): State => { const n = { ...s, at: { move, set }, picked: null }; return { ...n, draft: draftOf(moveOf(n), n.logs) }; };
function onward(s: State): State {
  if (s.at.set + 1 < moveOf(s).sets) return go(s, s.at.move, s.at.set + 1);
  return s.at.move + 1 < movesOf(s).length ? go(s, s.at.move + 1, 0) : { ...s, screen: 'done' };
}
