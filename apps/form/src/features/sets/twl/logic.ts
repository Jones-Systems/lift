// One workout, held twice: once on the watch and once on the phone. While the two are in touch every change goes to both. Out of
// touch each keeps its own, and `meet` agrees on one again without losing a set. Pure functions: no screen, no clock, no storage.
export type Side = 'watch' | 'phone';
export type Did = Readonly<{ reps: number; load: number }>;
export type Phase = 'ready' | 'set' | 'rest' | 'over' | 'done';
export type Row = Readonly<{ id: string; move: number; n: number; of: number; plan: Did; did?: Did; by?: Side; /** What it said before it was corrected. */ was?: Did; /** Flagged to sort out later. */ mark?: boolean }>;
export type Track = Readonly<{ phase: Phase; /** The set being done, or the one that comes after this rest. */ at: number; rows: readonly Row[]; draft: Did; left: number; spent: number }>;
export type Clash = Readonly<{ id: string; watch: Did; phone: Did; kept: Side }>;
export type Note = Readonly<{ kind: 'log' | 'fix' | 'mark' | 'meet' | 'pick' | 'plan' | 'parts' | 'end'; text: string; id?: string; back: State }>;
export type Day = 'today' | 'rest' | 'missed';
export type State = Readonly<{
  watch: Track; phone: Track;
  /** The rows both agreed on when they lost touch; null while they are in touch. */ base: readonly Row[] | null;
  clash: Clash | null; /** Sets that came across when they met again. */ joined: readonly string[];
  /** Where Form may show itself outside the app. */ parts: Readonly<{ watch: boolean; lock: boolean; home: boolean }>;
  /** Weights and reps stay off a locked phone and a lowered wrist. */ hide: boolean;
  day: Day; next: Readonly<{ day: string; short: string; time: string; agreed: boolean }>; note: Note | null;
}>;

export type Move = Readonly<{ name: string; short: string; cues: readonly [string, string, string]; pace: readonly [down: number, hold: number, up: number]; paceWords: readonly [string, string, string]; still: string }>;
export const MOVES: readonly Move[] = [
  { name: 'Romanian deadlift', short: 'Deadlift', cues: ['Hips go back first', 'Keep the weights close', 'Stand tall to finish'], pace: [3, 1, 2], paceWords: ['Lower', 'Hold', 'Stand'], still: 'romanian-deadlift' },
  { name: 'Overhead press', short: 'Press', cues: ['Ribs down', 'Press up, not forward', 'Slow on the way down'], pace: [3, 1, 2], paceWords: ['Lower', 'Hold', 'Press'], still: 'overhead-press' },
  { name: 'Bent-over row', short: 'Row', cues: ['Long, flat back', 'Elbows to your pockets', 'Pause at the top'], pace: [3, 1, 2], paceWords: ['Lower', 'Hang', 'Pull'], still: 'bent-over-row' },
  { name: 'Calf raise', short: 'Calves', cues: ['Rise straight up', 'Pause at the top', 'Lower all the way'], pace: [3, 1, 1], paceWords: ['Lower', 'Hold', 'Rise'], still: 'calf-raise' },
];
const PLAN: readonly (readonly [move: number, sets: number, reps: number, load: number])[] = [[0, 3, 10, 50], [1, 3, 8, 20], [2, 3, 10, 45], [3, 2, 12, 0]];
export const WORKOUT = { name: 'Full body', mins: 36 } as const;

/** The completion belongs to the recorded sets, even after the last notice is dismissed. */
export function completion(track: Track) {
  if (track.phase !== 'done') return null;
  const count = track.rows.filter((r) => r.did).length;
  return { title: `${WORKOUT.name}, done`, summary: `${count} ${count === 1 ? 'set' : 'sets'} kept`, repeat: 'Start again' };
}
export const NEXT = { name: 'Upper body', mins: 32, first: 'Overhead press' } as const;
/** Seconds: a rest, and what is left of one when the design is asked to end it. */
export const REST = 90, ALMOST_OVER = 3, STEP = 5, MOST_REPS = 30, MOST_LOAD = 300;

