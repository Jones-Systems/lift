// How pages change over time and across a phone and a tablet. Pure functions only, shared by all ten versions.
// Arrangements never hold workouts, plans or logged sets, so nothing here can touch them.
import { pieces, type PieceId, type TabId } from './data';

export type Size = 's' | 'm' | 'l';
export type Placed = Readonly<{ id: PieceId; size: Size }>;
export type ScreenId = 'today' | 'progress';
export type Look = Readonly<{ text: 'standard' | 'larger' | 'largest' }>;
export type Arrangement = Readonly<{ today: readonly Placed[]; progress: readonly Placed[]; tabs: readonly TabId[]; look: Look }>;
export type DeviceId = 'phone' | 'tablet';

const p = (list: string): Placed[] => list.split(' ').map((item) => { const [id, size] = item.split(':'); return { id: id as PieceId, size: size as Size }; });

/** How Form comes. */
export const NORMAL: Arrangement = {
  today: p('workout:l week:m coach:m shoulder:s walking:s next:s last:s'),
  progress: p('squat:l count:m balance:s last:s history:m'),
  tabs: ['today', 'plan', 'coach', 'progress'],
  look: { text: 'standard' },
};

export type Op =
  | { t: 'move'; screen: ScreenId; id: PieceId; to: number }
  | { t: 'size'; screen: ScreenId; id: PieceId; size: Size }
  | { t: 'away'; screen: ScreenId; id: PieceId }
  | { t: 'add'; screen: ScreenId; id: PieceId; size: Size; to: number };

/** Starting a workout can never leave Today. */
export const alwaysStays = (id: PieceId, screen: ScreenId = 'today') => screen === 'today' && id === 'workout';
const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));
const put = (arr: Arrangement, screen: ScreenId, list: readonly Placed[]): Arrangement => ({ ...arr, [screen]: list });
export const has = (arr: Arrangement, screen: ScreenId, id: PieceId) => arr[screen].some((x) => x.id === id);
export const at = (arr: Arrangement, screen: ScreenId, id: PieceId) => arr[screen].findIndex((x) => x.id === id);
export const same = (a: Arrangement, b: Arrangement) => JSON.stringify([a.today, a.progress]) === JSON.stringify([b.today, b.progress]);

export function apply(arr: Arrangement, op: Op): Arrangement {
  const list = [...arr[op.screen]], from = at(arr, op.screen, op.id);
  switch (op.t) {
    case 'move': { if (from < 0) return arr; const [item] = list.splice(from, 1); list.splice(clamp(op.to, 0, list.length), 0, item); return put(arr, op.screen, list); }
    case 'size': return put(arr, op.screen, list.map((x) => (x.id === op.id ? { ...x, size: op.size } : x)));
    case 'away': return alwaysStays(op.id, op.screen) ? arr : put(arr, op.screen, list.filter((x) => x.id !== op.id));
    case 'add': { if (from >= 0) return arr; list.splice(clamp(op.to, 0, list.length), 0, { id: op.id, size: op.size }); return put(arr, op.screen, list); }
  }
}
export const applyAll = (arr: Arrangement, ops: readonly Op[]) => ops.reduce(apply, arr);

/** One piece goes back to how it was on an earlier page: there or not, its size, and beside its old neighbour. Everything else stays. */
export function restorePiece(now: Arrangement, was: Arrangement, screen: ScreenId, id: PieceId): Arrangement {
  const old = was[screen].find((x) => x.id === id), without = now[screen].filter((x) => x.id !== id);
  if (!old) return alwaysStays(id, screen) ? now : put(now, screen, without);
  let to = 0; for (let i = at(was, screen, id) - 1; i >= 0; i--) { const j = without.findIndex((x) => x.id === was[screen][i].id); if (j >= 0) { to = j + 1; break; } }
  return put(now, screen, [...without.slice(0, to), old, ...without.slice(to)]);
}
/** Where a piece that is no longer here would stand if it came back. */
export const placeFor = (now: Arrangement, was: Arrangement, screen: ScreenId, id: PieceId) => at(restorePiece(now, was, screen, id), screen, id);

// ---- Differences, in words --------------------------------------------------------------------------------------------

