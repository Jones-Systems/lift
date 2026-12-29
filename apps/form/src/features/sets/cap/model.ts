// How Today, Progress, the tabs and the look are arranged. Pure functions only, shared by all ten versions.
import { pieces, tabNames, type PieceId, type TabId } from './data';

export type Size = 's' | 'm' | 'l';
export type Placed = Readonly<{ id: PieceId; size: Size }>;
export type ScreenId = 'today' | 'progress';
export type Look = Readonly<{ tone: 'paper' | 'cool' | 'warm'; text: 'standard' | 'larger' | 'largest' }>;
export type Arrangement = Readonly<{ today: readonly Placed[]; progress: readonly Placed[]; tabs: readonly TabId[]; look: Look }>;

const p = (list: string): Placed[] => list.split(' ').map((item) => { const [id, size] = item.split(':'); return { id: id as PieceId, size: size as Size }; });

/** How Form comes. */
export const NORMAL: Arrangement = {
  today: p('workout:l week:m shoulder:s walking:s coach:m next:s last:s'),
  progress: p('squat:l count:m balance:s last:s history:m'),
  tabs: ['today', 'plan', 'coach', 'progress'],
  look: { tone: 'paper', text: 'standard' },
};
/** Every piece at once: the page that has grown too long. */
export const FULL: Arrangement = { ...NORMAL, today: p('workout:l week:m sleep:s walking:s coach:m next:s last:s squat:m goal:m balance:s shoulder:s count:m notes:m history:m') };

export const order: readonly Size[] = ['s', 'm', 'l'];
export const sizeNames: Readonly<Record<Size, string>> = { s: 'Small', m: 'Medium', l: 'Large' };

/** Starting a workout can move or shrink, never leave. Safety help and settings are not pieces at all, so nothing can remove them. */
export const alwaysStays = (id: PieceId, screen: ScreenId = 'today') => screen === 'today' && id === 'workout';

export type Op =
  | { t: 'move'; screen: ScreenId; id: PieceId; to: number }
  | { t: 'size'; screen: ScreenId; id: PieceId; size: Size }
  | { t: 'away'; screen: ScreenId; id: PieceId }
  | { t: 'add'; screen: ScreenId; id: PieceId; size: Size; to: number }
  | { t: 'tabs'; tabs: readonly TabId[] }
  | { t: 'look'; look: Partial<Look> };

const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));
const put = (arr: Arrangement, screen: ScreenId, list: readonly Placed[]): Arrangement => ({ ...arr, [screen]: list });
export const has = (arr: Arrangement, screen: ScreenId, id: PieceId) => arr[screen].some((x) => x.id === id);
export const at = (arr: Arrangement, screen: ScreenId, id: PieceId) => arr[screen].findIndex((x) => x.id === id);

export function apply(arr: Arrangement, op: Op): Arrangement {
  switch (op.t) {
    case 'move': {
      const from = at(arr, op.screen, op.id); if (from < 0) return arr;
      const list = [...arr[op.screen]]; const [item] = list.splice(from, 1);
      list.splice(clamp(op.to, 0, list.length), 0, item); return put(arr, op.screen, list);
    }
    case 'size': return put(arr, op.screen, arr[op.screen].map((x) => (x.id === op.id ? { ...x, size: op.size } : x)));
    case 'away': return alwaysStays(op.id, op.screen) ? arr : put(arr, op.screen, arr[op.screen].filter((x) => x.id !== op.id));
    case 'add': {
      // Asking twice never makes a second copy.
      if (has(arr, op.screen, op.id)) return arr;
      const list = [...arr[op.screen]]; list.splice(clamp(op.to, 0, list.length), 0, { id: op.id, size: op.size }); return put(arr, op.screen, list);
    }
    case 'tabs': { const rest = op.tabs.filter((x, i) => x !== 'today' && op.tabs.indexOf(x) === i); return { ...arr, tabs: ['today' as const, ...rest].slice(0, 5) }; }
    case 'look': return { ...arr, look: { ...arr.look, ...op.look } };
  }
}
export const applyAll = (arr: Arrangement, ops: readonly Op[]) => ops.reduce(apply, arr);

