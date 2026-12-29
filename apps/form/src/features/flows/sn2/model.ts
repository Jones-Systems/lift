// The day, its moments and the running snack. One minute is one move, so minutes are whole numbers everywhere: a moment of
// three minutes has three moves, a snack stopped after two of them counts two, and a week is the sum of its days.

export type Kit = 'support' | 'dumbbells' | 'floor';
export type MoveId = 'squat' | 'reverse-lunge' | 'calf-raise' | 'push-up' | 'biceps-curl' | 'lateral-raise';
export type Days = 'every' | 'weekdays';
/** A gap in an ordinary day that the person chose. `at` is minutes after midnight and only orders the day. */
export type Moment = { id: string; name: string; at: number; minutes: number; kit: readonly Kit[]; days: Days };
/** One moment on one day. `done` counts whole minutes. */
export type Slot = {
  key: string; moment: string | null; name: string; at: number; kit: readonly Kit[]; moves: readonly MoveId[]; done: number;
  state: 'open' | 'done' | 'skipped'; /** Where it was before the person moved it. */ from?: string;
};
export type Feel = 'less' | 'right' | 'more';
export type Session = { key: string; index: number; phase: 'ready' | 'work'; left: number; paused: boolean; finished: number };
export type Screen = 'pick' | 'hand' | 'day' | 'snack' | 'week';
export type Panel = null | { kind: 'later' } | { kind: 'swap'; index: number } | { kind: 'feel' } | { kind: 'felt'; feel: Feel };
/** What just changed and the way back, shown where it happened. */
export type Change = { where: string; text: string; back: Pick<State, 'moments' | 'week'> & { open: string | null } };
export type State = {
  screen: Screen; first: boolean; moments: readonly Moment[]; week: readonly (readonly Slot[])[]; open: string | null; panel: Panel;
  session: Session | null; change: Change | null; day: number; extras: number; /** The moments before editing began. */ before: State['moments'] | null;
};

/** The sample day: Thursday, a little after noon. */
export const TODAY = 3, NOW = 12 * 60 + 20;
export const READY_SECONDS = 8, WORK_SECONDS = 60, MOST_MINUTES = 5;
export const DAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'] as const;

export type MoveInfo = { id: MoveId; name: string; needs: Kit | null; /** What to do before the minute starts. */ ready: string; /** What to do in the minute. */ dose: string; cues: readonly [string, string]; load: 'Bodyweight' | 'Light dumbbells' };
export const MOVES: Readonly<Record<MoveId, MoveInfo>> = {
  'squat': { id: 'squat', name: 'Squat', needs: null, ready: 'Feet a little wider than your hips', dose: '8 to 12', cues: ['Sit back and down, only as low as feels fine', 'Keep your whole foot on the floor'], load: 'Bodyweight' },
  'calf-raise': { id: 'calf-raise', name: 'Calf raise', needs: null, ready: 'Stand tall, feet under your hips', dose: '10 to 15', cues: ['Rise, pause at the top, lower slowly', 'Press through your big toe'], load: 'Bodyweight' },
  'reverse-lunge': { id: 'reverse-lunge', name: 'Reverse lunge', needs: 'support', ready: 'Stand beside the counter, one hand on it', dose: '5 each side', cues: ['Step back and drop straight down', 'Front foot stays flat'], load: 'Bodyweight' },
  'push-up': { id: 'push-up', name: 'Push-up', needs: 'floor', ready: 'Get down to the floor. Knees down is fine', dose: '5 to 10', cues: ['Head, hips and heels in one line', 'Lower slowly, then press away'], load: 'Bodyweight' },
  'biceps-curl': { id: 'biceps-curl', name: 'Biceps curl', needs: 'dumbbells', ready: 'Pick up your dumbbells', dose: '8 to 12', cues: ['Elbows stay beside your ribs', 'Lower slower than you lift'], load: 'Light dumbbells' },
  'lateral-raise': { id: 'lateral-raise', name: 'Lateral raise', needs: 'dumbbells', ready: 'Pick up your lightest dumbbells', dose: '8 to 10', cues: ['Stop at shoulder height', 'Shoulders stay away from your ears'], load: 'Light dumbbells' },
};
export const KITS: readonly { id: Kit; name: string }[] = [{ id: 'support', name: 'Counter' }, { id: 'dumbbells', name: 'Dumbbells' }, { id: 'floor', name: 'Clear floor' }];

