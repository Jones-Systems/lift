// Today's workout as a list of sets that can be shared out over parts. Every set belongs to one part, and only a set that
// was logged counts, so stopping half way never loses or invents anything. Pure: the clock comes in with the action.
export type MoveKey = 'reverse-lunge' | 'calf-raise' | 'push-up' | 'lateral-raise' | 'bent-over-row' | 'biceps-curl';
export type Move = {
  id: MoveKey; name: string; group: string; sets: number; reps: number; /** Said after the number of reps. */ side?: string; /** The same, short, beside the controls. */ unit?: string;
  /** Null is bodyweight. */ load: number | null; where: string; step: number; /** About how long one set and its rest take. */ minutes: number;
  cue: string; tips: readonly string[];
};
export const WORKOUT = 'Full body';
export const MOVES: readonly Move[] = [
  { id: 'reverse-lunge', name: 'Reverse lunge', group: 'Legs', sets: 3, reps: 8, side: 'each side', unit: 'reps per side', load: 10, where: 'in each hand', step: 5, minutes: 2.5, cue: 'Drop straight down between your feet.', tips: ['Keep your front foot flat.', 'Let your front knee follow your toes.'] },
  { id: 'calf-raise', name: 'Calf raise', group: 'Legs', sets: 2, reps: 12, load: 10, where: 'in each hand', step: 5, minutes: 1.75, cue: 'Pause at the top, then lower slowly.', tips: ['Rise over your big toe and second toe.', 'Lower until your heels touch.'] },
  { id: 'push-up', name: 'Push-up', group: 'Push', sets: 3, reps: 8, load: null, where: '', step: 5, minutes: 2, cue: 'Head, hips and heels in one line.', tips: ['Point your elbows back, not straight out.', 'Too much today? Put your hands on a bench or a counter.'] },
  { id: 'lateral-raise', name: 'Lateral raise', group: 'Push', sets: 2, reps: 10, load: 5, where: 'in each hand', step: 1, minutes: 2, cue: 'Stop at shoulder height.', tips: ['Lift a little in front of you.', 'Keep your shoulders away from your ears.'] },
  { id: 'bent-over-row', name: 'Bent-over row', group: 'Pull', sets: 3, reps: 10, load: 65, where: 'on the bar', step: 5, minutes: 2, cue: 'Pull the bar to your belly.', tips: ['Keep your back at the same angle.', 'Lead with your elbows.'] },
  { id: 'biceps-curl', name: 'Biceps curl', group: 'Pull', sets: 2, reps: 10, load: 10, where: 'in each hand', step: 5, minutes: 2, cue: 'Lower slower than you lift.', tips: ['Keep your elbows beside your ribs.', 'Turn your palms up as you lift.'] },
];
export const moveOf = (id: MoveKey): Move => MOVES.find((m) => m.id === id)!;

export type Log = { reps: number; load: number | null; at: string };
export type SetRow = { key: string; move: MoveKey; /** Which set of its movement, from 1. */ n: number; part: string; log: Log | null; /** Left out of today by choice. */ out: boolean };
export type Part = { id: string; name: string };
export type Later = 'tomorrow' | 'thursday' | 'out';
export type Screen = 'today' | 'work' | 'done';
/** What just changed, shown in the part it happened in. `stopped` also offers what to do with the rest. */
export type Note = { part: string | null; text: string; stopped?: boolean };
export type State = {
  screen: Screen; sets: readonly SetRow[]; parts: readonly Part[]; /** The part that is open on Today, or being done. */ part: string;
  row: MoveKey | null; draft: { reps: number; load: number | null }; /** A logged set being corrected. */ editing: string | null;
  /** When the rest is over, in ms. */ rest: number | null; asking: boolean; closed: Later | null; note: Note | null; before: State | null; made: number;
};

export const REST_MS = 60_000, MORE_REST_MS = 30_000;
export const left = (r: SetRow): boolean => !r.log && !r.out;
export const inPart = (st: State, part: string): SetRow[] => st.sets.filter((r) => r.part === part);
export const remaining = (st: State, part?: string): SetRow[] => st.sets.filter((r) => left(r) && (part === undefined || r.part === part));
export const doneSets = (st: State): SetRow[] => st.sets.filter((r) => r.log);
export const minutes = (rows: readonly SetRow[]): number => Math.max(1, Math.round(rows.reduce((n, r) => n + moveOf(r.move).minutes, 0)));
export const sets = (n: number): string => `${n} ${n === 1 ? 'set' : 'sets'}`;
export const partName = (st: State, id: string): string => st.parts.find((p) => p.id === id)?.name ?? '';
/** The set to do now in a part. */
export const current = (st: State): SetRow | null => remaining(st, st.part)[0] ?? null;
/** The set the log controls belong to: the one being corrected, or the one to do. */
export const target = (st: State): SetRow | null => st.sets.find((r) => r.key === st.editing) ?? current(st);
export const movesIn = (rows: readonly SetRow[]): MoveKey[] => [...new Set(rows.map((r) => r.move))];
export const loadText = (m: Move, load: number | null): string => (load === null ? 'bodyweight' : `${load} lb ${m.where}`);