export const newRows = (): Row[] => PLAN.flatMap(([move, of, reps, load]) => Array.from({ length: of }, (_, i) => ({ id: `${move}-${i + 1}`, move, n: i + 1, of, plan: { reps, load } })));
const fresh = (): Track => { const rows = newRows(); return { phase: 'ready', at: 0, rows, draft: rows[0].plan, left: 0, spent: 0 }; };
export const newState = (): State => { const t = fresh(); return { watch: t, phone: t, base: null, clash: null, joined: [], parts: { watch: false, lock: false, home: false }, hide: false, day: 'today', next: { day: 'Thursday', short: 'Thu', time: '8:00', agreed: false }, note: null }; };

export const same = (a?: Did, b?: Did) => a?.reps === b?.reps && a?.load === b?.load;
export const apart = (s: State) => s.base !== null;
export const doneOf = (t: Track) => t.rows.filter((r) => r.did).length;
export const loadText = (load: number) => (load ? `${load} lb` : 'body weight');
export const didText = (d: Did) => (d.load ? `${d.reps} × ${d.load} lb` : `${d.reps} reps`);
export const clockText = (secs: number) => `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`;
/** Today's set number and movement, such as “Set 2 of 3”. */
export const setText = (r: Row) => `Set ${r.n} of ${r.of}`;

/** What the next set starts from: its own plan, with a weight already changed in this movement carried along. */
export function draftFor(rows: readonly Row[], at: number): Did {
  const row = rows[at]; if (!row) return { reps: 0, load: 0 };
  const before = rows.slice(0, at).filter((r) => r.move === row.move && r.did).at(-1);
  return { reps: row.plan.reps, load: before?.did ? before.did.load : row.plan.load };
}
/** The next set that has not been done, looking on from `from`; -1 once all of them are. */
const nextOpen = (rows: readonly Row[], from: number) => { const on = rows.findIndex((r, i) => i >= from && !r.did); return on >= 0 ? on : rows.findIndex((r) => !r.did); };
const clampDid = (d: Did): Did => ({ reps: Math.min(MOST_REPS, Math.max(0, d.reps)), load: Math.min(MOST_LOAD, Math.max(0, d.load)) });
const put = (rows: readonly Row[], id: string, change: (r: Row) => Row) => rows.map((r) => (r.id === id ? change(r) : r));

function logOn(t: Track, side: Side, did: Did): Track {
  if (t.phase === 'done' || !t.rows[t.at]) return t;
  const rows = put(t.rows, t.rows[t.at].id, (r) => ({ ...r, did: clampDid(did), by: side })), at = nextOpen(rows, t.at + 1);
  return at < 0 ? { ...t, rows, at: rows.length - 1, phase: 'done', left: 0 } : { ...t, rows, at, phase: 'rest', left: REST, spent: 0, draft: draftFor(rows, at) };
}
function fixOn(t: Track, id: string, did: Did): Track {
  const rows = put(t.rows, id, (r) => (same(r.did, did) ? r : { ...r, did: clampDid(did), was: r.was ?? r.did, mark: false }));
  return { ...t, rows, draft: t.phase === 'rest' || t.phase === 'over' ? draftFor(rows, t.at) : t.draft };
}

/** Three-way: a side that changed a set since they parted wins it; when both changed it differently the watch stands and it is asked about. */
export function agree(watch: Track, phone: Track, base: readonly Row[]): { track: Track; clash: Clash | null; joined: string[] } {
  let clash: Clash | null = null; const joined: string[] = [];
  const rows = watch.rows.map((w, i): Row => {
    const p = phone.rows[i], b = base[i], onWatch = !same(w.did, b.did) || w.mark !== b.mark, onPhone = !same(p.did, b.did) || p.mark !== b.mark;
    if (onWatch && onPhone && !same(w.did, p.did) && w.did && p.did) { clash = { id: w.id, watch: w.did, phone: p.did, kept: 'watch' }; return w; }
    if (onWatch !== onPhone) joined.push(w.id);
    return onPhone && !onWatch ? p : w;
  });
  const rank: Record<Phase, number> = { ready: 0, rest: 1, over: 2, set: 3, done: 4 };
  const ahead = watch.phase === 'done' || phone.phase === 'done' ? (watch.phase === 'done' ? watch : phone) : phone.at > watch.at || (phone.at === watch.at && rank[phone.phase] > rank[watch.phase]) ? phone : watch;
  const open = nextOpen(rows, ahead.at), at = open < 0 ? rows.length - 1 : open;
  return { track: { ...ahead, rows, at, phase: open < 0 ? 'done' : ahead.phase === 'done' ? 'rest' : ahead.phase, draft: at === ahead.at ? ahead.draft : draftFor(rows, at) }, clash, joined };
}

