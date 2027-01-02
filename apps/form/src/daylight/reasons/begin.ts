// The first plan, made from what someone wants to be able to do. Each reason takes its turn to put a movement in, then the basics that
// are still missing get room. Limits, sore spots, equipment and time are asked of every movement, with the same rules as the rest of the app.
import { movementById, movements } from '../../movements/data/movements';
import type { MovementItem } from '../../movements/contract';
import { amountOf, areasPhrase, has, inOrder as daysInOrder, MOVES_IN, onHold, restOf, SAMPLE, START, type Answers, type Experience, type Limit, type LimitId } from '../../whole/first/why/model';
import { answerFor, spotsFrom } from '../../whole/core/care';
import { TODAY } from '../../whole/core/dates';
import type { Facts, FirstMove, FirstResult } from '../../whole/core/types';
import { adds, kinds, mainFor, reasonsOf, type Mine, type Pick, type Reason } from './why';

export type Told = Answers & { picks: readonly Pick[]; /** Minutes after midnight, once someone turns reminders on. */ remind: number | null; /** What they said, kept word for word when Form could not place it. */ notes: readonly string[] };
export const nothing: Told = { ...START, picks: [], remind: null, notes: [] };
export const sampleTold: Told = { ...SAMPLE, limits: {}, limitsNone: true, areas: [], areasNone: true, worsening: null, places: ['home'], gear: { home: ['dumbbells', 'bench', 'chair', 'step'], gym: [], outdoors: [] }, picks: ['stairs', 'carry', 'floor'].map((kind) => ({ id: kind, kind })), remind: null, notes: [] };

const saidAs = (a: Told, word: Limit) => (Object.keys(a.limits) as LimitId[]).filter((id) => a.limits[id] === word);
/** Just enough of a person for the app's own rules to answer. */
export const asFacts = (a: Told, base: Facts): Facts => ({ ...base, profile: { name: a.name, units: a.units, onHold: false, limits: saidAs(a, 'cant'), helped: saidAs(a, 'help'), rather: saidAs(a, 'rather') }, sessions: [], workouts: [], live: null, areas: { body: { sore: spotsFrom(a.areas, onHold(a)), avoid: a.avoid }, reasons: { picks: [...a.picks], checked: [], only: null, later: null } satisfies Mine } });

export type Part = { id: string; /** Null when it is one of the basics. */ reason: Reason | null; why: string; /** What it stands in for, and because of which answer. */ instead: string | null; help: string | null; sets: number; amount: number; unit: 'reps' | 'seconds'; swaps: string[] };
export type Made = { days: { name: string; parts: Part[] }[]; minutes: number; hold: boolean; rest: number };
const MOST_LEVEL: Record<Experience, number> = { new: 2, some: 2, regular: 3 };
const basics: readonly (readonly [MovementItem['family'], string])[] = [['legs', 'Sitting down and standing up, which every plan needs.'], ['back', 'Pulling, to balance the pushing.'], ['chest', 'Pushing, for your chest and arms.'], ['hips', 'Picking things up with your hips.'], ['middle', 'Holding your middle steady.'], ['arms', 'Lifting with your arms.']];