/** Movements that go together keep one plain name; otherwise a part is called after what is in it. */
export function nameParts(moves: readonly MoveKey[]): string {
  const groups = [...new Set(moves.map((id) => moveOf(id).group))];
  if (moves.length === MOVES.length) return WORKOUT;
  const words = groups.flatMap((g) => { const all = MOVES.filter((m) => m.group === g), here = all.filter((m) => moves.includes(m.id)); return here.length === all.length ? [g] : here.map((m) => m.name); });
  if (words.length > 2) return 'The rest';
  return words.map((w, i) => (i ? w.toLowerCase() : w)).join(' and ');
}

/** Shares movements out over `k` parts in order, so the longest part is as short as it can be. */
export function share(rows: readonly SetRow[], k: number): MoveKey[][] {
  const moves = movesIn(rows), cost = (ids: readonly MoveKey[]) => rows.filter((r) => ids.includes(r.move)).reduce((n, r) => n + moveOf(r.move).minutes, 0);
  let best: MoveKey[][] = [moves], least = Infinity;
  const cut = (from: number, parts: MoveKey[][]) => {
    if (parts.length === k - 1) { const all = [...parts, moves.slice(from)], long = Math.max(...all.map(cost)); if (long < least) { least = long; best = all; } return; }
    for (let to = from + 1; to <= moves.length - (k - 1 - parts.length); to += 1) cut(to, [...parts, moves.slice(from, to)]);
  };
  cut(0, []);
  return best;
}
/** The ways to divide what is left: in one go, in two or three, or one movement at a time. */
export const choices = (st: State): number[] => { const n = movesIn(remaining(st)).length; return [...new Set([1, 2, 3, n])].filter((k) => k <= n); };
export const openParts = (st: State): Part[] => st.parts.filter((p) => remaining(st, p.id).length > 0);

const draftFor = (st: State, row: SetRow | null): State['draft'] => {
  if (!row) return st.draft;
  if (row.log) return { reps: row.log.reps, load: row.log.load };
  const m = moveOf(row.move), last = st.sets.filter((r) => r.move === row.move && r.log).pop();
  return { reps: m.reps, load: last?.log ? last.log.load : m.load };
};
const withDraft = (st: State): State => ({ ...st, draft: draftFor(st, target(st)) });

/** Puts sets into parts. Sets already done stay in the part they were done in. */
function divide(st: State, k: number): State {
  const rest = remaining(st), groups = share(rest, k); let made = st.made;
  const fresh = groups.map((moves) => { made += 1; return { id: `p${made}`, name: moves.length > 2 && doneSets(st).length ? 'The rest' : nameParts(moves), moves }; });
  const moved = rest.map((r) => ({ ...r, part: fresh.find((p) => p.moves.includes(r.move))!.id })), kept = st.sets.filter((r) => !left(r));
  const parts = [...st.parts.filter((p) => kept.some((r) => r.part === p.id)), ...fresh.map(({ id, name }) => ({ id, name }))];
  return { ...st, sets: [...kept, ...moved], parts, part: fresh[0]?.id ?? st.part, made, row: null };
}
/** Moves what is left of some movements to another part, where they come last. */
function carry(st: State, from: string, to: string, move?: MoveKey): State {
  const going = (r: SetRow) => left(r) && r.part === from && (!move || r.move === move);
  const moved = st.sets.filter(going).map((r) => ({ ...r, part: to }));
  const next = [...st.sets.filter((r) => !going(r)), ...moved];
  return { ...st, sets: next, parts: st.parts.filter((p) => next.some((r) => r.part === p.id)) };
}
const nextOpen = (st: State): string => (remaining(st, st.part).length ? st.part : openParts(st)[0]?.id ?? st.part);