export type Action =
  | { t: 'start' } | { t: 'log'; side: Side; did?: Did } | { t: 'nudge'; side: Side; field: 'reps' | 'load'; by: number } | { t: 'draft'; side: Side; did: Did }
  | { t: 'go'; side: Side } | { t: 'rest'; side: Side; by: number } | { t: 'fix'; side: Side; id: string; did: Did } | { t: 'mark'; side: Side; id: string } | { t: 'end'; side: Side }
  | { t: 'tick' } | { t: 'late' } | { t: 'part' } | { t: 'meet' } | { t: 'pick'; which: Side } | { t: 'undo' } | { t: 'clear' }
  | { t: 'parts'; parts: Partial<State['parts']>; text?: string } | { t: 'hide'; on: boolean } | { t: 'day'; day: Day } | { t: 'next'; next: Partial<State['next']>; text?: string };

/** Applies a change to one side, and to the other one too while they are in touch. */
const on = (s: State, side: Side, change: (t: Track) => Track): State => {
  const track = change(s[side]); return apart(s) ? { ...s, [side]: track } : { ...s, watch: track, phone: track };
};

/** Takes back the last change and nothing else: a rest that has run on meanwhile keeps its time. */
function undo(s: State, { kind, back }: Note): State {
  if (kind === 'log' || kind === 'end' || kind === 'meet') return { ...back, note: null };
  const rows = (t: Track, b: Track): Track => ({ ...t, rows: b.rows, draft: b.draft }), watch = rows(s.watch, back.watch);
  return { ...s, watch, phone: s.watch === s.phone ? watch : rows(s.phone, back.phone), clash: back.clash, parts: back.parts, next: back.next, note: null };
}
export function act(s: State, a: Action): State {
  switch (a.t) {
    case 'start': { const t: Track = { ...fresh(), phase: 'set' }; return { ...s, watch: t, phone: t, base: null, clash: null, joined: [], note: null, day: 'today' }; }
    case 'log': { const t = s[a.side]; if (t.phase === 'done') return s; const did = a.did ?? t.draft, id = t.rows[t.at].id; return { ...on(s, a.side, (x) => logOn(x, a.side, did)), clash: null, joined: [], note: { kind: 'log', id, text: didText(did), back: s } }; }
    case 'nudge': return on(s, a.side, (t) => ({ ...t, draft: clampDid({ ...t.draft, [a.field]: t.draft[a.field] + a.by * (a.field === 'load' ? STEP : 1) }) }));
    case 'draft': return on(s, a.side, (t) => ({ ...t, draft: clampDid(a.did) }));
    case 'go': return { ...on(s, a.side, (t) => (t.phase === 'done' ? t : { ...t, phase: 'set', left: 0, spent: 0 })), note: null };
    case 'rest': return on(s, a.side, (t) => { if (t.phase !== 'rest' && t.phase !== 'over') return t; const left = Math.max(0, t.left + a.by); return { ...t, left, phase: left ? 'rest' : 'over' }; });
    case 'fix': { const row = s[a.side].rows.find((r) => r.id === a.id); return !row || same(row.did, a.did) ? s : { ...on(s, a.side, (t) => fixOn(t, a.id, a.did)), clash: null, note: { kind: 'fix', id: a.id, text: didText(a.did), back: s } }; }
    case 'mark': return { ...on(s, a.side, (t) => ({ ...t, rows: put(t.rows, a.id, (r) => ({ ...r, mark: !r.mark })) })), note: { kind: 'mark', id: a.id, text: 'Marked for later', back: s } };
    case 'end': return { ...on(s, a.side, (t) => ({ ...t, phase: 'done', left: 0 })), note: { kind: 'end', text: 'Workout ended', back: s } };
    case 'tick': { const step = (t: Track): Track => (t.phase === 'rest' ? { ...t, left: Math.max(0, t.left - 1), phase: t.left <= 1 ? 'over' : 'rest' } : t.phase === 'set' ? { ...t, spent: t.spent + 1 } : t); const watch = step(s.watch); return { ...s, watch, phone: s.watch === s.phone ? watch : step(s.phone) }; }
    case 'late': { const late = (t: Track): Track => (t.phase === 'rest' ? { ...t, left: ALMOST_OVER } : t); return { ...s, watch: late(s.watch), phone: late(s.phone) }; }
    case 'part': return apart(s) ? s : { ...s, base: s.watch.rows, clash: null, joined: [], note: null };
    case 'meet': { if (!s.base) return s; const { track, clash, joined } = agree(s.watch, s.phone, s.base); return { ...s, watch: track, phone: track, base: null, clash, joined, note: null }; }
    case 'pick': { const c = s.clash; if (!c || c.kept === a.which) return s; const did = c[a.which]; return { ...on(s, 'watch', (t) => fixOn(t, c.id, did)), clash: { ...c, kept: a.which }, note: { kind: 'pick', id: c.id, text: didText(did), back: s } }; }
    case 'undo': return s.note ? undo(s, s.note) : s;
    case 'clear': return { ...s, note: null, clash: null, joined: [] };
    case 'parts': return { ...s, parts: { ...s.parts, ...a.parts }, note: a.text ? { kind: 'parts', text: a.text, back: s } : s.note };
    case 'hide': return { ...s, hide: a.on };
    case 'day': return { ...s, day: a.day, note: null, next: a.day === 'rest' ? { day: 'Thursday', short: 'Thu', time: '8:00', agreed: false } : s.next };
    case 'next': return { ...s, next: { ...s.next, ...a.next }, note: a.text ? { kind: 'plan', text: a.text, back: s } : s.note };
  }
}

