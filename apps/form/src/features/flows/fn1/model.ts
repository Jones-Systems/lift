// After a workout: what the flow knows and what each tap changes. No drawing and no clock in here, so the whole flow can be
// tested as plain data. The days, weights and minutes are invented sample data.
import type { MoveId } from '../../../variants/d/moves';

/** `lb` is null for a bodyweight set. */
export type LoggedSet = { id: string; lb: number | null; reps: number };
export type Entry = { move: MoveId; planned: number; sets: LoggedSet[]; /** A movement left out that day and put on a later one. */ movedTo?: string };
export type PlanId = 'A' | 'B';
export type Session = { id: string; plan: PlanId; /** yyyy-mm-dd */ date: string; time: string; minutes: number; entries: Entry[]; note: string; /** Show the note before the next workout of this plan. */ remind: boolean };

export const PLAN_NAME: Record<PlanId, string> = { A: 'Full body A', B: 'Full body B' };
export const MOVE_NAME: Partial<Record<MoveId, string>> = {
  'back-squat': 'Back squat', 'bent-over-row': 'Bent-over row', 'push-up': 'Push-up', 'romanian-deadlift': 'Romanian deadlift',
  deadlift: 'Deadlift', 'overhead-press': 'Overhead press', 'reverse-lunge': 'Reverse lunge', 'calf-raise': 'Calf raise',
};
export const nameOf = (move: MoveId): string => MOVE_NAME[move] ?? move;
/** A name inside a sentence. Romanian keeps its capital. */
export const inText = (move: MoveId): string => { const name = nameOf(move); return name.startsWith('Romanian') ? name : name.toLowerCase(); };
export const PER_WEEK = 2;
export const NEXT_DAY = 'Friday';

/* ---------------- sample data ---------------- */

const entry = (session: string, move: MoveId, lb: number | null, reps: number[], planned = 3): Entry =>
  ({ move, planned, sets: reps.map((r, i) => ({ id: `${session}-${move}-${i + 1}`, lb, reps: r })) });
type Row = [MoveId, number | null, number[]];
const day = (date: string, plan: PlanId, time: string, minutes: number, rows: Row[], note = ''): Session =>
  ({ id: date, plan, date, time, minutes, note, remind: false, entries: rows.map(([move, lb, reps]) => entry(date, move, lb, reps)) });

export const TODAY = '2026-12-29';
const PAST: Session[] = [
  day('2026-12-26', 'B', '10:05 AM', 36, [['deadlift', 135, [5, 5, 5]], ['overhead-press', 45, [8, 8, 7]], ['reverse-lunge', null, [9, 9, 8]], ['calf-raise', 50, [12, 12, 12]]]),
  day('2026-12-22', 'A', '5:30 PM', 35, [['back-squat', 90, [8, 8, 8]], ['bent-over-row', 65, [10, 9, 8]], ['push-up', null, [10, 10, 9]], ['romanian-deadlift', 95, [10, 10, 10]]], 'Lost my grip on the last row set. Rest longer before it.'),
  day('2026-12-18', 'B', '5:15 PM', 34, [['deadlift', 135, [5, 5, 4]], ['overhead-press', 45, [8, 6, 6]], ['reverse-lunge', null, [9, 9, 8]], ['calf-raise', 45, [12, 12, 12]]]),
  day('2026-12-15', 'A', '6:10 PM', 22, [['back-squat', 90, [8, 8, 7]], ['bent-over-row', 60, [10, 10, 10]], ['push-up', null, [10, 9, 8]], ['romanian-deadlift', 90, []]], 'Late start, so I stopped after push-ups.'),
  day('2026-12-11', 'B', '5:20 PM', 37, [['deadlift', 125, [5, 5, 5]], ['overhead-press', 45, [8, 7, 6]], ['reverse-lunge', null, [9, 9, 8]], ['calf-raise', 45, [12, 12, 10]]]),
  day('2026-12-08', 'A', '5:25 PM', 36, [['back-squat', 85, [8, 8, 8]], ['bent-over-row', 60, [10, 10, 9]], ['push-up', null, [9, 9, 8]], ['romanian-deadlift', 90, [10, 10, 10]]]),
  day('2026-12-04', 'B', '5:40 PM', 38, [['deadlift', 125, [5, 5, 4]], ['overhead-press', 40, [8, 8, 8]], ['reverse-lunge', null, [9, 8, 8]], ['calf-raise', 45, [12, 10, 10]]]),
  day('2026-12-01', 'A', '5:35 PM', 39, [['back-squat', 85, [8, 8, 6]], ['bent-over-row', 55, [10, 10, 10]], ['push-up', null, [8, 8, 7]], ['romanian-deadlift', 85, [10, 10, 10]]]),
];
/** Three movements are done. The fourth is still to do, so stopping here is a shortened workout. */
const GOING: Entry[] = [
  entry(TODAY, 'back-squat', 95, [8, 8, 8]), entry(TODAY, 'bent-over-row', 65, [10, 10, 10]), entry(TODAY, 'push-up', null, [12, 11, 10]), entry(TODAY, 'romanian-deadlift', 95, []),
];
const START_AT = { lb: 95, reps: 10 };
/** Minutes up to the last logged set of the last movement. */
const MINUTES = [25, 28, 31, 33];
const LAST_SET_AT = ['5:43 PM', '5:46 PM', '5:49 PM', '5:51 PM'];

