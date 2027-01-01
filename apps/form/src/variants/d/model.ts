// Open Mat 3D's demo state: the same week, history and rules as Open Mat (variants/a/model.ts), with a plan made of
// movements the 3D body can really show. Everything is fictional and stays on the page. Only an explicit "Log set" records
// a set; steppers, the end of a rest, Finish and tab switches never do.
import type { ScreenId } from '../../types';
import type { DayId, HistoryRecord, PlanVariant } from '../a/components';
import { fixtures } from '../a/generatedfixtures';
import { MS_PER_SECOND, type ScrollIntent } from '../a/model';
import type { Made } from './first';
import type { MoveId } from './moves';

export type PlanMove = { id: MoveId; name: string; full: number; short: number; reps: string; defReps: number; kg: number; each: boolean; step: number };
export const PLAN: readonly PlanMove[] = [
  { id: 'back-squat', name: 'Back squat', full: 3, short: 3, reps: '8–10', defReps: 10, kg: 40, each: false, step: 2.5 },
  { id: 'bench-press', name: 'Bench press', full: 3, short: 2, reps: '8–10', defReps: 10, kg: 30, each: false, step: 2.5 },
  { id: 'bent-over-row', name: 'Bent-over row', full: 3, short: 2, reps: '10–12', defReps: 12, kg: 30, each: false, step: 2.5 },
  { id: 'romanian-deadlift', name: 'Romanian deadlift', full: 1, short: 0, reps: '10', defReps: 10, kg: 40, each: false, step: 2.5 },
  { id: 'calf-raise', name: 'Calf raise', full: 1, short: 0, reps: '12', defReps: 12, kg: 8, each: true, step: 1 },
];
const REPS_RANGE = [1, 99] as const, KG_RANGE = [0, 200] as const;
export const COACH_REPLY = 'This demo can explain the workout or preview the 20-minute option. Choose one below.';
export const EXPLAIN_REPLY = 'Squat, press and row give you legs, a push and a pull. The shorter option leaves out the deadlift and calf raise, and two sets.';
/** The preview's "resting" state holds the clock here. */
const FIXTURE_REST_SECONDS = 48;

export type SheetId = 'adjust' | 'finish' | 'history' | 'list' | 'pause' | 'unwell' | 'hard' | 'crew';
export type Session = { /** When the workout began, for the clock at the top. */ startedAt: number; /** Set while the workout is paused: every clock stands still. */ pausedAt: number | null; status: 'active' | 'resting' | 'ready-next' | 'complete'; move: number; set: number; restEndsAt: number | null; frozenRest: number | null };
export type Logged = { move: number; set: number; reps: number; kg: number };
export type Party = { id: string; plan: PlanVariant; logged: Logged[]; minutes: number };
/** Sets of a movement in a saved workout: its reps in order, and the weight. */
export type Entry = { move: MoveId; reps: number[]; kg: number };
export type State = {
  tab: ScreenId; selectedDay: DayId; plan: PlanVariant; sheet: SheetId | null; sheetFrom: ScreenId | null;
  /** The movement browser, on top of any screen, and the movement it shows. */ moves: MoveId | null;
  session: Session | null; draft: { reps: number; kg: number }; logged: Logged[]; history: HistoryRecord[]; /** The sets of workouts saved in this visit. */ kept: Record<string, Entry[]>; historyOpen: string | null; showAll: boolean;
  notice: { tab: ScreenId; text: string; undo: boolean } | null; chat: { who: 'user' | 'coach'; text: string }[]; composer: string; week: number;
  /** What was just saved, while the finish is celebrated. */ party: Party | null; empty: boolean;
  /** The first launch, while it is open: the question it starts on. */ first: string | null; /** The plan the first launch made. Null for the sample account. */ mine: Made | null;
};

export const setsOf = (m: PlanMove, plan: PlanVariant) => (plan === 'short' ? m.short : m.full);
export const planMoves = (plan: PlanVariant) => PLAN.filter((m) => setsOf(m, plan) > 0);
export function planTotals(plan: PlanVariant) {
  const moves = planMoves(plan); return { minutes: fixtures.planMinutes[plan], moves: moves.length, sets: moves.reduce((n, m) => n + setsOf(m, plan), 0) };
}
export const setWord = (n: number) => `${n} ${n === 1 ? 'set' : 'sets'}`;
export const load = (kg: number, each = false) => (kg === 0 ? 'body weight' : `${kg} kg${each ? ' each' : ''}`);
/** A movement in shorthand: "3 × 10 · 40 kg". */
export const shorthand = (m: PlanMove, plan: PlanVariant) => `${setsOf(m, plan)} × ${m.defReps} · ${load(m.kg, m.each)}`;
/** The same for a screen reader. */
export const spoken = (m: PlanMove, plan: PlanVariant) => `${setWord(setsOf(m, plan))} of ${m.defReps} reps, ${m.kg === 0 ? 'body weight' : `${m.kg} kilograms${m.each ? ' each' : ''}`}`;
export const currentMove = (s: State) => planMoves(s.plan)[s.session?.move ?? 0];
/** The current movement's last set is logged, so the next thing is the next movement. */
export const moveDone = (s: State) => !!s.session && s.logged.some((c) => c.move === s.session!.move && c.set === s.session!.set) && s.session.set >= setsOf(currentMove(s), s.plan);