/** The main states of every version, by the name used in the address. */
export const STATES = ['find', 'start', 'set', 'rest', 'over', 'fix', 'apart', 'again', 'day', 'missed', 'done', 'off'] as const;
export type StateName = (typeof STATES)[number];
export const isStateName = (x: string | null | undefined): x is StateName => (STATES as readonly string[]).includes(x ?? '');

const run = (s: State, ...actions: Action[]) => actions.reduce(act, s);
/** A believable moment for each name, reached through the same actions a person uses. */
export function openingState(name: StateName): State {
  const off = newState(), ready: State = { ...off, parts: { watch: true, lock: true, home: true } };
  const second = run(ready, { t: 'start' }, { t: 'log', side: 'watch' }, { t: 'go', side: 'watch' }), rest = { ...run(second, { t: 'log', side: 'watch' }, { t: 'rest', side: 'watch', by: -28 }) };
  switch (name) {
    case 'find': case 'off': return name === 'off' ? ready : off;
    case 'start': return ready;
    case 'set': return { ...second, note: null };
    case 'rest': case 'fix': return rest;
    case 'over': return run(rest, { t: 'rest', side: 'watch', by: -90 });
    case 'apart': return run(second, { t: 'part' }, { t: 'log', side: 'watch' }, { t: 'rest', side: 'watch', by: -30 });
    case 'again': return run(second, { t: 'part' }, { t: 'log', side: 'watch' }, { t: 'log', side: 'phone', did: { reps: 9, load: 50 } }, { t: 'rest', side: 'watch', by: -40 }, { t: 'meet' });
    case 'day': return act(ready, { t: 'day', day: 'rest' });
    case 'missed': return act(ready, { t: 'day', day: 'missed' });
    case 'done': { let s: State = act(ready, { t: 'start' }); while (s.watch.phase !== 'done') { const row = s.watch.rows[s.watch.at]; s = act(s, { t: 'log', side: 'watch', did: row.id === '1-3' ? { reps: 7, load: 20 } : undefined }); if (row.id === '2-2') s = act(s, { t: 'mark', side: 'watch', id: '2-2' }); if (s.watch.phase !== 'done') s = act(s, { t: 'go', side: 'watch' }); } return { ...s, note: null }; }
  }
}