/* ---------------- words for days ---------------- */

const at = (date: string) => new Date(`${date}T12:00:00Z`);
const say = (date: string, options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('en-US', { ...options, timeZone: 'UTC' }).format(at(date));
export const shortDay = (date: string) => say(date, { month: 'short', day: 'numeric' });
export const monthDay = (date: string) => say(date, { month: 'long', day: 'numeric' });
export const longDay = (date: string) => (date === TODAY ? 'Today, ' : '') + say(date, { weekday: 'long', month: 'long', day: 'numeric' });
/** The Monday that starts a date's week. */
export const weekOf = (date: string): string => { const d = at(date); d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7)); return d.toISOString().slice(0, 10); };
export const weekName = (monday: string): string => {
  const weeks = Math.round((at(weekOf(TODAY)).getTime() - at(monday).getTime()) / 604800000);
  return weeks === 0 ? 'This week' : weeks === 1 ? 'Last week' : `Week of ${monthDay(monday)}`;
};
const WORDS = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six'];
export const word = (n: number) => WORDS[n] ?? String(n);
export const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;
export const number = (n: number) => n.toLocaleString('en-US');

/* ---------------- what a session adds up to ---------------- */

export const setsDone = (s: { entries: Entry[] }) => s.entries.reduce((n, e) => n + e.sets.length, 0);
export const setsPlanned = (s: { entries: Entry[] }) => s.entries.reduce((n, e) => n + e.planned, 0);
export const movesDone = (s: { entries: Entry[] }) => s.entries.filter((e) => e.sets.length > 0);
export const shortened = (s: { entries: Entry[] }) => s.entries.some((e) => e.sets.length < e.planned);
/** Weight times reps, added up. Bodyweight sets have no weight, so they add nothing. */
export const lifted = (s: { entries: Entry[] }) =>
  s.entries.reduce((sum, e) => sum + e.sets.reduce((n, x) => n + (x.lb ?? 0) * x.reps, 0), 0);
const reps = (e: Entry) => e.sets.reduce((n, x) => n + x.reps, 0);
const heaviest = (e: Entry) => Math.max(...e.sets.map((x) => x.lb ?? 0));
/** The one figure a movement is followed by: its heaviest set, or its most reps in a set when there is no weight. */
export const mark = (e: Entry | undefined): number | null => (!e?.sets.length ? null : heaviest(e) || Math.max(...e.sets.map((x) => x.reps)));
export const isBodyweight = (e: Entry) => e.sets.every((x) => x.lb === null) && (e.sets.length > 0 || e.move === 'push-up' || e.move === 'reverse-lunge');