export function fresh(): State {
  const rows = MOVES.flatMap((m) => Array.from({ length: m.sets }, (_, i): SetRow => ({ key: `${m.id}-${i + 1}`, move: m.id, n: i + 1, part: 'p1', log: null, out: false })));
  return withDraft({ screen: 'today', sets: rows, parts: [{ id: 'p1', name: WORKOUT }], part: 'p1', row: null, draft: { reps: 0, load: null }, editing: null, rest: null, asking: false, closed: null, note: null, before: null, made: 1 });
}

export type Action =
  | { type: 'split'; into: number } | { type: 'open'; part: string } | { type: 'row'; move: MoveKey; part: string } | { type: 'did'; move: MoveKey; at: string }
  | { type: 'carry'; to: string; move?: MoveKey } | { type: 'leave-out'; move?: MoveKey }
  | { type: 'start'; part?: string } | { type: 'log'; at: string; now: number } | { type: 'rest-over' } | { type: 'more-rest'; now: number }
  | { type: 'edit'; key: string } | { type: 'reps'; by: number } | { type: 'load'; by: number }
  | { type: 'stop' } | { type: 'later' } | { type: 'ask' } | { type: 'keep-open' } | { type: 'close'; later: Later } | { type: 'undo' };

export const LATER: Record<Later, { label: string; short: string; after: (n: number) => string }> = {
  tomorrow: { label: 'Do them tomorrow', short: 'Tomorrow', after: (n) => `The other ${n === 1 ? 'one is' : `${n} are`} set for tomorrow.` },
  thursday: { label: 'Add them to Thursday’s workout', short: 'Thursday', after: (n) => `The other ${n === 1 ? 'one is' : `${n} are`} part of Thursday’s workout now.` },
  out: { label: 'Leave them out', short: 'Left out', after: (n) => `You left the other ${n === 1 ? 'one' : n} out.` },
};

export function reducer(st: State, a: Action): State {
  const undoable = (next: State, note: Note | null): State => ({ ...next, note, before: { ...st, before: null } });
  switch (a.type) {
    case 'split': return withDraft({ ...divide(st, a.into), note: null, before: null });
    case 'open': return withDraft({ ...st, part: a.part, row: null, asking: false });
    case 'row': return withDraft({ ...st, part: a.part, asking: false, row: st.row === a.move && st.part === a.part ? null : a.move });
    // Done away from the phone: the sets count as planned, and can be taken back.
    case 'did': {
      const m = moveOf(a.move), log: Log = { reps: m.reps, load: m.load, at: a.at };
      const next = { ...st, sets: st.sets.map((r) => (left(r) && r.part === st.part && r.move === a.move ? { ...r, log } : r)), row: null };
      return undoable(withDraft({ ...next, part: nextOpen(next) }), { part: st.part, text: `${m.name} marked done.` });
    }
    case 'carry': {
      const n = remaining(st, st.part).filter((r) => !a.move || r.move === a.move).length, from = partName(st, st.part), what = a.move ? moveOf(a.move).name : sets(n);
      const next = carry(st, st.part, a.to, a.move);
      return undoable(withDraft({ ...next, part: a.to, row: null }), { part: a.to, text: `${what} moved here from ${from}.` });
    }
    case 'leave-out': {
      const gone = (r: SetRow) => left(r) && r.part === st.part && (!a.move || r.move === a.move), n = st.sets.filter(gone).length;
      const next = { ...st, sets: st.sets.map((r) => (gone(r) ? { ...r, out: true } : r)), row: null };
      return undoable(withDraft({ ...next, part: nextOpen(next) }), { part: st.part, text: `${a.move ? moveOf(a.move).name : sets(n)} left out today.` });
    }
    case 'start': { const part = a.part ?? st.part; return withDraft({ ...st, screen: 'work', part, row: null, editing: null, rest: null, note: null, before: null, asking: false }); }
    case 'log': {
      const row = target(st); if (!row) return st;
      const log: Log = { ...st.draft, at: row.log?.at ?? a.at }, next = { ...st, sets: st.sets.map((r) => (r.key === row.key ? { ...r, log } : r)), editing: null };
      if (row.log) return withDraft(undoable(next, { part: st.part, text: `Set ${row.n} changed` }));
      const over = !remaining(next, st.part).length;
      return withDraft(undoable({ ...next, screen: over ? 'done' : 'work', rest: over ? null : a.now + REST_MS }, { part: st.part, text: `Set ${row.n} logged` }));
    }
    case 'rest-over': return { ...st, rest: null };
    case 'more-rest': return { ...st, rest: Math.max(a.now, st.rest ?? a.now) + MORE_REST_MS };
    case 'edit': return withDraft({ ...st, editing: st.editing === a.key || !st.sets.find((r) => r.key === a.key)?.log ? null : a.key });
    case 'reps': return { ...st, draft: { ...st.draft, reps: Math.min(50, Math.max(1, st.draft.reps + a.by)) } };
    case 'load': {
      const m = target(st); if (!m) return st;
      const v = (st.draft.load ?? 0) + a.by * moveOf(m.move).step;
      return { ...st, draft: { ...st.draft, load: v <= 0 ? null : v } };
    }
    case 'stop': {
      const n = inPart(st, st.part).filter((r) => r.log).length;
      return withDraft({ ...st, screen: 'today', rest: null, editing: null, before: null, note: n ? { part: st.part, text: `You stopped after ${sets(n)}. ${n === 1 ? 'It counts' : 'They count'}.`, stopped: true } : null });
    }
    case 'later': return withDraft({ ...st, screen: 'today', part: nextOpen(st), note: null, before: null });
    case 'ask': return { ...st, asking: true, row: null, note: null };
    case 'keep-open': return { ...st, asking: false };
    case 'close': return undoable({ ...st, asking: false, closed: a.later }, { part: null, text: LATER[a.later].after(remaining(st).length) });
    case 'undo': return st.before ? { ...st.before, note: st.before.note?.stopped ? st.before.note : null } : st;
  }
}

