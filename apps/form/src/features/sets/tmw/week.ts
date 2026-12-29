// The sample plan and everything that can happen to it. Pure functions: no React and no clock. All ten versions use this
// one plan, so the same change always has the same result. Day 0 is Monday, January 11; "today" is always Wednesday.
// People and workouts are made up. Minutes are worked out from the sets, and always read as "about".

export const TODAY = 2, WEEK = 7, WEEKS = 4, DAYS = WEEK * WEEKS;
const FIRST = Date.UTC(2027, 0, 11), DAY_MS = 86_400_000;
const NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'] as const;
export const weekday = (day: number) => ((day % WEEK) + WEEK) % WEEK;
export const weekOf = (day: number) => Math.floor(day / WEEK);
export const dayName = (day: number): string => NAMES[weekday(day)];
export const dayShort = (day: number): string => dayName(day).slice(0, 3);
export const dateNumber = (day: number): number => new Date(FIRST + day * DAY_MS).getUTCDate();
export const dateText = (day: number): string => `${new Date(FIRST + day * DAY_MS).toLocaleDateString('en-US', { month: 'short', timeZone: 'UTC' })} ${dateNumber(day)}`;
/** "today", "tomorrow", "Friday", and with the date once it is another week. */
export const when = (day: number): string => (day === TODAY ? 'today' : day === TODAY + 1 ? 'tomorrow' : day >= 0 && day < WEEK ? dayName(day) : `${dayName(day)}, ${dateText(day)}`);
export const onDayWord = (day: number): string => (day === TODAY || day === TODAY + 1 ? when(day) : `on ${when(day)}`);
export const cap = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
export const list = (words: readonly string[]): string => (words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}`);
/** A movement inside a sentence. */
export const low = (name: string) => (name.startsWith('Romanian') ? name : name.toLowerCase());
export const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
export const THIS_WEEK: readonly number[] = [0, 1, 2, 3, 4, 5, 6];
export const DAYS_LEFT: readonly number[] = [2, 3, 4, 5, 6];

/* ---------------- workouts ---------------- */

export type WorkoutId = 'upper' | 'lower' | 'full' | 'walk';
export type Area = 'legs' | 'back' | 'chest' | 'shoulders' | 'arms';
/** One movement of a workout. `sets` is what is left of `planned` after a workout has been made shorter. */
export type Part = { key: string; name: string; area: Area; from: WorkoutId; sets: number; planned: number; /** Most sets worth doing on one day. */ most: number; reps: string; load: string; mins: number; /** 1 comes first when time is short. */ rank: number };
const part = (from: WorkoutId, key: string, name: string, area: Area, sets: number, reps: string, load: string, mins: number, rank: number): Part => ({ key, name, area, from, sets, planned: sets, most: sets, reps, load, mins, rank });
export const WORKOUT: Record<WorkoutId, { name: string; short: string; parts: readonly Part[] }> = {
  upper: { name: 'Upper body', short: 'Upper', parts: [
    part('upper', 'bench', 'Bench press', 'chest', 3, '8', '30 kg', 3.5, 1), part('upper', 'row', 'Bent-over row', 'back', 3, '8', '30 kg', 3, 2),
    part('upper', 'press', 'Overhead press', 'shoulders', 2, '8', '20 kg', 3, 3), part('upper', 'curl', 'Biceps curl', 'arms', 2, '10', '8 kg', 2, 4)] },
  lower: { name: 'Lower body', short: 'Lower', parts: [
    part('lower', 'squat', 'Back squat', 'legs', 3, '8', '40 kg', 4, 1), part('lower', 'rdl', 'Romanian deadlift', 'legs', 3, '8', '35 kg', 3.5, 2),
    part('lower', 'lunge', 'Reverse lunge', 'legs', 2, '8 each side', '6 kg', 3, 3), part('lower', 'calf', 'Calf raise', 'legs', 2, '12', '8 kg', 2, 4)] },
  full: { name: 'Full body', short: 'Full', parts: [
    part('full', 'deadlift', 'Deadlift', 'legs', 3, '6', '50 kg', 4, 1), part('full', 'pushup', 'Push-up', 'chest', 3, '8', 'bodyweight', 2.5, 2),
    part('full', 'row', 'Bent-over row', 'back', 2, '8', '30 kg', 3, 3), part('full', 'calf', 'Calf raise', 'legs', 2, '12', '8 kg', 2, 4)] },
  walk: { name: 'Walk', short: 'Walk', parts: [] },
};
const WALK_MINUTES = 30, WARM_UP = 6, ROUND = 5;
export const setLine = (p: Part) => `${count(p.sets, 'set')} of ${p.reps}${p.load === 'bodyweight' ? '' : `, ${p.load}`}`;

/* ---------------- the plan ---------------- */

export type Status = 'planned' | 'done' | 'missed' | /** Let go: not in the plan any more. */ 'left' | /** Became part of another workout. */ 'joined';
export type Item = { id: string; workouts: readonly WorkoutId[]; day: number | null; /** The day it was planned for. */ home: number; status: Status; parts: readonly Part[] };
export type Plan = { items: readonly Item[]; /** The first day back, during a pause. */ backOn: number | null; /** Weeks with fewer sets. */ lighter: readonly number[]; /** The days each workout usually has. */ usual: Record<WorkoutId, number> };

const item = (workout: WorkoutId, week: number, at: number, status: Status = 'planned'): Item => ({ id: `${workout}-${week}`, workouts: [workout], day: week * WEEK + at, home: week * WEEK + at, status, parts: WORKOUT[workout].parts });
export const USUAL: Plan['usual'] = { upper: 0, walk: 5, lower: 2, full: 4 };
export const PLAN: Plan = {
  backOn: null, lighter: [], usual: USUAL,
  items: [
    item('upper', 0, 0, 'missed'), { ...item('walk', 0, 1, 'done'), id: 'walk-early' },
    ...Array.from({ length: WEEKS }, (_, w) => [...(w ? [item('upper', w, 0)] : []), item('lower', w, 2), item('full', w, 4), item('walk', w, 5)]).flat(),
  ],
};

export const get = (plan: Plan, id: string): Item => plan.items.find((i) => i.id === id)!;
export const isStrength = (i: Item) => i.workouts[0] !== 'walk';
export const isOn = (i: Item) => i.day !== null && (i.status === 'planned' || i.status === 'done');
export const minutesOf = (parts: readonly Part[]): number => (parts.length ? Math.max(ROUND, Math.round((WARM_UP + parts.reduce((n, p) => n + p.sets * p.mins, 0)) / ROUND) * ROUND) : WALK_MINUTES);
export const minutes = (i: Item) => minutesOf(i.parts);
export const setsIn = (parts: readonly Part[]) => parts.reduce((n, p) => n + p.sets, 0);
export const title = (i: Item): string => (i.workouts.length > 1 ? `${cap(list(i.workouts.map((w) => WORKOUT[w].short.toLowerCase())))} body` : WORKOUT[i.workouts[0]].name);
export const shortTitle = (i: Item): string => i.workouts.map((w) => WORKOUT[w].short).join(' + ');
/** What was taken out of a workout, by movement. */
export const leftOut = (parts: readonly Part[]) => parts.filter((p) => p.sets < p.planned).map((p) => ({ name: p.name, sets: p.planned - p.sets, all: p.sets === 0 }));
export const leftOutText = (parts: readonly Part[]): string => {
  const gone = leftOut(parts).filter((p) => p.all).map((p) => low(p.name)), fewer = leftOut(parts).filter((p) => !p.all).map((p) => `${count(p.sets, 'set')} of ${low(p.name)}`);
  return list([...gone, ...fewer]);
};
/** Everything on a day, the main workout first. */
export const onDay = (plan: Plan, day: number): Item[] => plan.items.filter((i) => i.day === day && isOn(i)).sort((a, b) => Number(isStrength(b)) - Number(isStrength(a)));
export const strengthOn = (plan: Plan, day: number): Item | undefined => onDay(plan, day).find((i) => isStrength(i) && i.status === 'planned');
/** The strength workouts still to do, in order. */
export const ahead = (plan: Plan): Item[] => plan.items.filter((i) => isStrength(i) && i.status === 'planned' && i.day !== null && i.day >= TODAY).sort((a, b) => a.day! - b.day! || a.home - b.home);
export const missed = (plan: Plan): Item | undefined => plan.items.find((i) => i.status === 'missed');
export const lastDay = (plan: Plan): number => Math.max(...ahead(plan).map((i) => i.day!), TODAY);

/* ---------------- making a workout shorter, or two into one ---------------- */

/** The same movement in both workouts is done once. */
export function mergeParts(a: readonly Part[], b: readonly Part[]): Part[] {
  const out = a.map((p) => ({ ...p }));
  for (const p of b) { const same = out.find((o) => o.key === p.key); if (same) { same.planned += p.planned; same.most = Math.max(same.most, p.most); same.rank = Math.min(same.rank, p.rank); } else out.push({ ...p }); }
  return out.map((p) => ({ ...p, sets: p.most })).sort((x, y) => x.rank - y.rank);
}
/** Keeps the main movements first: two sets of each, then the third, then the smaller ones, until the time is used. */
export function fitTo(parts: readonly Part[], mins: number): Part[] {
  const units = parts.flatMap((p, i) => Array.from({ length: p.most }, (_, n) => ({ i, order: p.rank <= 2 ? (n < 2 ? p.rank : 2 + p.rank) : 2 + p.rank * 2 + n / 10, mins: p.mins }))).sort((a, b) => a.order - b.order || a.i - b.i);
  const kept = parts.map(() => 0); let used = WARM_UP;
  for (const u of units) { if (Math.round((used + u.mins) / ROUND) * ROUND > mins) break; used += u.mins; kept[u.i] += 1; }
  return parts.map((p, i) => ({ ...p, sets: kept[i] }));
}

/* ---------------- changes ---------------- */

export type Change =
  | { do: 'move'; id: string; to: number } | { do: 'trade'; a: number; b: number } | { do: 'leave'; id: string }
  | { do: 'join'; id: string; into: string; day: number; mins: number } | { do: 'short'; id: string; mins: number }
  | { do: 'slide'; from: number; by: number } | { do: 'lighter'; week: number } | { do: 'pause'; weeks: number }
  /** Movements of one workout given to others, by workout id. "@3" keeps them together on day 3; null lets them go. */
  | { do: 'spread'; id: string; places: Readonly<Record<string, string | null>> };

const edit = (plan: Plan, id: string, fields: Partial<Item>): Plan => ({ ...plan, items: plan.items.map((i) => (i.id === id ? { ...i, ...fields } : i)) });
export function change(plan: Plan, c: Change): Plan {
  const strengthAhead = (i: Item) => isStrength(i) && i.day !== null && (i.status === 'planned' || i.status === 'missed');
  switch (c.do) {
    case 'move': return plan.items.some((i) => i.id === c.id) ? edit(plan, c.id, { day: c.to, status: 'planned' }) : plan;
    case 'trade': return { ...plan, items: plan.items.map((i) => (!strengthAhead(i) || i.status !== 'planned' ? i : i.day === c.a ? { ...i, day: c.b } : i.day === c.b ? { ...i, day: c.a } : i)) };
    case 'leave': return edit(plan, c.id, { day: null, status: 'left' });
    case 'join': {
      const a = plan.items.find((i) => i.id === c.into), b = plan.items.find((i) => i.id === c.id); if (!a || !b) return plan;
      const joined = edit(plan, a.id, { day: c.day, status: 'planned', workouts: [...a.workouts, ...b.workouts], parts: fitTo(mergeParts(a.parts, b.parts), c.mins) });
      return edit(joined, b.id, { day: null, status: 'joined' });
    }
    case 'short': { const i = plan.items.find((x) => x.id === c.id); return i ? edit(plan, c.id, { parts: fitTo(i.parts, c.mins) }) : plan; }
    case 'slide': return { ...plan, items: plan.items.map((i) => (strengthAhead(i) && i.status === 'planned' && i.day! >= c.from ? { ...i, day: i.day! + c.by } : i)) };
    case 'lighter': return { ...plan, lighter: [...plan.lighter, c.week], items: plan.items.map((i) => (strengthAhead(i) && weekOf(i.day!) === c.week ? { ...i, parts: i.parts.map((p) => ({ ...p, sets: Math.max(1, p.sets - 1) })) } : i)) };
    case 'pause': {
      const items = plan.items.map((i): Item => (i.day !== null && (i.status === 'missed' || (i.status === 'planned' && i.day >= TODAY)) ? { ...i, day: i.day + c.weeks * WEEK, status: 'planned' } : i));
      return { ...plan, items, backOn: Math.min(...items.filter((i) => isStrength(i) && i.status === 'planned' && i.day !== null).map((i) => i.day!)) };
    }
    case 'spread': {
      const from = get(plan, c.id), own = from.parts.filter((p) => c.places[p.key]?.startsWith('@')), all = own.length === from.parts.length;
      const keep = from.parts.map((p) => (own.includes(p) ? p : { ...p, sets: 0 })).filter((p) => own.includes(p) || c.places[p.key] === null);
      const given = Object.values(c.places).some((x) => x && !x.startsWith('@'));
      let next = edit(plan, c.id, own.length ? { day: Number(c.places[own[0].key]!.slice(1)), status: 'planned', parts: all ? from.parts : keep } : { day: null, status: given ? 'joined' : 'left' });
      for (const id of new Set(Object.values(c.places))) {
        if (!id || id.startsWith('@') || !next.items.some((i) => i.id === id)) continue;
        const gifts = from.parts.filter((p) => c.places[p.key] === id), to = get(next, id), parts = to.parts.map((p) => ({ ...p }));
        for (const g of gifts) { const same = parts.find((p) => p.key === g.key); if (same) { same.sets += 1; same.planned += g.sets; } else parts.push({ ...g }); }
        next = edit(next, id, { parts });
      }
      return next;
    }
  }
}
/** The same change, `weeks` later. A slide, a pause and a lighter week only happen once. */
function later(c: Change, weeks: number): Change | null {
  const id = (x: string) => x.replace(/-\d+$/, `-${weeks}`), d = weeks * WEEK;
  switch (c.do) {
    case 'move': return { ...c, id: id(c.id), to: c.to % WEEK + d };
    case 'trade': return { ...c, a: c.a % WEEK + d, b: c.b % WEEK + d };
    case 'leave': return { ...c, id: id(c.id) };
    case 'join': return { ...c, id: id(c.id), into: id(c.into), day: c.day % WEEK + d };
    case 'short': return { ...c, id: id(c.id) };
    case 'spread': return { ...c, id: id(c.id), places: Object.fromEntries(Object.entries(c.places).map(([k, v]) => [k, v === null ? null : v.startsWith('@') ? `@${(Number(v.slice(1)) % WEEK) + d}` : id(v)])) };
    default: return null;
  }
}
export const canRepeat = (changes: readonly Change[]) => changes.length > 0 && changes.every((c) => later(c, 1) !== null);
/** Makes the changes in every week after this one, where they become the usual days. This week stays as it is. */
export function makeUsual(plan: Plan, changes: readonly Change[]): Plan {
  if (!canRepeat(changes)) return plan; let next = plan;
  for (let w = 1; w < WEEKS; w += 1) next = changes.map((c) => later(c, w)!).reduce(change, next);
  const items = next.items.map((i) => (weekOf(i.home) > 0 && i.day !== null ? { ...i, home: i.day } : i)), usual = { ...next.usual };
  for (const i of items) if (weekOf(i.home) === 1 && i.day !== null && i.status === 'planned') for (const w of i.workouts) usual[w] = weekday(i.day);
  return { ...next, items, usual };
}
/** Makes the changes now and, with `every`, in each week after this one. */
export function apply(plan: Plan, changes: readonly Change[], every = false): Plan {
  const next = changes.reduce(change, plan); return every ? makeUsual(next, changes) : next;
}

/* ---------------- what a change does ---------------- */

export type Diff = { item: Item; before: Item; kind: 'moved' | 'left' | 'joined' | 'shorter' | 'longer' | 'back' };
export function diff(before: Plan, after: Plan): Diff[] {
  return after.items.flatMap((i): Diff[] => {
    const was = get(before, i.id); if (was === i) return [];
    if (i.status === 'left' && was.status !== 'left') return [{ item: i, before: was, kind: 'left' }];
    if (i.status === 'joined' && was.status !== 'joined') return [{ item: i, before: was, kind: 'joined' }];
    if (was.status === 'missed' && i.status === 'planned') return [{ item: i, before: was, kind: 'back' }];
    if (i.day !== was.day) return [{ item: i, before: was, kind: 'moved' }];
    if (minutes(i) !== minutes(was) || setsIn(i.parts) !== setsIn(was.parts)) return [{ item: i, before: was, kind: setsIn(i.parts) < setsIn(was.parts) + (i.workouts.length > was.workouts.length ? 99 : 0) && i.workouts.length === was.workouts.length ? 'shorter' : 'longer' }];
    return [];
  }).sort((a, b) => (a.item.day ?? a.before.day ?? 0) - (b.item.day ?? b.before.day ?? 0));
}
export function diffText({ item: i, before, kind }: Diff): string {
  switch (kind) {
    case 'left': return `${title(before)} is let go.`;
    case 'joined': return `${title(before)} becomes part of another workout.`;
    case 'back': return `${title(i)} comes back ${onDayWord(i.day!)}.`;
    case 'moved': return `${title(i)} moves from ${when(before.day!)} to ${when(i.day!)}.`;
    case 'shorter': return `${title(i)} ${onDayWord(i.day!)} gets shorter, about ${minutes(i)} minutes.`;
    default: return `${title(i)} ${onDayWord(i.day!)} takes about ${minutes(i)} minutes.`;
  }
}

/** Areas that get real work: three sets or more. */
export function hardAreas(parts: readonly Part[]): Area[] {
  const sets = new Map<Area, number>(); for (const p of parts) sets.set(p.area, (sets.get(p.area) ?? 0) + p.sets);
  return (['legs', 'back', 'chest', 'shoulders', 'arms'] as const).filter((a) => (sets.get(a) ?? 0) >= 3);
}
export type Clash = { a: Item; b: Item; areas: Area[]; sameDay: boolean };
/** Two hard days for the same part of the body with no day between them. */
export function clashes(plan: Plan, until = DAYS): Clash[] {
  const all = ahead(plan).filter((i) => i.day! < until), out: Clash[] = [];
  all.forEach((a, n) => all.slice(n + 1).forEach((b) => {
    const gap = b.day! - a.day!, areas = hardAreas(a.parts).filter((x) => hardAreas(b.parts).includes(x));
    if (gap <= 1 && areas.length) out.push({ a, b, areas, sameDay: gap === 0 });
  }));
  return out;
}
/** Only what the change itself brings together. */
export const newClashes = (before: Plan, after: Plan, until = 2 * WEEK): Clash[] => { const had = new Set(clashes(before).map((c) => `${c.a.id}:${c.b.id}`)); return clashes(after, until).filter((c) => !had.has(`${c.a.id}:${c.b.id}`)); };
export const clashText = (c: Clash): string => (c.sameDay
  ? `${title(c.a)} and ${title(c.b)} land on the same day, about ${minutes(c.a) + minutes(c.b)} minutes, and both work your ${list(c.areas)} hard. You can still do it.`
  : `${title(c.a)} ${onDayWord(c.a.day!)} and ${title(c.b)} ${onDayWord(c.b.day!)} both work your ${list(c.areas)} hard, with no day between. You can still do it.`);

export type Facts = { workouts: number; minutes: number; rest: number; sets: number; end: number };
/** The rest of one week in numbers, from today or from its Monday. */
export function facts(plan: Plan, week = 0): Facts {
  const from = week ? week * WEEK : TODAY, days = Array.from({ length: week ? WEEK : WEEK - TODAY }, (_, i) => from + i), here = ahead(plan).filter((i) => i.day! >= from && i.day! < (week + 1) * WEEK);
  return { workouts: here.length, minutes: here.reduce((n, i) => n + minutes(i), 0), sets: here.reduce((n, i) => n + setsIn(i.parts), 0), rest: days.filter((d) => !strengthOn(plan, d)).length, end: lastDay(plan) };
}

/** The first day this week that is free of strength work and brings no clash, or the first free one. */
export function bestDay(plan: Plan, id: string): number {
  const free = DAYS_LEFT.filter((d) => d > TODAY && !strengthOn(plan, d));
  return free.find((d) => !newClashes(plan, change(plan, { do: 'move', id, to: d })).length) ?? free[0] ?? WEEK + 1;
}

/** Every workout from this one on takes the place of the one after it, so the training days stay the same. */
export function wait(plan: Plan, id: string): Change[] {
  const all = ahead(plan), at = all.findIndex((i) => i.id === id), last = all[all.length - 1], gone = plan.items.find((i) => i.id === id)!;
  const line = at < 0 ? [gone, ...all] : all.slice(at), after = last.day! + (weekday(last.day!) === 4 ? 3 : 2);
  return line.map((i, n) => ({ do: 'move', id: i.id, to: at < 0 ? (n < line.length - 1 ? line[n + 1].day! : after) : n < line.length - 1 ? line[n + 1].day! : after }));
}
/** Days without strength work between two hard days for the same area, for each area, over the next days. */
export function gaps(plan: Plan, area: Area, until = 2 * WEEK): { day: number; id: string; rest: number | null }[] {
  const hard = ahead(plan).filter((i) => i.day! < until && hardAreas(i.parts).includes(area));
  return hard.map((i, n) => ({ day: i.day!, id: i.id, rest: n ? i.day! - hard[n - 1].day! - 1 : null }));
}
export const leastRest = (plan: Plan, area: Area, until?: number): number | null => { const all = gaps(plan, area, until).flatMap((g) => (g.rest === null ? [] : [g.rest])); return all.length ? Math.min(...all) : null; };
/** Puts one workout back the way the usual week has it, and gives back whatever had been joined to it. */
export function restore(plan: Plan, id: string): Plan {
  const now = get(plan, id), others = now.workouts.length > 1 ? now.workouts : [], week = weekOf(now.home);
  const back = (i: Item): Item => { const w = i.id.split('-')[0] as WorkoutId; return { ...i, workouts: [w], parts: WORKOUT[w].parts, day: i.home, status: i.home < TODAY ? 'missed' : 'planned' }; };
  return { ...plan, items: plan.items.map((i) => (i.id === id || (others.includes(i.id.split('-')[0] as WorkoutId) && weekOf(i.home) === week && i.status === 'joined') ? back(i) : i)) };
}

/** Finds a day for one workout, and lets the next one wait a day when that keeps a day between them. */
export function repair(plan: Plan, id: string, day = bestDay(plan, id)): Change[] {
  const move: Change = { do: 'move', id, to: day }, rough = newClashes(plan, change(plan, move)).find((c) => !c.sameDay && c.b.id !== id); if (!rough) return [move];
  const both: Change[] = [move, { do: 'move', id: rough.b.id, to: rough.b.day! + 1 }];
  return strengthOn(plan, rough.b.day! + 1) || newClashes(plan, apply(plan, both)).length ? [move] : both;
}

/* ---------------- fitting the week round the time someone has ---------------- */

/** Minutes for each day of this week. The cheapest arrangement wins: as little left out, moved and crowded as possible. */
export function fitWeek(plan: Plan, times: readonly number[], withMissed: boolean): Change[] {
  const todo = plan.items.filter((i) => isStrength(i) && weekOf(i.home) === 0 && (i.status === 'planned' || (withMissed && i.status === 'missed')));
  const COST = { out: 60, join: 24, set: 1.6, moved: 4, perDay: 2, clash: 14, order: 3 }, LEAST = 15;
  let best: { cost: number; changes: Change[] } = { cost: Infinity, changes: [] };
  const walk = (n: number, places: (number | null)[]) => {
    if (n < todo.length) { for (const d of [...DAYS_LEFT.filter((x) => times[x] >= LEAST), null]) walk(n + 1, [...places, d]); return; }
    const changes: Change[] = []; let cost = 0;
    for (const day of new Set(places)) {
      const here = todo.filter((_, i) => places[i] === day);
      if (day === null) { for (const i of here) { cost += COST.out; if (i.status !== 'missed') changes.push({ do: 'leave', id: i.id }); } continue; }
      for (const i of here) if (i.day !== day) { cost += i.status === 'missed' ? 0 : COST.moved + COST.perDay * Math.abs(day - i.day!); changes.push({ do: 'move', id: i.id, to: day }); }
      if (here.length > 2) { cost += 999; continue; }
      if (here.length === 2) { cost += COST.join; const [into, id] = here[1].home === day ? [here[1], here[0]] : [here[0], here[1]]; changes.push({ do: 'join', id: id.id, into: into.id, day, mins: times[day] }); }
      else if (minutes(here[0]) > times[day]) changes.push({ do: 'short', id: here[0].id, mins: times[day] });
    }
    const after = apply(plan, changes);
    for (const i of after.items) if (isOn(i) && weekOf(i.home) === 0) cost += COST.set * leftOut(i.parts).reduce((s, p) => s + p.sets, 0);
    cost += COST.clash * newClashes(plan, after, WEEK + 1).length;
    const order = todo.map((_, i) => places[i]).filter((d): d is number => d !== null); order.forEach((d, i) => order.slice(i + 1).forEach((e) => { if (e < d) cost += COST.order; }));
    if (cost < best.cost) best = { cost, changes };
  };
  walk(0, []); return best.changes;
}

/* ---------------- what someone types ---------------- */

export type Heard = 'late' | 'night' | 'away' | 'missed' | 'hurt' | 'swap' | null;
export function hear(text: string): Heard {
  const t = text.toLowerCase();
  if (/\b(hurt|hurts|pain|painful|sore|ache|aches|injur\w*|dizzy|ill|sick|fever)\b/.test(t)) return 'hurt';
  if (/\b(slept|sleep|tired|night|exhausted|awake)\b/.test(t)) return 'night';
  if (/\b(visit\w*|guests?|travel\w*|away|trip|family|staying|holiday)\b/.test(t)) return 'away';
  if (/\b(missed|monday|forgot|didn.t)\b/.test(t)) return 'missed';
  if (/\b(swap|switch|trade|change places)\b/.test(t)) return 'swap';
  if (/\b(late|meeting|work|busy|tonight|time)\b/.test(t)) return 'late';
  return null;
}