const ranks = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth'];
const counts = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
export const count = (n: number) => counts[n] ?? String(n);
export const rank = (i: number) => ranks[i] ?? `number ${i + 1}`;
export const screenName = (s: ScreenId) => (s === 'today' ? 'Today' : 'Progress');
export const list = (names: readonly string[]) => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`);
export const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export type Kind = 'added' | 'gone' | 'moved' | 'sized';
export type Difference = Readonly<{ key: string; screen: ScreenId; id: PieceId; kind: Kind; /** "Walking moved up to second" */ text: string; /** "moved walking up to second", after "You". */ did: string; /** "Moved up to second" */ short: string }>;
const order: readonly Size[] = ['s', 'm', 'l'];

/** What changed from `a` to `b`, one line for each piece. A piece that only shifted because a neighbour left is not a change. */
export function differences(a: Arrangement, b: Arrangement): Difference[] {
  const out: Difference[] = [];
  for (const screen of ['today', 'progress'] as const) {
    const make = (id: PieceId, kind: Kind, short: string, did: string) => out.push({ key: `${screen}:${id}`, screen, id, kind, short: cap(short), text: `${pieces[id].name} ${short}`, did });
    const before = a[screen].filter((x) => has(b, screen, x.id)).map((x) => x.id), after = b[screen].filter((x) => has(a, screen, x.id)).map((x) => x.id), shifted = moved(before, after);
    for (const x of a[screen]) if (!has(b, screen, x.id)) make(x.id, 'gone', 'put away', `put ${pieces[x.id].inline} away`);
    for (const x of b[screen]) {
      const was = a[screen].find((y) => y.id === x.id), name = pieces[x.id].inline;
      if (!was) { make(x.id, 'added', 'added', `added ${name}`); continue; }
      const move = shifted.includes(x.id) ? `${after.indexOf(x.id) < before.indexOf(x.id) ? 'up' : 'down'} to ${rank(at(b, screen, x.id))}` : '', size = was.size === x.size ? '' : order.indexOf(x.size) > order.indexOf(was.size) ? 'larger' : 'smaller';
      if (move && size) make(x.id, 'moved', `moved ${move} and made ${size}`, `moved ${name} ${move} and made it ${size}`);
      else if (move) make(x.id, 'moved', `moved ${move}`, `moved ${name} ${move}`);
      else if (size) make(x.id, 'sized', `made ${size}`, `made ${name} ${size}`);
    }
  }
  return out;
}
/** The fewest pieces that had to move: everything outside the longest run that kept its order. When neighbours traded places, the one that went up is the one that moved. */
function moved(before: readonly PieceId[], after: readonly PieceId[]): PieceId[] {
  const pos = after.map((id) => before.indexOf(id)); const best = pos.map(() => 1), prev = pos.map(() => -1); let end = 0;
  for (let i = 0; i < pos.length; i++) { for (let j = 0; j < i; j++) if (pos[j] < pos[i] && (best[j] + 1 > best[i] || (best[j] + 1 === best[i] && prev[i] >= 0 && pos[j] < pos[prev[i]]))) { best[i] = best[j] + 1; prev[i] = j; } if (best[i] > best[end] || (best[i] === best[end] && pos[i] < pos[end])) end = i; }
  const keep = new Set<number>(); for (let i = pos.length ? end : -1; i >= 0; i = prev[i]) keep.add(i);
  return after.filter((_, i) => !keep.has(i));
}

// ---- Days ------------------------------------------------------------------------------------------------------------

/** Days are December dates; the sample story ends on Tuesday the 29th. */
export const NOW = 29;
const week = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const weekday = (day: number) => week[(((day - 27) % 7) + 7) % 7];
export const dayName = (day: number) => `${weekday(day)} ${day} December`;
/** "today", "yesterday", "on Saturday", "last Tuesday", then the date. */
export const when = (day: number) => (day >= NOW ? 'today' : day === NOW - 1 ? 'yesterday' : day > NOW - 7 ? `on ${weekday(day)}` : day > NOW - 14 ? `last ${weekday(day)}` : `on ${dayName(day)}`);

/** The same day after the word "until". */
export const until = (day: number) => when(day).replace(/^on /, '');

export type Entry = Readonly<{ id: string; day: number; time: string; device: DeviceId; before: Arrangement; after: Arrangement; /** Who or what did it, when it wasn't one ordinary change. */ kind: 'change' | 'normal' | 'back' | 'tidy' | 'device'; text?: string }>;
export const changesIn = (entry: Entry) => differences(entry.before, entry.after);
export const deviceName = (d: DeviceId) => (d === 'phone' ? 'this phone' : 'your tablet');
/** "You put your back squat chart away" */
export const told = (entry: Entry) => entry.text ?? `You ${list(changesIn(entry).map((d) => d.did))}`;
/** The page at the end of a day. */
export function pageOn(log: readonly Entry[], day: number, device: DeviceId = 'phone'): Arrangement {
  const mine = log.filter((e) => e.device === device), before = mine.filter((e) => e.day <= day);
  return before.length ? before[before.length - 1].after : mine[0]?.before ?? NORMAL;
}
/** Takes back one change and keeps everything done since. */
export const takeBack = (now: Arrangement, entry: Entry) => changesIn(entry).reduce((arr, d) => restorePiece(arr, entry.before, d.screen, d.id), now);
/** The latest change that put this piece away, when it is still away. */
export const lostIn = (log: readonly Entry[], now: Arrangement, id: PieceId, screen: ScreenId = 'today', device: DeviceId = 'phone') => (has(now, screen, id) ? undefined : [...log].reverse().find((e) => e.device === device && has(e.before, screen, id) && !has(e.after, screen, id)));
/** Every piece that left this page in the last two weeks and hasn't come back. */
export function missing(log: readonly Entry[], now: Arrangement, screen: ScreenId = 'today', device: DeviceId = 'phone', since = NOW - 14) {
  const ids = [...new Set(log.filter((e) => e.device === device).flatMap((e) => e.before[screen].map((x) => x.id)))];
  return ids.map((id) => ({ id, entry: lostIn(log, now, id, screen, device) })).filter((x): x is { id: PieceId; entry: Entry } => !!x.entry && x.entry.day >= since);
}

// ---- Two devices ------------------------------------------------------------------------------------------------------

export type Apart = Readonly<{ id: PieceId; screen: ScreenId; phone?: Difference; tablet?: Difference }>;
/** What each device did since the two last matched, piece by piece. */
export function apart(base: Arrangement, phone: Arrangement, tablet: Arrangement): Apart[] {
  const a = differences(base, phone), b = differences(base, tablet), keys = [...new Set([...a, ...b].map((d) => d.key))];
  return keys.map((key) => { const x = a.find((d) => d.key === key), y = b.find((d) => d.key === key), one = (x ?? y) as Difference; return { id: one.id, screen: one.screen, phone: x, tablet: y }; }).filter((x) => x.phone?.short !== x.tablet?.short);
}
/** Adding travels; putting away stays where you did it. Neither device can lose a piece because of the other. */
export function meet(base: Arrangement, here: Arrangement, there: Arrangement): Arrangement {
  return (['today', 'progress'] as const).reduce((arr, screen) => there[screen].filter((x) => !has(base, screen, x.id) && !has(arr, screen, x.id)).reduce((out, x) => restorePiece(out, there, screen, x.id), arr), here);
}

/** True when today's workout opens the page at full size, so its calm tone runs up behind the top line. */
export const leads = (arr: Arrangement) => arr.today[0]?.id === 'workout' && arr.today[0].size === 'l';
/** Small pieces stand two by two. One left alone takes the whole width rather than leaving a hole beside it. */
export function rows(items: readonly Placed[], whole: (x: Placed) => boolean): readonly (readonly Placed[])[] {
  const out: Placed[][] = [];
  for (let i = 0; i < items.length; i++) { const next = items[i + 1]; if (!whole(items[i]) && next && !whole(next)) { out.push([items[i], next]); i++; } else out.push([items[i]]); }
  return out;
}

// ---- The sample story ---------------------------------------------------------------------------------------------------

type Step = readonly [day: number, time: string, device: DeviceId | 'both', ops: readonly Op[], kind?: Entry['kind'], text?: string];
const T = 'today' as const;
export type Pages = Readonly<Record<DeviceId, Arrangement>>;
export type Story = Readonly<{ now: Pages; log: readonly Entry[] }>;
export function tell(steps: readonly Step[], start: Arrangement = NORMAL): Story {
  let now: Pages = { phone: start, tablet: start }; const log: Entry[] = [];
  steps.forEach(([day, time, device, ops, kind = 'change', text], i) => { for (const d of device === 'both' ? (['phone', 'tablet'] as const) : [device]) { const before = now[d], after = applyAll(before, ops); now = { ...now, [d]: after }; log.push({ id: `${i}${d}`, day, time, device: d, before, after, kind, text }); } });
  return { now, log };
}
const shared: readonly Step[] = [
  [8, '7:40 am', 'both', [{ t: 'add', screen: T, id: 'squat', size: 'l', to: 1 }]],
  [13, '10:05 am', 'both', [{ t: 'away', screen: T, id: 'last' }]],
  [17, '6:30 pm', 'both', [{ t: 'move', screen: T, id: 'shoulder', to: 2 }]],
];
const phoneOnly: readonly Step[] = [
  [22, '9:12 pm', 'phone', [{ t: 'away', screen: T, id: 'squat' }]],
  [22, '9:14 pm', 'phone', [{ t: 'move', screen: T, id: 'walking', to: 1 }, { t: 'size', screen: T, id: 'walking', size: 'm' }]],
  [26, '8:20 am', 'phone', [{ t: 'add', screen: T, id: 'balance', size: 's', to: 9 }]],
];
const tabletOnly: readonly Step[] = [[27, '3:35 pm', 'tablet', [{ t: 'add', screen: T, id: 'sleep', size: 's', to: 3 }]], [27, '3:36 pm', 'tablet', [{ t: 'away', screen: T, id: 'walking' }]]];
/** The last time phone and tablet looked the same. */
export const MATCHED = 20;
export const STORY = tell([...shared, ...phoneOnly, ...tabletOnly]);
export const FRESH: Story = { now: { phone: NORMAL, tablet: NORMAL }, log: [] };
/** Everything put back to normal this morning, by the person. */
export const TO_NORMAL: Story = { now: { ...STORY.now, phone: NORMAL }, log: [...STORY.log, { id: 'normal', day: NOW, time: '7:52 am', device: 'phone', before: STORY.now.phone, after: NORMAL, kind: 'normal', text: 'You put this phone’s pages back to normal' }] };
/** A phone that arrived this morning. `log` came with the account; the page on it is still as it came. */
export const NEW_PHONE: Story = { now: { ...STORY.now, phone: NORMAL }, log: STORY.log };
/** The tablet found the internet again this morning. What it added is here now; what it put away stayed. */
const MET = meet(pageOn(STORY.log, MATCHED), STORY.now.phone, STORY.now.tablet);
export const TABLET_BACK: Story = { now: { ...STORY.now, phone: MET }, log: [...STORY.log, { id: 'met', day: NOW, time: '7:30 am', device: 'phone', before: STORY.now.phone, after: MET, kind: 'device', text: 'Sleep came here from your tablet' }] };
export const storyFor = (state: string): Story => (state === 'empty' ? FRESH : state === 'normal' ? TO_NORMAL : state === 'new-phone' ? NEW_PHONE : state === 'devices' ? TABLET_BACK : STORY);

// ---- Reading a question ---------------------------------------------------------------------------------------------------

export type Ask = Readonly<{ t: 'find'; id: PieceId } | { t: 'day'; day: number } | { t: 'tablet' } | { t: 'normal' } | { t: 'changes' } | { t: 'undo' }>;
const words: readonly (readonly [PieceId, RegExp])[] = [
  ['shoulder', /shoulder/], ['last', /last workout/], ['next', /coming up|next workout/], ['walking', /walk|steps/], ['sleep', /sleep/], ['balance', /balance/], ['coach', /note from/], ['week', /this week|my week/], ['squat', /chart|squat|graph/],
];
const spelled = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
/** Reads the few things people ask about their pages. Anything else gets a question back, never a guess. */
export function readAsk(input: string): Ask | null {
  const text = input.toLowerCase();
  if (/tablet|ipad|other (device|phone)|which one is right/.test(text)) return { t: 'tablet' };
  if (/undo|never mind|take (it|that) back/.test(text)) return { t: 'undo' };
  if (/normal|how it came|start over|from the start|reset/.test(text)) return { t: 'normal' };
  const date = text.match(/\b(\d{1,2})(st|nd|rd|th)?\b/), named = spelled.findIndex((d) => text.includes(d));
  if (date && Number(date[1]) >= 1 && Number(date[1]) <= NOW) return { t: 'day', day: Number(date[1]) };
  if (/yesterday/.test(text)) return { t: 'day', day: NOW - 1 };
  if (named >= 0) { const back = ((NOW - 27 - named) % 7 + 7) % 7 || 7, day = NOW - back; return { t: 'day', day: /last/.test(text) && back < 7 ? day - 7 : day }; }
  if (/last week|week ago/.test(text)) return { t: 'day', day: NOW - 8 };
  const id = words.find(([, r]) => r.test(text))?.[0]; if (id) return { t: 'find', id };
  if (/chang|differ|happen|what did/.test(text)) return { t: 'changes' };
  return null;
}