export const clock = (d: Date): string => `${d.getHours() % 12 || 12}:${String(d.getMinutes()).padStart(2, '0')} ${d.getHours() < 12 ? 'am' : 'pm'}`;

/** The states a link can open. Each is reached by the same actions a person would take. */
export const STATES = ['today', 'parts', 'detail', 'work', 'rest', 'stopped', 'moved', 'part-done', 'halfway', 'enough', 'closed', 'all-done', 'finished'] as const;
export type StateName = (typeof STATES)[number];
export function stateFor(name: string | null | undefined, now: number): State {
  let st = fresh(); const go = (...list: Action[]) => { st = list.reduce(reducer, st); };
  const log = (n: number, at: string) => { for (let i = 0; i < n; i += 1) go({ type: 'log', at, now }, { type: 'rest-over' }); };
  const legs = () => { go({ type: 'split', into: 3 }, { type: 'start' }); log(5, '8:12 am'); };
  switch (name as StateName) {
    case 'parts': go({ type: 'split', into: 3 }); break;
    case 'detail': go({ type: 'split', into: 3 }); go({ type: 'row', move: 'calf-raise', part: st.part }); break;
    case 'work': go({ type: 'split', into: 3 }, { type: 'start' }); break;
    case 'rest': go({ type: 'split', into: 3 }, { type: 'start' }, { type: 'log', at: '8:04 am', now }); break;
    case 'stopped': go({ type: 'split', into: 3 }, { type: 'start' }); log(2, '8:07 am'); go({ type: 'stop' }); break;
    case 'moved': go({ type: 'split', into: 3 }, { type: 'start' }); log(2, '8:07 am'); go({ type: 'stop' }, { type: 'carry', to: st.parts[1].id }); break;
    case 'part-done': legs(); break;
    case 'halfway': legs(); go({ type: 'later' }); break;
    case 'enough': legs(); go({ type: 'later' }, { type: 'ask' }); break;
    case 'closed': legs(); go({ type: 'later' }, { type: 'ask' }, { type: 'close', later: 'tomorrow' }); break;
    case 'all-done': case 'finished':
      legs(); go({ type: 'later' }, { type: 'start' }); log(5, '12:40 pm'); go({ type: 'later' }, { type: 'start' }); log(5, '5:15 pm');
      if (name === 'finished') go({ type: 'later' }); break;
    default: break;
  }
  return st;
}
/** The name a page that frames this flow shows for the screen. */
export function screenName(st: State): string {
  const over = !remaining(st).length;
  if (st.screen === 'work') return st.rest ? 'Rest between sets' : 'Doing a part';
  if (st.screen === 'done') return over ? 'All sets done' : 'Part done';
  if (st.closed) return 'Finished for today';
  if (over) return 'Today, all done';
  if (st.asking) return 'Enough for today';
  if (st.note?.stopped) return 'Stopped part way';
  return doneSets(st).length ? 'Today, part done' : openParts(st).length > 1 ? 'Today in parts' : 'Today';
}