/** Moments most days already have. */
export const IDEAS: readonly Moment[] = [
  { id: 'kettle', name: 'While the kettle boils', at: 7 * 60 + 15, minutes: 2, kit: ['support'], days: 'every' },
  { id: 'work', name: 'Before work', at: 8 * 60 + 15, minutes: 3, kit: ['dumbbells'], days: 'weekdays' },
  { id: 'lunch', name: 'Before lunch', at: 12 * 60 + 30, minutes: 3, kit: ['floor'], days: 'every' },
  { id: 'afternoon', name: 'Mid-afternoon', at: 15 * 60 + 30, minutes: 2, kit: [], days: 'weekdays' },
  { id: 'dinner', name: 'While dinner cooks', at: 18 * 60 + 15, minutes: 4, kit: ['support'], days: 'every' },
  { id: 'evening', name: 'Before you sit down for the evening', at: 20 * 60, minutes: 2, kit: ['floor'], days: 'every' },
];

/** What can be done with what is to hand, in an order that never repeats a move straight away. */
export function choices(kit: readonly Kit[]): MoveId[] {
  const legs: MoveId[] = kit.includes('support') ? ['squat', 'reverse-lunge', 'calf-raise'] : ['squat', 'calf-raise'];
  const upper: MoveId[] = [...(kit.includes('floor') ? ['push-up' as const] : []), ...(kit.includes('dumbbells') ? ['biceps-curl' as const, 'lateral-raise' as const] : [])];
  const out: MoveId[] = [];
  for (let i = 0; i < Math.max(legs.length, upper.length); i += 1) { if (legs[i]) out.push(legs[i]); if (upper[i]) out.push(upper[i]); }
  return out;
}
export const movesFor = (kit: readonly Kit[], minutes: number): MoveId[] => { const all = choices(kit); return Array.from({ length: minutes }, (_, i) => all[i % all.length]); };
/** Keeps the moves the person already sees wherever they still fit what is to hand. */
const refit = (moves: readonly MoveId[], kit: readonly Kit[], minutes: number, added?: Kit): MoveId[] => {
  if (added) return movesFor(kit, minutes);
  const plain = movesFor(kit, minutes);
  return plain.map((move, i) => (moves[i] && choices(kit).includes(moves[i]) ? moves[i] : move));
};

const runsOn = (m: Moment, day: number) => m.days === 'every' || day < 5;
const slotOf = (m: Moment, day: number): Slot => ({ key: `${m.id}-${day}`, moment: m.id, name: m.name, at: m.at, kit: m.kit, moves: movesFor(m.kit, m.minutes), done: 0, state: 'open' });
const byTime = (a: Slot, b: Slot) => a.at - b.at;
const planDay = (moments: readonly Moment[], day: number): Slot[] => moments.filter((m) => runsOn(m, day)).map((m) => slotOf(m, day)).sort(byTime);

/** Puts changed moments into today and the days ahead. Anything already done, moved or added by hand stays. */
function replan(week: State['week'], was: readonly Moment[], moments: readonly Moment[]): Slot[][] {
  return week.map((slots, day) => {
    if (day < TODAY) return [...slots];
    const kept = slots.filter((s) => s.moment === null || s.state !== 'open' || s.done > 0 || s.from);
    const fresh = planDay(moments, day).filter((s) => !kept.some((k) => k.moment === s.moment));
    const same = fresh.map((s) => { const old = was.find((m) => m.id === s.moment), now = moments.find((m) => m.id === s.moment); return old === now ? slots.find((k) => k.key === s.key) ?? s : s; });
    // A moment taken out of one day by hand stays out unless the moment itself changed.
    return [...kept, ...same.filter((s) => { const old = was.find((m) => m.id === s.moment); return !old || old !== moments.find((m) => m.id === s.moment) || slots.some((k) => k.key === s.key); })].sort(byTime);
  });
}