const newSession = (now: number): Session => ({ startedAt: now, pausedAt: null, status: 'active', move: 0, set: 1, restEndsAt: null, frozenRest: null });
/** How long the fixture workout has been going. */
const FIXTURE_ELAPSED = 372;
function initialState(): State {
  return {
    tab: 'today', selectedDay: 'wed', plan: 'full', sheet: null, sheetFrom: null, moves: null, session: null, draft: { reps: PLAN[0].defReps, kg: PLAN[0].kg }, logged: [],
    history: fixtures.history.map((h) => ({ ...h })), kept: {}, historyOpen: null, showAll: false, notice: null, chat: [], composer: '', week: fixtures.thisWeek, party: null, empty: false, first: null, mine: null,
  };
}
/** Preview states, by address: `&state=resting`. An unknown one opens the screen as it normally starts. */
export function launchState(screen: ScreenId, fixture?: string, now = Date.now()): State {
  const s = initialState(); s.tab = screen;
  // `state=first` opens the app as a new person meets it; `state=first-goal` opens one of its questions.
  if (fixture === 'first' || fixture?.startsWith('first-')) { s.tab = 'today'; s.first = fixture.slice('first-'.length) || 'welcome'; s.history = []; s.empty = true; }
  // Opening Workout never starts one: it shows what would start. `state=active` opens a workout under way.
  if (screen === 'workout' && fixture === 'active') s.session = newSession(now);
  if (fixture === 'in-progress') { s.logged = [{ move: 0, set: 1, reps: 10, kg: 40 }]; s.session = { ...newSession(now - FIXTURE_ELAPSED * MS_PER_SECOND), set: 2 }; }
  if (screen === 'workout' && fixture === 'resting') { s.logged = [{ move: 0, set: 1, reps: 10, kg: 40 }]; s.session = { startedAt: now - FIXTURE_ELAPSED * MS_PER_SECOND, pausedAt: null, status: 'resting', move: 0, set: 2, restEndsAt: now + FIXTURE_REST_SECONDS * MS_PER_SECOND, frozenRest: null }; }
  if (screen === 'workout' && fixture === 'complete') { s.logged = everySet('full'); s.session = { ...newSession(now - FIXTURE_ELAPSED * 5 * MS_PER_SECOND), status: 'complete', move: PLAN.length - 1 }; }
  if (screen === 'progress' && fixture === 'saved') return reducer({ ...launchState('workout', 'complete', now), tab: 'workout' }, { type: 'save', now });
  if (screen === 'plan' && fixture === 'rest-day') s.selectedDay = 'thu';
  if (screen === 'progress' && fixture === 'empty') { s.history = []; s.empty = true; }
  if (fixture === 'moves') s.moves = PLAN[0].id;
  return s;
}

const everySet = (plan: PlanVariant): Logged[] => planMoves(plan).flatMap((m, move) => Array.from({ length: setsOf(m, plan) }, (_, i) => ({ move, set: i + 1, reps: m.defReps, kg: m.kg })));
/** Logged sets, one entry per movement. */
export function entriesOf(logged: readonly Logged[], plan: PlanVariant): Entry[] {
  return planMoves(plan).flatMap((m, move) => { const own = logged.filter((c) => c.move === move); return own.length ? [{ move: m.id, reps: own.map((c) => c.reps), kg: own[own.length - 1].kg }] : []; });
}
/** The sets of any saved workout. The sample history always did the full plan. */
export const entriesIn = (s: State, id: string): Entry[] => s.kept[id] ?? entriesOf(everySet('full'), 'full');
/** A friend group, as in the other directions. Fictional, and only a count. */
export const CREW = { name: 'Morning Crew', of: 5, moved: 4 };
/** Answers for the middle of a workout. Canned, like all of the demo coach. */
export const TROUBLE = [
  { ask: 'Something hurts', reply: 'Stop that movement now. If the pain is sharp or doesn’t ease, get medical advice before you train again.' },
  { ask: 'It’s too heavy', reply: 'Go lighter and keep the reps smooth. A lighter set still counts.' },
  { ask: 'I’m worn out', reply: 'Then this is enough for today. Save what you did; it all counts.' },
] as const;
export const elapsed = (session: Session, now: number) => Math.max(0, Math.floor(((session.pausedAt ?? now) - session.startedAt) / MS_PER_SECOND));