/** "95 lb × 8, 8, 8", with a new part only where the weight changes. */
export function saySets(e: Entry): string {
  const parts: { lb: number | null; reps: number[] }[] = [];
  for (const x of e.sets) { const last = parts[parts.length - 1]; if (last && last.lb === x.lb) last.reps.push(x.reps); else parts.push({ lb: x.lb, reps: [x.reps] }); }
  return parts.map((p) => `${p.lb === null ? 'Bodyweight' : `${p.lb} lb`} × ${p.reps.join(', ')}`).join('; ');
}

export type Change = { way: 'up' | 'same' | 'down' | 'none'; text: string; by: number; of: 'weight' | 'reps' | 'sets' | null };
/** What changed in one movement between two days. Weight comes first, then reps at the same weight. */
export function changeOf(now: Entry | undefined, then: Entry | undefined): Change {
  if (!now?.sets.length) return { way: 'none', text: now?.movedTo ? `Moved to ${now.movedTo}` : 'Not done', by: 0, of: null };
  if (!then?.sets.length) return { way: 'none', text: 'Nothing to compare', by: 0, of: null };
  const weight = heaviest(now) - heaviest(then), more = reps(now) - reps(then), sets = now.sets.length - then.sets.length;
  if (weight) return { way: weight > 0 ? 'up' : 'down', text: `${Math.abs(weight)} lb ${weight > 0 ? 'more' : 'less'}`, by: weight, of: 'weight' };
  if (sets) return { way: sets > 0 ? 'up' : 'down', text: `${plural(Math.abs(sets), 'set')} ${sets > 0 ? 'more' : 'fewer'}`, by: sets, of: 'sets' };
  if (more) return { way: more > 0 ? 'up' : 'down', text: `${plural(Math.abs(more), 'rep')} ${more > 0 ? 'more' : 'fewer'}`, by: more, of: 'reps' };
  return { way: 'same', text: 'Same', by: 0, of: null };
}

/** Earlier days of the same workout, newest first. */
export const earlier = (sessions: Session[], s: Session) => sessions.filter((x) => x.plan === s.plan && x.date < s.date).sort((a, b) => (a.date < b.date ? 1 : -1));
export const entryOf = (s: Session | null | undefined, move: MoveId) => s?.entries.find((e) => e.move === move);

export type Comparison = { weight: string; minutes: string; /** Why only some movements are compared. */ note: string | null };
/** The sets of a movement that count against another day. Where the other day fell short of its plan, only as many as it did. */
const matched = (e: Entry, other: Entry): Entry => (other.sets.length < other.planned ? { ...e, sets: e.sets.slice(0, other.sets.length) } : e);
/** A shortened day is compared on the movements and sets both days share, so stopping early never reads as a drop. */
export function compare(now: Session, then: Session): Comparison {
  const both = now.entries.filter((e) => e.sets.length && entryOf(then, e.move)?.sets.length).map((e) => e.move);
  const total = (a: Session, b: Session) => lifted({ entries: both.map((m) => matched(entryOf(a, m)!, entryOf(b, m)!)) });
  const by = total(now, then) - total(then, now), time = now.minutes - then.minutes, fewer = both.length < now.entries.length;
  const partial = both.some((m) => entryOf(now, m)!.sets.length < entryOf(now, m)!.planned || entryOf(then, m)!.sets.length < entryOf(then, m)!.planned);
  return {
    weight: !both.length ? 'Nothing in common' : by === 0 ? 'Same weight' : `${number(Math.abs(by))} lb ${by > 0 ? 'more' : 'less'}`,
    minutes: time === 0 ? 'Same time' : `${Math.abs(time)} min ${time > 0 ? 'longer' : 'shorter'}`,
    note: !both.length ? null : partial ? 'Compared set for set with' : fewer ? `Compared on ${word(both.length).toLowerCase()} ${both.length === 1 ? 'movement' : 'movements'} with` : null,
  };
}

/** How much of a shortened day was done, in whole movements where that says it, else in sets. */
export const share = (s: Session) => (movesDone(s).length < s.entries.length ? `${movesDone(s).length} of ${s.entries.length} movements` : `${setsDone(s)} of ${setsPlanned(s)} sets`);

/** Which workout of its week a session was: first, second. */
export const weekCount = (sessions: Session[], s: Session) => sessions.filter((x) => weekOf(x.date) === weekOf(s.date) && x.date <= s.date).length;