export function makePlan(a: Told, base: Facts): Made {
  const f = asFacts(a, base), level = MOST_LEVEL[a.experience ?? 'new'], minutes = a.minutes ?? 30, count = MOVES_IN[minutes], owned = new Set(a.places.flatMap((p) => [...a.gear[p]])), known = a.places.length > 0, reasons = reasonsOf(f), hold = onHold(a);
  const gear = (id: string) => !known || has(owned, id) || (id === 'sit-to-stand' && a.places.includes('home')), ok = (id: string) => { const { is } = answerFor(f, id); return is === 'yes' || is === 'help'; }, much = (r: Reason, id: string) => kinds[r.kind].adds[id]?.[0] ?? 0;
  const ranked = (r: Reason) => movements.filter((m) => much(r, m.id) && m.level <= level && gear(m.id)).sort((x, y) => much(r, y.id) - much(r, x.id) || (a.experience === 'new' ? x.level - y.level : y.level - x.level));
  const day = (used: ReadonlySet<string>): Part[] => {
    const parts: Part[] = [], taken = new Set<string>(), families = new Map<string, number>();
    const put = (m: MovementItem, reason: Reason | null, why: string, ideal: string | null, swaps: string[]) => {
      const no = ideal && ideal !== m.id ? answerFor(f, ideal) : null; taken.add(m.id); families.set(m.family, (families.get(m.family) ?? 0) + 1);
      parts.push({ id: m.id, reason, why, instead: no && (no.is === 'never' || no.is === 'rather') ? `In place of ${movementById[ideal!].name.toLowerCase()}. ${no.why}.` : null, help: answerFor(f, m.id).help ?? null, sets: a.experience === 'regular' && minutes > 20 ? 3 : 2, amount: m.start.reps ?? m.start.seconds ?? 8, unit: m.start.seconds ? 'seconds' : 'reps', swaps });
    };
    const fresh = (list: MovementItem[]) => [...list.filter((m) => !used.has(m.id)), ...list.filter((m) => used.has(m.id))];
    const fromReasons = (until: number) => { for (let round = 0; round < 4 && parts.length < until; round += 1) for (const r of reasons) { if (parts.length >= until) break; const all = fresh(ranked(r)).filter((m) => !taken.has(m.id)), fits = all.filter((m) => ok(m.id) && (families.get(m.family) ?? 0) < 2); if (fits[0]) put(fits[0], mainFor(f, fits[0].id) ?? r, adds(r, fits[0].id) ?? '', all[0]?.id ?? null, fits.slice(1, 5).map((m) => m.id)); } };
    fromReasons(Math.max(reasons.length, count - 2));
    for (const [family, why] of basics) { if (parts.length >= count) break; if (families.get(family)) continue; const all = fresh(movements.filter((m) => m.family === family && m.level <= level && gear(m.id) && !taken.has(m.id)).sort((x, y) => x.level - y.level)), fits = all.filter((m) => ok(m.id)); if (fits[0]) { const r = mainFor(f, fits[0].id); put(fits[0], r, r ? adds(r, fits[0].id) ?? why : why, null, fits.slice(1, 5).map((m) => m.id)); } }
    fromReasons(count);
    const order = (p: Part) => { const i = reasons.findIndex((r) => r.id === p.reason?.id); return i < 0 ? 9 : i; };
    return parts.sort((x, y) => order(x) - order(y)).map((p) => { const to = a.swaps[p.id]; if (!to || !p.swaps.includes(to) || !ok(to)) return p; const m = movementById[to], r = p.reason && adds(p.reason, to) ? p.reason : mainFor(f, to); return { ...p, id: to, reason: r, why: r ? adds(r, to) ?? m.everyday : m.everyday, instead: `You chose it over ${movementById[p.id].name.toLowerCase()}.`, help: answerFor(f, to).help ?? null, amount: m.start.reps ?? m.start.seconds ?? 8, unit: m.start.seconds ? 'seconds' : 'reps', swaps: [p.id, ...p.swaps.filter((x) => x !== to)] }; });
  };
  if (hold) return { days: [{ name: 'Full body', parts: [] }], minutes, hold, rest: restOf(a) };
  const one = day(new Set()), two = a.days.length > 1 ? day(new Set(one.map((p) => p.id))) : [];
  return { days: two.length && two.some((p) => !one.some((q) => q.id === p.id)) ? [{ name: 'Full body, one', parts: one }, { name: 'Full body, two', parts: two }] : [{ name: 'Full body', parts: one }], minutes, hold, rest: restOf(a) };
}
export const sayPart = (p: Part) => amountOf({ ...p, name: '', perSide: !!movementById[p.id].perSide, gentler: null, weighted: false, instead: null });
export const waitsFor = (a: Told) => areasPhrase(a.areas);

/** What the app gets. Weights are found in the first workouts, never asked for. */
export function resultFrom(a: Told, made: Made): FirstResult {
  const moves = (parts: Part[]): FirstMove[] => parts.map((p) => ({ id: p.id, sets: p.sets, amount: p.amount, unit: p.unit, why: [p.why, p.instead].filter(Boolean).join(' '), ...(p.instead && { instead: p.instead }) }));
  return { name: a.name.trim(), planName: made.days[0].name, minutes: made.minutes, days: daysInOrder(a.days.length ? a.days : ['mon', 'thu']), units: a.units, moves: moves(made.days[0].parts), ...(made.days.length > 1 && { turns: made.days.map((d) => ({ planName: d.name, minutes: made.minutes, moves: moves(d.parts) })) }), onHold: made.hold, limits: saidAs(a, 'cant'), helped: saidAs(a, 'help'), rather: saidAs(a, 'rather'), sore: [...a.areas], avoid: a.avoid.trim(), rest: made.rest, ...(a.remind !== null && { remind: a.remind }),
    areas: { reasons: { picks: [...a.picks], checked: [], only: null, later: TODAY }, ...(a.notes.length ? { coach: { notes: [...a.notes] } } : null), body: typeof a.pounds === 'number' ? { weights: [{ date: TODAY, lb: Math.round(a.pounds) }] } : { weights: [], weightOff: a.pounds === 'private' } } };
}

/* ---------------- in someone's own words ---------------- */

const words: readonly (readonly [string, RegExp])[] = [['floor', /floor|get(ting)? (down|up)|kneel/], ['pushup', /push.?up/], ['kids', /kid|child|grand|toddler|baby/], ['stairs', /stair|step|hill|climb/], ['hike', /hik|trail|walk|trek|mountain/], ['tennis', /tennis|pickle|golf|sport|danc|ski|run|soccer|basketball/], ['garden', /garden|yard|plant/], ['reach', /reach|overhead|shelf|bin|lift/], ['carry', /carr|bag|grocer|suitcase|shopping|heavy/], ['steady', /steady|balanc|fall|wobbl|one foot/]];
/** What they said they want, as reasons. Words that fit none are kept as they are, on the closest kind. */
export function hearWants(text: string): Pick[] {
  const t = text.toLowerCase(), hit = words.filter(([, x]) => x.test(t)).map(([kind]) => ({ id: kind, kind })); if (hit.length || !t.trim()) return hit;
  const title = text.trim().replace(/^i (want|would like|’d like|'d like) to (be able to )?/i, ''), said = title[0].toUpperCase() + title.slice(1); return [{ id: `own-${said.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`, kind: 'stairs', title: said }];
}