export type Action =
  | { type: 'tab' | 'go'; to: ScreenId; now?: number } | { type: 'party-over'; see?: boolean } | { type: 'select-day' | 'today-day'; id: DayId } | { type: 'open-adjust'; from: ScreenId } | { type: 'close-sheet'; now?: number } | { type: 'apply-short' } | { type: 'undo-short' }
  | { type: 'begin'; now: number } | { type: 'pause'; now: number } | { type: 'resume'; now?: number } | { type: 'lighter' } | { type: 'skip-move' } | { type: 'ask-coach'; now: number } | { type: 'answer'; ask: string; reply: string } | { type: 'step'; field: 'reps' | 'kg'; direction: -1 | 1 } | { type: 'log-set'; now: number } | { type: 'end-rest' } | { type: 'next-set' }
  | { type: 'open-sheet'; sheet: 'finish' | 'list' | 'unwell' | 'hard' | 'crew' } | { type: 'open-history'; id: string } | { type: 'save'; now: number } | { type: 'end-without-saving' } | { type: 'explain' } | { type: 'composer'; text: string } | { type: 'send' }
  | { type: 'select-week'; week: number } | { type: 'toggle-history' } | { type: 'open-moves'; id: MoveId } | { type: 'close-moves' } | { type: 'settle-in'; made: Made } | { type: 'answers' };

/** Going on after a pause: every clock moves up by the time you were away. */
function goOn(n: Session, now: number): Session {
  if (n.pausedAt === null) return n; const away = Math.max(0, now - n.pausedAt);
  return { ...n, pausedAt: null, startedAt: n.startedAt + away, restEndsAt: n.restEndsAt === null ? null : n.restEndsAt + away };
}
const go = (s: State, to: ScreenId, now = Date.now()): State => ({ ...s, tab: to, sheet: null, moves: null, party: null, session: to === 'workout' && s.session ? goOn(s.session, now) : s.session });
const PAUSED: readonly (SheetId | null)[] = ['pause', 'unwell', 'hard', 'finish'];
/** Puts the next movement up, or ends the workout after the last one. */
function nextMove(s: State, n: Session): State {
  const next = planMoves(s.plan)[n.move + 1], clear = { ...n, restEndsAt: null, frozenRest: null };
  return next ? { ...s, session: { ...clear, status: 'active', move: n.move + 1, set: 1 }, draft: { reps: next.defReps, kg: next.kg } } : { ...s, session: { ...clear, status: 'complete' } };
}
const within = (x: number, [low, high]: readonly [number, number]) => Math.min(high, Math.max(low, x));
export const COMPOSER_LIMIT = 280;