const list = (names: string[]) => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`);
export const wentUp = (s: Session, then: Session | undefined) => (then ? s.entries.map((e) => ({ e, change: changeOf(e, entryOf(then, e.move)) })).filter((x) => x.change.way === 'up') : []);

export type Recognition = { title: string; detail: string; also: string | null; move: MoveId };
/**
 * The one true thing to say when a workout ends. It is worked out from the logged sets, so it is never praise for
 * something that did not happen, and it changes when a set is corrected.
 */
export function recognise(s: Session, sessions: Session[]): Recognition {
  const before = earlier(sessions, s), then = before[0], up = wentUp(s, then), rank = { weight: 0, reps: 1, sets: 2 } as const;
  const best = [...up].sort((a, b) => rank[a.change.of as 'weight'] - rank[b.change.of as 'weight'] || b.change.by - a.change.by)[0], done = movesDone(s);
  if (!best) {
    const all = !shortened(s);
    return { title: all ? 'Every set done.' : `${word(done.length)} ${done.length === 1 ? 'movement' : 'movements'} done.`, detail: all ? `All ${setsDone(s)} sets, as planned.` : `${setsDone(s)} sets in ${s.minutes} minutes.`, also: null, move: done[0]?.move ?? s.entries[0].move };
  }
  const { e, change } = best, was = entryOf(then, e.move)!, on = monthDay(then.date), others = up.filter((x) => x !== best).map((x) => inText(x.e.move));
  const also = others.length ? `${list(others).replace(/^./, (c) => c.toUpperCase())} went up too.` : null;
  if (change.of === 'weight') {
    const top = heaviest(e), at = e.sets.filter((x) => x.lb === top).length, record = before.every((x) => { const o = entryOf(x, e.move); return !o?.sets.length || heaviest(o) < top; });
    return { move: e.move, also, title: `${nameOf(e.move)}, up\u00a0${change.by}\u00a0pounds.`, detail: `${top} pounds for ${at === e.sets.length ? `all ${at} sets` : `${at} of ${e.sets.length} sets`}${record ? ', your heaviest so far' : ''}. On ${on} it was ${heaviest(was)}.` };
  }
  if (change.of === 'reps') return { move: e.move, also, title: `${nameOf(e.move)}, ${plural(change.by, 'more rep')}.`, detail: `${reps(e)} in all${heaviest(e) ? ` at ${heaviest(e)} pounds` : ''}. On ${on} it was ${reps(was)}.`, };
  return { move: e.move, also, title: `${nameOf(e.move)}, ${plural(change.by, 'more set')}.`, detail: `${e.sets.length} sets. On ${on} it was ${was.sets.length}.` };
}

/* ---------------- the flow ---------------- */

export type Screen = 'workout' | 'left' | 'done' | 'changes' | 'history';
/** What an Undo puts back, and the words beside it. */
type Fix = { text: string; back: Partial<Pick<Session, 'entries' | 'minutes' | 'note' | 'remind'>> };
export type State = {
  screen: Screen; /** The question before finishing with sets left. */ asking: boolean;
  entries: Entry[]; draft: { lb: number | null; reps: number }; /** A logged set of this movement being corrected in the workout. */ fixing: string | null;
  sessions: Session[]; open: string; /** The session was just finished: Done goes on to History. */ fresh: boolean; added: string | null;
  versus: string | null; move: MoveId | null; set: string | null; panel: 'minutes' | 'note' | null;
  /** The latest change in each place, so its Undo stays beside it. */ fixes: Record<string, Fix>;
  filter: 'all' | PlanId; nextId: number;
};
export type Action =
  | { type: 'step'; field: 'lb' | 'reps'; by: number } | { type: 'log' } | { type: 'fix-logged'; id: string | null }
  | { type: 'finish' } | { type: 'finish-anyway' } | { type: 'keep-going' } | { type: 'leave' } | { type: 'back-to-workout' }
  | { type: 'see-changes' } | { type: 'close' } | { type: 'open'; id: string } | { type: 'versus'; id: string } | { type: 'filter'; filter: State['filter'] }
  | { type: 'move'; move: MoveId } | { type: 'set'; id: string } | { type: 'panel'; panel: 'minutes' | 'note' }
  | { type: 'change-set'; field: 'lb' | 'reps'; by: number } | { type: 'remove-set' } | { type: 'add-set'; move: MoveId } | { type: 'postpone'; move: MoveId }
  | { type: 'change-minutes'; by: number } | { type: 'note'; note: string; remind: boolean } | { type: 'undo'; place: string };

export const LAST_MOVE: MoveId = 'romanian-deadlift';
export const lastEntry = (s: State) => s.entries[s.entries.length - 1];
/** The last movement is where the flow starts, so it decides whether there is anything left to log. */
export const allLogged = (s: State) => lastEntry(s).sets.length >= lastEntry(s).planned;
const lastCount = (entries: Entry[]) => Math.min(MINUTES.length - 1, entries[entries.length - 1].sets.length);
export const minutesSoFar = (entries: Entry[]) => MINUTES[lastCount(entries)];
export const lastSetAt = (entries: Entry[]) => LAST_SET_AT[lastCount(entries)];
export const opened = (s: State): Session => s.sessions.find((x) => x.id === s.open) ?? s.sessions[0];
export const versusOf = (s: State): Session | undefined => { const list = earlier(s.sessions, opened(s)); return list.find((x) => x.id === s.versus) ?? list[0]; };

const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
const stepped = <T extends { lb: number | null; reps: number }>(x: T, field: 'lb' | 'reps', by: number): T =>
  field === 'reps' ? { ...x, reps: clamp(x.reps + by, 1, 50) } : x.lb === null ? x : { ...x, lb: clamp(x.lb + by, 5, 600) };
const setText = (x: { lb: number | null; reps: number }) => (x.lb === null ? `${x.reps} reps` : `${x.lb} lb × ${x.reps}`);

const fresh: State = {
  screen: 'workout', asking: false, entries: GOING, draft: START_AT, fixing: null, sessions: PAST, open: TODAY, fresh: true, added: null,
  versus: null, move: null, set: null, panel: null, fixes: {}, filter: 'all', nextId: 1,
};
const calm = { move: null, set: null, panel: null, fixes: {}, versus: null } as const;

function finish(s: State): State {
  const before = s.sessions.find((x) => x.id === TODAY);
  const session: Session = { id: TODAY, plan: 'A', date: TODAY, time: '5:18 PM', minutes: minutesSoFar(s.entries), entries: s.entries, note: before?.note ?? '', remind: before?.remind ?? true };
  return { ...s, ...calm, screen: 'done', asking: false, fixing: null, sessions: [session, ...s.sessions.filter((x) => x.id !== TODAY)], open: TODAY, fresh: true, added: TODAY };
}

/** Changes the open session and remembers how to put this one place back. */
function patch(s: State, place: string, next: Partial<Session>, text: string): State {
  const now = opened(s), held = s.fixes[place];
  const back: Fix['back'] = held?.back ?? { ...('entries' in next ? { entries: now.entries } : {}), ...('minutes' in next ? { minutes: now.minutes } : {}), ...('note' in next ? { note: now.note, remind: now.remind } : {}) };
  // Undo puts whole entries back, so only the latest place inside the sets keeps one.
  const kept = 'entries' in next ? Object.fromEntries(Object.entries(s.fixes).filter(([k]) => !k.startsWith('set:') || k === place)) : s.fixes;
  return { ...s, sessions: s.sessions.map((x) => (x.id === now.id ? { ...x, ...next } : x)), fixes: { ...kept, [place]: { back, text } } };
}
const withEntry = (session: Session, move: MoveId, change: (e: Entry) => Entry) => session.entries.map((e) => (e.move === move ? change(e) : e));
export const placeOf = (move: MoveId, set: string | null) => `set:${move}:${set ?? ''}`;
/** The one Undo kept for a movement, whichever of its sets it belongs to. */
export const fixIn = (s: State, move: MoveId) => Object.entries(s.fixes).find(([k]) => k.startsWith(`set:${move}:`));

/** Forgets the Undo of an earlier change to a set, so the next one starts from what is there now. */
const freshSets = (s: State): State => ({ ...s, fixes: Object.fromEntries(Object.entries(s.fixes).filter(([k]) => !k.startsWith('set:'))) });

export function reduce(s: State, a: Action): State {
  switch (a.type) {
    case 'step': {
      if (!s.fixing) return { ...s, draft: stepped(s.draft, a.field, a.by) };
      return { ...s, entries: s.entries.map((e) => ({ ...e, sets: e.sets.map((x) => (x.id === s.fixing ? stepped(x, a.field, a.by) : x)) })) };
    }
    case 'log': {
      const e = lastEntry(s); if (e.sets.length >= e.planned) return s;
      const set = { id: `${TODAY}-${e.move}-${e.sets.length + 1}`, ...s.draft };
      return { ...s, entries: s.entries.map((x) => (x === e ? { ...x, sets: [...x.sets, set] } : x)) };
    }
    case 'fix-logged': return { ...s, fixing: a.id === s.fixing ? null : a.id };
    case 'finish': return allLogged(s) ? finish(s) : { ...s, asking: true, fixing: null };
    case 'finish-anyway': return finish(s);
    case 'keep-going': return { ...s, asking: false };
    case 'leave': return { ...s, screen: 'left', asking: false, fixing: null };
    case 'back-to-workout': {
      // Corrections made after finishing come along, so nothing has to be entered twice.
      const today = s.sessions.find((x) => x.id === TODAY);
      return { ...s, ...calm, screen: 'workout', asking: false, entries: today && s.screen !== 'left' ? today.entries.map((e) => ({ ...e, movedTo: undefined })) : s.entries };
    }
    case 'see-changes': return { ...s, ...calm, screen: 'changes', open: TODAY, fresh: true };
    case 'close': return { ...s, ...calm, screen: 'history', fresh: false };
    case 'open': return { ...s, ...calm, screen: 'changes', open: a.id, fresh: false };
    case 'versus': return { ...s, versus: a.id };
    case 'filter': return { ...s, filter: a.filter };
    case 'move': return { ...s, move: s.move === a.move ? null : a.move, set: null, panel: null };
    case 'set': return { ...s, set: s.set === a.id ? null : a.id };
    case 'panel': return { ...s, panel: s.panel === a.panel ? null : a.panel, move: null, set: null };
    case 'change-set': {
      const session = opened(s), was = session.entries.flatMap((e) => e.sets).find((x) => x.id === s.set); if (!s.move || !was) return s;
      const place = placeOf(s.move, was.id), held = s.fixes[place], original = (held?.back.entries ?? session.entries).flatMap((e) => e.sets).find((x) => x.id === was.id) ?? was;
      const now = stepped(was, a.field, a.by), next = patch(s, place, { entries: withEntry(session, s.move, (e) => ({ ...e, sets: e.sets.map((x) => (x.id === was.id ? now : x)) })) }, `Was ${setText(original)}`);
      if (now.lb !== original.lb || now.reps !== original.reps) return next;
      const { [place]: _same, ...fixes } = next.fixes; return { ...next, fixes };
    }
    case 'remove-set': {
      const session = opened(s), e = s.move && entryOf(session, s.move), i = e ? e.sets.findIndex((x) => x.id === s.set) : -1; if (!e || i < 0) return s;
      return { ...patch(freshSets(s), placeOf(e.move, null), { entries: withEntry(session, e.move, (x) => ({ ...x, sets: x.sets.filter((y) => y.id !== s.set) })) }, `Set ${i + 1} removed`), set: null };
    }
    case 'add-set': {
      const session = opened(s), e = entryOf(session, a.move); if (!e) return s;
      const like = e.sets[e.sets.length - 1] ?? entryOf(earlier(s.sessions, session).find((x) => entryOf(x, a.move)?.sets.length), a.move)?.sets[0] ?? { lb: null, reps: 10 };
      const set = { id: `added-${s.nextId}`, lb: like.lb, reps: like.reps };
      return { ...patch(freshSets(s), placeOf(a.move, null), { entries: withEntry(session, a.move, (x) => ({ ...x, movedTo: undefined, sets: [...x.sets, set] })) }, `Set ${e.sets.length + 1} added`), move: a.move, set: set.id, nextId: s.nextId + 1 };
    }
    case 'postpone': return patch(freshSets(s), placeOf(a.move, null), { entries: withEntry(opened(s), a.move, (x) => ({ ...x, movedTo: NEXT_DAY })) }, `Added to ${NEXT_DAY}’s workout`);
    case 'change-minutes': {
      const was = s.fixes.minutes?.back.minutes ?? opened(s).minutes, now = clamp(opened(s).minutes + a.by, 1, 240), next = patch(s, 'minutes', { minutes: now }, `Was ${was} min`);
      if (now !== was) return next; const { minutes: _same, ...fixes } = next.fixes; return { ...next, fixes };
    }
    case 'note': {
      const { note: _old, ...fixes } = s.fixes, was = opened(s);
      if (a.note === was.note && a.remind === was.remind) return { ...s, panel: null };
      return { ...patch({ ...s, fixes }, 'note', { note: a.note, remind: a.remind }, !a.note ? 'Note removed' : was.note ? 'Note changed' : 'Note saved'), panel: null };
    }
    case 'undo': {
      const fix = s.fixes[a.place]; if (!fix) return s; const { [a.place]: _done, ...fixes } = s.fixes, now = opened(s);
      const sessions = s.sessions.map((x) => (x.id === now.id ? { ...x, ...fix.back } : x)), still = sessions.find((x) => x.id === now.id)!.entries.some((e) => e.sets.some((x) => x.id === s.set));
      return { ...s, sessions, fixes, set: still ? s.set : null };
    }
    default: return s;
  }
}

const run = (...actions: Action[]) => actions.reduce(reduce, fresh);
const LOG: Action = { type: 'log' }, WHOLE: Action[] = [LOG, LOG, LOG, { type: 'finish' }], SHORT: Action[] = [{ type: 'finish' }, { type: 'finish-anyway' }], SEE: Action = { type: 'see-changes' };
/** Every main state by the name in its address. */
export const STARTS: Record<string, () => State> = {
  workout: () => fresh, 'last-set': () => run(LOG, LOG), logged: () => run(LOG, LOG, LOG), early: () => run({ type: 'finish' }), left: () => run({ type: 'leave' }),
  done: () => run(...WHOLE), 'done-short': () => run(...SHORT), changes: () => run(...WHOLE, SEE), 'changes-short': () => run(...SHORT, SEE),
  compare: () => run(...WHOLE, SEE, { type: 'versus', id: '2026-12-15' }),
  movement: () => run(...WHOLE, SEE, { type: 'move', move: 'back-squat' }), correct: () => run(...WHOLE, SEE, { type: 'move', move: 'back-squat' }, { type: 'set', id: `${TODAY}-back-squat-3` }),
  'not-done': () => run(...SHORT, SEE, { type: 'move', move: LAST_MOVE }), minutes: () => run(...WHOLE, SEE, { type: 'panel', panel: 'minutes' }), note: () => run(...WHOLE, SEE, { type: 'panel', panel: 'note' }),
  history: () => run(...WHOLE, SEE, { type: 'close' }), 'history-short': () => run(...SHORT, SEE, { type: 'close' }), past: () => run(...WHOLE, SEE, { type: 'close' }, { type: 'open', id: '2026-12-15' }),
};
export const startAt = (name: string | null | undefined): State => (STARTS[name ?? ''] ?? STARTS.workout)();

/** The name of what is on screen now, for the page that frames the preview. */
export function screenName(s: State): string {
  if (s.screen === 'workout') return s.asking ? 'early' : 'workout';
  if (s.screen === 'done') return shortened(opened(s)) ? 'done-short' : 'done';
  if (s.screen !== 'changes') return s.screen;
  if (s.panel) return s.panel;
  if (s.set) return 'correct';
  if (s.move) return entryOf(opened(s), s.move)?.sets.length ? 'movement' : 'not-done';
  return !s.fresh ? 'past' : shortened(opened(s)) ? 'changes-short' : 'changes';
}