export const minutesOf = (s: Slot) => s.moves.length;
export const doneOn = (slots: readonly Slot[]) => slots.reduce((n, s) => n + s.done, 0);
export const plannedOn = (slots: readonly Slot[]) => slots.reduce((n, s) => n + (s.state === 'open' ? minutesOf(s) : s.done), 0);
export const doneInWeek = (week: State['week']) => week.reduce((n, d) => n + doneOn(d), 0);
export const minutes = (n: number) => `${n} ${n === 1 ? 'minute' : 'minutes'}`;
export function clock(at: number): string { const h = Math.floor(at / 60), m = at % 60; return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`; }
export const slotAt = (s: State, key: string | null): Slot | undefined => s.week.flat().find((x) => x.key === key);
const nextOpen = (slots: readonly Slot[]) => slots.find((s) => s.state === 'open')?.key ?? null;

/** How often each moment has happened up to and including today. A day still under way only counts once it is done. */
export function record(s: State): { moment: Moment; kept: number; of: number }[] {
  return s.moments.map((moment) => {
    const slots = s.week.slice(0, TODAY + 1).flatMap((d, day) => d.filter((x) => x.moment === moment.id && (day < TODAY || x.done > 0)));
    return { moment, kept: slots.filter((x) => x.done > 0).length, of: slots.length };
  });
}

/** Other times today for a moment that did not fit. Only times still ahead, and never one on top of another moment. */
export function laterToday(s: State, key: string): { name: string; at: number }[] {
  const taken = s.week[TODAY].filter((x) => x.key !== key && x.state === 'open').map((x) => x.at), from = slotAt(s, key)?.at ?? NOW;
  return [{ name: 'This afternoon', at: 15 * 60 }, { name: 'Early evening', at: 17 * 60 + 30 }, { name: 'This evening', at: 20 * 60 }]
    .filter((t) => t.at > Math.max(NOW, from) && !taken.some((x) => Math.abs(x - t.at) < 30)).slice(0, 2);
}

export type Action =
  | { type: 'toggle-moment'; id: string } | { type: 'add-own'; name: string; at: number }
  | { type: 'moment'; id: string; patch: Partial<Pick<Moment, 'minutes' | 'kit' | 'at' | 'days'>> }
  | { type: 'go'; screen: Screen } | { type: 'edit' } | { type: 'cancel-edit' } | { type: 'use-day' }
  | { type: 'open'; key: string | null } | { type: 'panel'; panel: Panel }
  | { type: 'length'; key: string; by: number } | { type: 'kit'; key: string; kit: Kit } | { type: 'swap'; key: string; index: number; move: MoveId }
  | { type: 'later'; key: string; name: string; at: number } | { type: 'tomorrow'; key: string } | { type: 'skip'; key: string } | { type: 'enough'; key: string } | { type: 'did-it'; key: string } | { type: 'take-back'; key: string } | { type: 'bring-back'; key: string }
  | { type: 'now' } | { type: 'drop-now' }
  | { type: 'start'; key: string } | { type: 'tick'; seconds: number } | { type: 'next' } | { type: 'pause' } | { type: 'resume' } | { type: 'leave' } | { type: 'stop' }
  | { type: 'feel'; feel: Feel } | { type: 'keep-time'; key: string } | { type: 'pick-day'; day: number } | { type: 'drop-moment'; id: string } | { type: 'shorten-moment'; id: string } | { type: 'undo' };

const change = (s: State, where: string, text: string): Change => ({ where, text, back: { moments: s.moments, week: s.week, open: s.open } });
const edit = (s: State, key: string, f: (x: Slot) => Slot): State['week'] => s.week.map((d) => (d.some((x) => x.key === key) ? d.map((x) => (x.key === key ? f(x) : x)).sort(byTime) : d));
const withMoments = (s: State, moments: readonly Moment[]): State => ({ ...s, moments: [...moments].sort((a, b) => a.at - b.at) });

/** The minutes that count if the snack stops now: every finished one, and the one under way once half of it is done. */
export const keepNow = (x: Session) => x.finished + (x.phase === 'work' && x.left <= WORK_SECONDS / 2 ? 1 : 0);

/** Writes the minutes into the day and goes back to it. */
function finish(s: State, count: number): State {
  const x = s.session, slot = x && slotAt(s, x.key); if (!x || !slot) return { ...s, session: null, screen: 'day' };
  const total = Math.min(minutesOf(slot), count), whole = total === minutesOf(slot);
  if (!total) return { ...s, session: null, screen: 'day', open: x.key, panel: null, change: null };
  const week = edit(s, x.key, (y) => ({ ...y, name: x.key.startsWith('now') ? 'A spare few minutes' : y.name, done: total, state: whole ? 'done' : 'open' }));
  return { ...s, week, session: null, screen: 'day', day: TODAY, open: x.key, panel: whole ? { kind: 'feel' } : null, change: change(s, x.key, `${minutes(total - slot.done)} added`) };
}
/** Puts a waiting snack's minutes in the day before something else needs its place. */
const settle = (s: State): State => (s.session ? { ...finish(s, keepNow(s.session)), screen: s.screen, panel: null, change: null } : s);
function advance(s: State): State {
  const x = s.session, slot = x && slotAt(s, x.key); if (!x || !slot) return s;
  if (x.phase === 'ready') return { ...s, session: { ...x, phase: 'work', left: WORK_SECONDS, paused: false } };
  const finished = x.finished + 1;
  return finished >= minutesOf(slot) ? finish(s, finished) : { ...s, session: { ...x, finished, index: finished, phase: 'ready', left: READY_SECONDS, paused: false } };
}

export function reducer(now: State, a: Action): State {
  const s = a.type === 'edit' || a.type === 'drop-moment' || a.type === 'shorten-moment' || (a.type === 'start' && now.session?.key !== a.key) ? settle(now) : now;
  switch (a.type) {
    case 'toggle-moment': {
      const on = s.moments.some((m) => m.id === a.id), idea = s.before?.find((m) => m.id === a.id) ?? IDEAS.find((m) => m.id === a.id);
      return on ? { ...s, moments: s.moments.filter((m) => m.id !== a.id) } : idea ? withMoments(s, [...s.moments, idea]) : s;
    }
    case 'add-own': { const name = a.name.trim().slice(0, 40); return name ? withMoments({ ...s, extras: s.extras + 1 }, [...s.moments, { id: `own${s.extras}`, name, at: a.at, minutes: 2, kit: [], days: 'every' }]) : s; }
    case 'moment': return { ...s, moments: s.moments.map((m) => (m.id === a.id ? { ...m, ...a.patch, minutes: Math.min(MOST_MINUTES, Math.max(1, a.patch.minutes ?? m.minutes)) } : m)) };
    case 'go': return { ...s, screen: a.screen, panel: null, change: null };
    case 'edit': return { ...s, screen: 'pick', before: s.moments, panel: null, change: null };
    case 'cancel-edit': return { ...s, screen: 'day', moments: s.before ?? s.moments, before: null };
    case 'use-day': {
      const week = replan(s.week, s.before ?? [], s.moments), saved = { ...s, week, first: false, before: null, screen: 'day' as const, day: TODAY, panel: null };
      const kept = s.open && week[TODAY].some((x) => x.key === s.open && x.state === 'open') ? s.open : null;
      return { ...saved, open: kept ?? week[TODAY].find((x) => x.state === 'open' && x.at >= NOW)?.key ?? nextOpen(week[TODAY]) };
    }
    case 'open': return { ...s, open: a.key, panel: null, change: s.change?.where === a.key ? s.change : null };
    case 'panel': return { ...s, panel: a.panel };
    case 'length': return { ...s, panel: null, week: edit(s, a.key, (x) => { const n = Math.min(MOST_MINUTES, Math.max(Math.max(1, x.done + (x.done ? 1 : 0)), minutesOf(x) + a.by)); return { ...x, moves: n < minutesOf(x) ? x.moves.slice(0, n) : [...x.moves, ...refit(x.moves, x.kit, n).slice(minutesOf(x))] }; }) };
    case 'kit': return { ...s, panel: null, week: edit(s, a.key, (x) => { const has = x.kit.includes(a.kit), kit = has ? x.kit.filter((k) => k !== a.kit) : [...x.kit, a.kit], next = refit(x.moves, kit, minutesOf(x), has ? undefined : a.kit); return { ...x, kit, moves: [...x.moves.slice(0, x.done), ...next.slice(x.done)] }; }) };
    case 'swap': return { ...s, panel: null, week: edit(s, a.key, (x) => ({ ...x, moves: x.moves.map((m, i) => (i === a.index ? a.move : m)) })) };
    case 'later': { const x = slotAt(s, a.key); return x ? { ...s, open: null, change: change(s, a.key, `Moved from ${lower(x.name)}`), panel: null, week: edit(s, a.key, (y) => ({ ...y, name: a.name, at: a.at, from: x.name })) } : s; }
    case 'tomorrow': {
      const x = slotAt(s, a.key); if (!x || TODAY > 5) return s;
      const extra: Slot = { ...x, key: `${x.key}-again`, moment: null, name: `${x.name}, from ${DAY_NAMES[TODAY]}`, moves: x.moves.slice(x.done), done: 0 };
      const week = edit(s, a.key, (y) => ({ ...y, state: 'skipped' })).map((d, i) => (i === TODAY + 1 ? [...d, extra].sort(byTime) : d));
      return { ...s, change: change(s, a.key, 'Moved to tomorrow'), panel: null, week, open: null };
    }
    case 'skip': { const day = s.week.findIndex((d) => d.some((x) => x.key === a.key)), week = edit(s, a.key, (y) => ({ ...y, state: 'skipped' })); return { ...s, change: change(s, a.key, day === TODAY ? 'Skipped today' : 'Taken out'), panel: null, week, open: day === TODAY ? null : s.open }; }
    case 'enough': return { ...s, change: change(s, a.key, 'Finished there'), panel: null, week: edit(s, a.key, (y) => ({ ...y, state: 'done', moves: y.moves.slice(0, y.done) })), open: null };
    // Done away from the phone, or counted by mistake.
    case 'did-it': return { ...s, change: change(s, a.key, 'Counted'), panel: { kind: 'feel' }, week: edit(s, a.key, (y) => ({ ...y, state: 'done', done: minutesOf(y) })) };
    case 'take-back': return { ...s, change: change(s, a.key, 'Taken back'), panel: null, week: edit(s, a.key, (y) => ({ ...y, state: 'open', done: 0 })) };
    case 'bring-back': return { ...s, change: null, panel: null, week: edit(s, a.key, (y) => ({ ...y, state: 'open' })), open: a.key };
    case 'now': {
      const key = `now-${s.extras}`, slot: Slot = { key, moment: null, name: 'Right now', at: NOW, kit: [], moves: movesFor([], 2), done: 0, state: 'open' };
      return { ...s, extras: s.extras + 1, open: key, panel: null, change: null, week: s.week.map((d, i) => (i === TODAY ? [...d, slot].sort(byTime) : d)) };
    }
    case 'drop-now': { const week = s.week.map((d) => d.filter((x) => x.key !== s.open)); return { ...s, week, panel: null, open: nextOpen(week[TODAY]) }; }
    case 'start': {
      const x = slotAt(s, a.key); if (!x || x.state !== 'open') return s;
      if (s.session?.key === a.key) return { ...s, screen: 'snack', session: { ...s.session, paused: false } };
      return { ...s, screen: 'snack', panel: null, change: null, open: a.key, session: { key: a.key, index: x.done, finished: x.done, phase: 'ready', left: READY_SECONDS, paused: false } };
    }
    case 'tick': {
      if (!s.session || s.session.paused || s.screen !== 'snack') return s;
      const left = s.session.left - a.seconds; return left > 0 ? { ...s, session: { ...s.session, left } } : advance(s);
    }
    case 'next': return advance(s);
    case 'pause': return s.session ? { ...s, session: { ...s.session, paused: true } } : s;
    case 'resume': return s.session ? { ...s, session: { ...s.session, paused: false } } : s;
    case 'leave': return s.session ? { ...s, screen: 'day', open: s.session.key, session: { ...s.session, paused: true } } : s;
    case 'stop': return s.session ? finish(s, keepNow(s.session)) : s;
    case 'feel': {
      const x = slotAt(s, s.open), m = x && s.moments.find((y) => y.id === x.moment);
      if (!x || !m || a.feel === 'right') return { ...s, panel: { kind: 'felt', feel: a.feel }, change: null };
      const length = Math.min(MOST_MINUTES, Math.max(1, m.minutes + (a.feel === 'more' ? 1 : -1))), moments = s.moments.map((y) => (y.id === m.id ? { ...y, minutes: length } : y));
      return { ...s, moments, week: replan(s.week, s.moments, moments), panel: { kind: 'felt', feel: a.feel }, change: length === m.minutes ? null : change(s, x.key, `${x.name} is ${minutes(length)} from tomorrow.`) };
    }
    // A spare few minutes that worked becomes one of the day's own moments.
    case 'keep-time': {
      const x = slotAt(s, a.key); if (!x || x.moment) return s;
      const own: Moment = { id: `own${s.extras}`, name: 'A few minutes at midday', at: x.at, minutes: minutesOf(x), kit: x.kit, days: 'every' }, moments = [...s.moments, own].sort((p, q) => p.at - q.at);
      const week = replan(edit(s, a.key, (y) => ({ ...y, moment: own.id, name: own.name })), s.moments, moments);
      return { ...s, extras: s.extras + 1, moments, week, panel: { kind: 'felt', feel: 'right' }, change: change(s, a.key, 'It’s in your day from tomorrow.') };
    }
    case 'pick-day': return { ...s, day: a.day, change: null };
    case 'drop-moment': { const moments = s.moments.filter((m) => m.id !== a.id); return afterMoments(s, moments, `${s.moments.find((m) => m.id === a.id)?.name} is out of your day.`); }
    case 'shorten-moment': { const moments = s.moments.map((m) => (m.id === a.id ? { ...m, minutes: 1 } : m)); return afterMoments(s, moments, `${s.moments.find((m) => m.id === a.id)?.name} is now one minute.`); }
    case 'undo': return s.change ? { ...s, moments: s.change.back.moments, week: s.change.back.week, open: s.change.back.open, change: null, panel: s.panel?.kind === 'felt' ? { kind: 'feel' } : null } : s;
  }
}
function afterMoments(s: State, moments: readonly Moment[], text: string): State {
  const week = replan(s.week, s.moments, moments);
  return { ...s, moments, week, change: change(s, 'week', text), open: slotAt({ ...s, week }, s.open)?.state === 'open' ? s.open : nextOpen(week[TODAY]) };
}
export const lower = (name: string) => name.charAt(0).toLowerCase() + name.slice(1);

/* ---------------- sample days ---------------- */

const empty: State = { screen: 'pick', first: true, moments: [], week: DAY_NAMES.map(() => []), open: null, panel: null, session: null, change: null, day: TODAY, extras: 1, before: null };
/** Minutes done on each day so far, in the order kettle, work, lunch, dinner. */
const SO_FAR = [[2, 3, 3, 0], [2, 0, 3, 0], [2, 3, 0, 0], [2, 3]] as const;
function usual(): State {
  const moments = ['kettle', 'work', 'lunch', 'dinner'].map((id) => IDEAS.find((m) => m.id === id)!);
  const week = DAY_NAMES.map((_, day) => planDay(moments, day).map((x, i): Slot => { const done = SO_FAR[day]?.[i] ?? 0; return { ...x, done, state: done ? 'done' : day < TODAY ? 'skipped' : 'open' }; }));
  return { ...empty, screen: 'day', first: false, moments, week, open: `lunch-${TODAY}` };
}
const LUNCH = `lunch-${TODAY}`;
const run = (s: State, ...actions: Action[]) => actions.reduce(reducer, s);

/** Every main state by the name the address uses. An unknown name opens the day. */
export const STATES: Readonly<Record<string, () => State>> = {
  start: () => empty,
  picked: () => run(empty, { type: 'toggle-moment', id: 'kettle' }, { type: 'toggle-moment', id: 'lunch' }, { type: 'toggle-moment', id: 'dinner' }),
  hand: () => run(STATES.picked(), { type: 'go', screen: 'hand' }),
  day: usual,
  now: () => run(usual(), { type: 'now' }),
  later: () => run(usual(), { type: 'panel', panel: { kind: 'later' } }),
  moved: () => run(usual(), { type: 'later', key: LUNCH, name: 'This afternoon', at: 15 * 60 }),
  swap: () => run(usual(), { type: 'panel', panel: { kind: 'swap', index: 1 } }),
  ready: () => run(usual(), { type: 'start', key: LUNCH }),
  snack: () => run(usual(), { type: 'start', key: LUNCH }, { type: 'next' }),
  paused: () => run(usual(), { type: 'start', key: LUNCH }, { type: 'next' }, { type: 'next' }, { type: 'next' }, { type: 'tick', seconds: 18 }, { type: 'pause' }),
  waiting: () => run(STATES.paused(), { type: 'leave' }),
  part: () => run(STATES.paused(), { type: 'stop' }),
  done: () => run(usual(), { type: 'start', key: LUNCH }, ...Array.from({ length: 6 }, (): Action => ({ type: 'next' }))),
  week: () => run(usual(), { type: 'go', screen: 'week' }),
  friday: () => run(usual(), { type: 'go', screen: 'week' }, { type: 'pick-day', day: TODAY + 1 }),
  edit: () => run(usual(), { type: 'edit' }),
};
export const launch = (name: string | null | undefined): State => (STATES[name ?? ''] ?? STATES.day)();

/** What the screen is called, for a page that frames this one. */
export function screenName(s: State): string {
  if (s.screen === 'pick') return s.first ? 'Pick your moments' : 'Change your day';
  if (s.screen === 'hand') return 'What’s to hand';
  if (s.screen === 'week') return s.day === TODAY ? 'This week' : `This week, ${DAY_NAMES[s.day]}`;
  if (s.screen === 'snack') return s.session?.paused ? 'Snack paused' : s.session?.phase === 'ready' ? 'Get ready' : 'Snack';
  if (s.session) return 'Your day, snack waiting';
  if (s.panel?.kind === 'later') return 'Your day, not now';
  if (s.panel?.kind === 'swap') return 'Your day, change a move';
  if (s.panel?.kind === 'feel' || s.panel?.kind === 'felt') return 'Your day, snack done';
  if (s.open?.startsWith('now')) return 'Your day, right now';
  return 'Your day';
}