export const step = (arr: Arrangement, screen: ScreenId, id: PieceId, by: -1 | 1): Op => ({ t: 'move', screen, id, to: at(arr, screen, id) + by });
export const swap = (arr: Arrangement, screen: ScreenId, a: PieceId, b: PieceId): Arrangement => {
  const list = [...arr[screen]]; const i = at(arr, screen, a), j = at(arr, screen, b);
  if (i < 0 || j < 0) return arr;
  [list[i], list[j]] = [list[j], list[i]]; return put(arr, screen, list);
};
export const same = (a: Arrangement, b: Arrangement) => JSON.stringify(a) === JSON.stringify(b);

const ranks = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth'];
const counts = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
export const count = (n: number) => counts[n] ?? String(n);
export const rank = (i: number) => ranks[i] ?? `number ${i + 1}`;
export const screenName = (s: ScreenId) => (s === 'today' ? 'Today' : 'Progress');
export const list = (names: readonly string[]) => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`);
export const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const toneNames = { paper: 'paper background', cool: 'cooler background', warm: 'warmer background' } as const;
const textNames = { standard: 'standard text', larger: 'larger text', largest: 'largest text' } as const;

export function say(op: Op): string {
  switch (op.t) {
    case 'move': return op.to >= 90 ? 'Moved to the end' : `Moved to ${rank(op.to)}`;
    case 'size': return `Now ${sizeNames[op.size].toLowerCase()}`;
    case 'away': return 'Put away';
    case 'add': return `Added to ${screenName(op.screen)}`;
    case 'tabs': return `Tabs: ${list(op.tabs.map((x) => tabNames[x]))}`;
    case 'look': return cap(list([op.look.tone ? toneNames[op.look.tone] : '', op.look.text ? textNames[op.look.text] : ''].filter(Boolean)));
  }
}

export type Difference = Readonly<{ key: string; screen?: ScreenId; id?: PieceId; text: string }>;
/** What changed between two arrangements, in plain sentences. A piece that only shifted because a neighbour left is not a change. */
export function differences(a: Arrangement, b: Arrangement): Difference[] {
  const out: Difference[] = [];
  for (const screen of ['today', 'progress'] as const) {
    const where = screenName(screen);
    for (const x of b[screen]) if (!has(a, screen, x.id)) out.push({ key: `${screen}:${x.id}`, screen, id: x.id, text: `${pieces[x.id].name} added to ${where}` });
    for (const x of a[screen]) if (!has(b, screen, x.id)) out.push({ key: `${screen}:${x.id}`, screen, id: x.id, text: `${pieces[x.id].name} put away from ${where}` });
    const before = a[screen].filter((x) => has(b, screen, x.id)).map((x) => x.id), after = b[screen].filter((x) => has(a, screen, x.id)).map((x) => x.id);
    for (const id of moved(before, after)) out.push({ key: `${screen}:${id}`, screen, id, text: `${pieces[id].name} moved ${after.indexOf(id) < before.indexOf(id) ? 'up' : 'down'} to ${rank(at(b, screen, id))} on ${where}` });
    for (const x of b[screen]) { const was = a[screen].find((y) => y.id === x.id); if (was && was.size !== x.size) out.push({ key: `${screen}:${x.id}`, screen, id: x.id, text: `${pieces[x.id].name} made ${order.indexOf(x.size) > order.indexOf(was.size) ? 'larger' : 'smaller'} on ${where}` }); }
  }
  if (a.tabs.join() !== b.tabs.join()) out.push({ key: 'tabs', text: `Tabs are now ${list(b.tabs.map((x) => tabNames[x]))}` });
  if (a.look.tone !== b.look.tone) out.push({ key: 'tone', text: cap(toneNames[b.look.tone]) });
  if (a.look.text !== b.look.text) out.push({ key: 'text', text: cap(textNames[b.look.text]) });
  return out;
}
/** The fewest pieces that had to move: everything outside the longest run that kept its order. When two neighbours traded places, the one that went up is the one that moved. */
function moved(before: readonly PieceId[], after: readonly PieceId[]): PieceId[] {
  const pos = after.map((id) => before.indexOf(id)); const best = pos.map(() => 1), prev = pos.map(() => -1); let end = 0;
  for (let i = 0; i < pos.length; i++) { for (let j = 0; j < i; j++) if (pos[j] < pos[i] && (best[j] + 1 > best[i] || (best[j] + 1 === best[i] && prev[i] >= 0 && pos[j] < pos[prev[i]]))) { best[i] = best[j] + 1; prev[i] = j; } if (best[i] > best[end] || (best[i] === best[end] && pos[i] < pos[end])) end = i; }
  const keep = new Set<number>(); for (let i = pos.length ? end : -1; i >= 0; i = prev[i]) keep.add(i);
  return after.filter((_, i) => !keep.has(i));
}

export type Clash = Readonly<{ screen: ScreenId; id: PieceId; here: string; there: string }>;
/** Two phones changed the same starting point. Everything either one added stays; a piece both changed differently is named, never dropped. */
export function combine(base: Arrangement, here: Arrangement, there: Arrangement): { result: Arrangement; clashes: Clash[] } {
  const clashes: Clash[] = []; let result = here;
  for (const screen of ['today', 'progress'] as const) {
    const mine = differences(base, here).filter((d) => d.screen === screen), theirs = differences(base, there).filter((d) => d.screen === screen);
    const ids = [...new Set(theirs.map((d) => d.id as PieceId))];
    for (const id of ids) {
      const m = mine.filter((d) => d.id === id), t = theirs.filter((d) => d.id === id);
      const theirPlace = there[screen].find((x) => x.id === id), myPlace = here[screen].find((x) => x.id === id);
      if (m.length) { if (JSON.stringify([myPlace, m.map((d) => d.text)]) !== JSON.stringify([theirPlace, t.map((d) => d.text)])) clashes.push({ screen, id, here: m[0].text, there: t[0].text }); continue; }
      if (!theirPlace) { result = apply(result, { t: 'away', screen, id }); continue; }
      result = has(result, screen, id) ? apply(apply(result, { t: 'size', screen, id, size: theirPlace.size }), { t: 'move', screen, id, to: at(there, screen, id) })
        : apply(result, { t: 'add', screen, id, size: theirPlace.size, to: at(there, screen, id) });
    }
  }
  if (base.tabs.join() === here.tabs.join()) result = { ...result, tabs: there.tabs };
  return { result, clashes };
}

/** True when today's workout opens the page at full size, so its calm tone runs up behind the top line. */
export const leads = (arr: Arrangement) => arr.today[0]?.id === 'workout' && arr.today[0].size === 'l';
/** Small pieces stand two by two. One left alone takes the whole width rather than leaving a hole beside it. */
export function rows(items: readonly Placed[], whole: (x: Placed) => boolean): readonly (readonly Placed[])[] {
  const out: Placed[][] = [];
  for (let i = 0; i < items.length; i++) { const next = items[i + 1]; if (!whole(items[i]) && next && !whole(next)) { out.push([items[i], next]); i++; } else out.push([items[i]]); }
  return out;
}

/** Back to normal for one piece, one screen or everything. */
export function normalPiece(arr: Arrangement, screen: ScreenId, id: PieceId): Arrangement {
  const was = NORMAL[screen].find((x) => x.id === id);
  if (!was) return apply(arr, { t: 'away', screen, id });
  const without = put(arr, screen, arr[screen].filter((x) => x.id !== id));
  return apply(without, { t: 'add', screen, id, size: was.size, to: at(NORMAL, screen, id) });
}
export const normalScreen = (arr: Arrangement, screen: ScreenId): Arrangement => ({ ...arr, [screen]: NORMAL[screen] });

// ---- Reading a sentence ---------------------------------------------------------------------------------------------
const words: readonly (readonly [PieceId, RegExp])[] = [
  ['shoulder', /shoulder/], ['history', /recent workouts|past workouts|history/], ['count', /workouts? (each|per|a) week|every week/], ['last', /last workout/], ['workout', /today.?s workout|the workout|my workout|start button|\bstart\b/],
  ['week', /\bweek\b/], ['walking', /walk|steps/], ['sleep', /sleep/], ['coach', /coach/], ['next', /coming up|next workout/], ['squat', /squat/], ['balance', /balance/], ['notes', /notes?\b/], ['goal', /goal|working toward/],
];
export type Reading = Readonly<{ ops: readonly Op[]; say?: string; ask?: string; choices?: readonly string[] }>;
export function readSentence(input: string, arr: Arrangement, screen: ScreenId = 'today'): Reading {
  const ops: Op[] = []; let note: string | undefined; let now = arr; let lastId: PieceId | null = null;
  const add = (op: Op) => { const next = apply(now, op); if (!same(next, now)) { ops.push(op); now = next; } };
  const text = input.toLowerCase().replace(/[.!?]/g, ' ');
  if (/less|fewer|simpler|calmer|too much|too many|declutter/.test(text) && !words.some(([, r]) => r.test(text))) {
    [...arr[screen]].filter((x) => !alwaysStays(x.id, screen) && pieces[x.id].opened <= 3).forEach((x) => add({ t: 'away', screen, id: x.id }));
    return ops.length ? { ops, say: 'These are the ones you open least.' } : { ops, ask: 'You open everything here regularly. Which one would you like to put away?', choices: arr[screen].filter((x) => !alwaysStays(x.id, screen)).slice(-2).map((x) => `Put ${pieces[x.id].inline} away`) };
  }
  for (const part of text.split(/,|\band\b|\bthen\b|;/)) {
    if (!part.trim()) continue;
    if (/\btext\b|letters|print|\bread\b/.test(part)) { add({ t: 'look', look: { text: /small|normal|standard/.test(part) ? 'standard' : /largest|biggest/.test(part) ? 'largest' : 'larger' } }); continue; }
    if (/cool|\bblue|\bgr[ae]y/.test(part)) { add({ t: 'look', look: { tone: 'cool' } }); continue; }
    if (/warm|cream/.test(part) && !/warm up/.test(part)) { add({ t: 'look', look: { tone: 'warm' } }); continue; }
    if (/\btabs?\b|along the bottom/.test(part) && /histor/.test(part)) { add({ t: 'tabs', tabs: /remove|away|without/.test(part) ? now.tabs.filter((x) => x !== 'history') : [...now.tabs, 'history'] }); continue; }
    const id: PieceId | null = words.find(([, r]) => r.test(part))?.[0] ?? (/\bit\b|\bthat\b/.test(part) ? lastId : null); if (!id) continue; lastId = id;
    const here = has(now, screen, id);
    if (/away|hide|remove|without|don.?t need|get rid|take off/.test(part)) {
      if (alwaysStays(id, screen)) { note = 'Starting a workout always stays on Today. I can make it smaller or move it lower.'; continue; }
      add({ t: 'away', screen, id }); continue;
    }
    if (!here) add({ t: 'add', screen, id, size: 'm', to: 1 });
    if (/first|top|\bup\b|start with|lead/.test(part)) add({ t: 'move', screen, id, to: 0 });
    if (/last\b(?! workout)|bottom|\bend\b|lower|\bdown\b/.test(part)) add({ t: 'move', screen, id, to: 99 });
    if (/big|large|more room/.test(part)) add({ t: 'size', screen, id, size: 'l' });
    if (/small|less room|shrink/.test(part)) add({ t: 'size', screen, id, size: 's' });
  }
  if (ops.length) return { ops, say: note };
  if (note) return { ops, ask: note, choices: ['Make the workout smaller', 'Move the workout lower'] };
  return { ops, ask: 'I can move a piece, change its size, add it or put it away. Which is closest?', choices: ['Put my shoulder work first', 'Less on this page'] };
}