/** Pure transition. Returns the same object when nothing changes. */
export function reducer(s: State, a: Action): State {
  switch (a.type) {
    case 'tab': return go({ ...s, notice: null }, a.to, a.now);
    case 'go': return go(s, a.to, a.now);
    case 'select-day': return s.selectedDay === a.id ? s : { ...s, selectedDay: a.id };
    case 'today-day': return go({ ...s, selectedDay: a.id }, 'plan');
    case 'open-adjust': return { ...s, sheet: 'adjust', sheetFrom: a.from };
    case 'close-sheet': return s.sheet === null ? s : { ...s, sheet: null, session: s.session && PAUSED.includes(s.sheet) ? goOn(s.session, a.now ?? Date.now()) : s.session };
    case 'open-moves': return { ...s, moves: a.id };
    case 'close-moves': return s.moves === null ? s : { ...s, moves: null };
    // A workout that has started is never changed under your feet.
    case 'apply-short': return s.session ? s : { ...s, plan: 'short', sheet: null, notice: { tab: s.sheetFrom ?? s.tab, text: 'Done. Today is 20 minutes.', undo: true } };
    case 'undo-short': return s.session ? s : { ...s, plan: 'full', notice: { tab: s.tab, text: 'Back to 35 minutes.', undo: false } };
    case 'begin': return s.session ? s : { ...s, session: newSession(a.now), logged: [], notice: null, draft: { reps: planMoves(s.plan)[0].defReps, kg: planMoves(s.plan)[0].kg } };
    case 'pause': return s.session ? { ...s, sheet: 'pause', session: { ...s.session, pausedAt: s.session.pausedAt ?? a.now } } : s;
    case 'resume': return s.session ? { ...s, sheet: null, session: goOn(s.session, a.now ?? Date.now()) } : s;
    case 'lighter': { const m = currentMove(s); return { ...s, draft: { ...s.draft, kg: within(s.draft.kg - 2 * m.step, KG_RANGE) } }; }
    case 'skip-move': return s.session && s.session.status !== 'complete' ? nextMove(s, s.session) : s;
    // The workout stays paused while you talk.
    case 'ask-coach': return { ...go(s, 'coach'), session: s.session && { ...s.session, pausedAt: s.session.pausedAt ?? a.now }, chat: [...s.chat, { who: 'coach', text: 'Your workout is paused. What feels off?' }] };
    case 'answer': return { ...s, chat: [...s.chat, { who: 'user', text: a.ask }, { who: 'coach', text: a.reply }] };
    case 'step': {
      const m = currentMove(s);
      return { ...s, draft: a.field === 'reps' ? { ...s.draft, reps: within(s.draft.reps + a.direction, REPS_RANGE) } : { ...s.draft, kg: within(s.draft.kg + a.direction * m.step, KG_RANGE) } };
    }
    case 'log-set': {
      const n = s.session; if (!n || n.status !== 'active' || s.logged.some((c) => c.move === n.move && c.set === n.set)) return s;
      const logged = [...s.logged, { move: n.move, set: n.set, ...s.draft }], moves = planMoves(s.plan), total = setsOf(moves[n.move], s.plan);
      if (n.set >= total && n.move >= moves.length - 1) return { ...s, logged, session: { ...n, status: 'complete' } };
      return { ...s, logged, session: { ...n, set: n.set < total ? n.set + 1 : n.set, status: 'resting', restEndsAt: a.now + fixtures.restSeconds * MS_PER_SECOND, frozenRest: null } };
    }
    case 'end-rest': return s.session?.status === 'resting' ? { ...s, session: { ...s.session, status: 'ready-next', restEndsAt: null, frozenRest: null } } : s;
    case 'next-set': {
      if (!s.session || (s.session.status !== 'ready-next' && s.session.status !== 'resting')) return s;
      return moveDone(s) ? nextMove(s, s.session) : { ...s, session: { ...s.session, status: 'active', restEndsAt: null, frozenRest: null } };
    }
    case 'open-sheet': return { ...s, sheet: a.sheet };
    case 'open-history': return { ...s, sheet: 'history', historyOpen: a.id };
    // Saving opens the celebration. Leaving it goes to Progress, straight to this workout if you ask to see it.
    case 'save': {
      const n = s.logged.length; if (!n || !s.session) return s;
      const id = `w${s.history.length + 9}`, minutes = Math.max(1, Math.round(elapsed(s.session, a.now) / 60));
      const record: HistoryRecord = { id, day: 'Wed, Oct 7', min: minutes, sets: n, week: fixtures.thisWeek, partial: n < planTotals(s.plan).sets };
      return { ...go({ ...s, session: null }, 'progress'), history: [record, ...s.history], kept: { ...s.kept, [id]: entriesOf(s.logged, s.plan) }, logged: [], week: fixtures.thisWeek, empty: false, party: { id, plan: s.plan, logged: s.logged, minutes } };
    }
    case 'party-over': return s.party ? { ...s, party: null, sheet: a.see ? 'history' : null, historyOpen: a.see ? s.party.id : s.historyOpen } : s;
    case 'end-without-saving': return go({ ...s, session: null, logged: [] }, 'today');
    case 'explain': return { ...s, chat: [...s.chat, { who: 'user', text: 'Why these movements?' }, { who: 'coach', text: EXPLAIN_REPLY }] };
    case 'composer': return { ...s, composer: a.text };
    case 'send': return s.composer.trim() === '' || s.composer.length > COMPOSER_LIMIT ? s : { ...s, composer: '', chat: [...s.chat, { who: 'user', text: s.composer }, { who: 'coach', text: COACH_REPLY }] };
    case 'select-week': return s.week === a.week ? s : { ...s, week: a.week };
    // The first launch ends on Today with the plan it made. Nothing has been logged yet, so Progress starts empty.
    case 'settle-in': return { ...go(s, 'today'), first: null, mine: a.made, notice: null };
    case 'answers': return s.mine ? { ...s, first: 'recap' } : s;
    case 'toggle-history': return { ...s, showAll: !s.showAll };
    default: return s;
  }
}

/** Each tab keeps its own scroll; tapping the current tab, or arriving with news, starts at the top. */
export function scrollIntent(prev: State, next: State, a: Action): ScrollIntent {
  if (a.type === 'tab' && a.to === prev.tab) return 'top';
  if (next.tab === prev.tab) return 'keep';
  return next.notice && next.notice.tab === next.tab && next.notice !== prev.notice ? 'top' : 'restore';
}
