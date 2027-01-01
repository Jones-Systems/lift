// What Coach learned, as plain sentences someone can read, change or delete, and what each one means to the plan. What is hard
// for them, where it is sore and what a doctor said are not here: the app already has one place for each of those.
import { LONG_DAY, NOTHING, PLACE_WORD, list, upper, heightLine, weightLine, type CareArea, type Condition, type DayKey, type Known, type Pass, type Units, type Want } from './model';
import type { Place as Part } from '../../core/care';

/** One thing Coach knows. `means` is how the plan reads the words. */
export type Entry = Readonly<{ words: string; means: Partial<Known> }>;
/** The sore places the app's own map has. Anywhere else stays a sentence. */
export const PART: Readonly<Partial<Record<CareArea, Part>>> = { knees: 'knee', back: 'lower-back', shoulders: 'shoulders', hips: 'hip', wrists: 'wrist', neck: 'neck', ankles: 'ankle' };

const LISTS = { wants: (x: unknown) => (x as Want).said, conditions: (x: unknown) => (x as Condition).words, unclear: String, passed: String, sore: JSON.stringify } as const satisfies Partial<Record<keyof Known, (x: unknown) => string>>;
type ListKey = keyof typeof LISTS;
const isList = (key: string): key is ListKey => key in LISTS, same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const has = (k: Known, key: ListKey, x: unknown) => (k[key] as readonly unknown[]).some((o) => LISTS[key](o) === LISTS[key](x));

/** Adds what a sentence means to what is known. */
export function add(k: Known, means: Partial<Known>): Known {
  const next: Record<string, unknown> = { ...k };
  for (const [key, value] of Object.entries(means)) next[key] = isList(key) ? [...k[key], ...(value as readonly unknown[]).filter((x) => !has(k, key, x))] : key === 'limits' ? { ...k.limits, ...(value as Known['limits']) } : value;
  return next as Known;
}
/** What is left once these have been said. */
function without(k: Known, means: Partial<Known>): Known {
  const next: Record<string, unknown> = { ...k };
  for (const [key, value] of Object.entries(means)) next[key] = isList(key) ? (k[key] as readonly unknown[]).filter((x) => !(value as readonly unknown[]).some((o) => LISTS[key](o) === LISTS[key](x))) : key === 'limits' ? { ...k.limits, stairs: undefined } : NOTHING[key as keyof Known];
  return next as Known;
}
/** A sentence stays as long as everything in it is still so. */
const stands = (k: Known, means: Partial<Known>) => Object.entries(means).every(([key, value]) => (isList(key) ? (value as readonly unknown[]).every((x) => has(k, key, x)) : key === 'limits' ? same(k.limits.stairs, (value as Known['limits']).stairs) : same(k[key as keyof Known], value)));

/** Only what belongs in a sentence here. The rest has its own place in the app. */
export const sentencePart = (k: Known): Known => ({ ...k, name: '', nameFrom: null, nameSure: false, cleared: null, avoid: [], limits: k.limits.stairs && k.limits.stairs.can !== 'fine' ? { stairs: k.limits.stairs } : {}, sore: k.sore.filter((x) => !PART[x.area]) });
/** What someone's own sentence added or changed. */
export function meaning(before: Known, after: Known): Partial<Known> {
  const a = sentencePart(before), b = sentencePart(after), out: Record<string, unknown> = {};
  for (const key of Object.keys(b) as (keyof Known)[]) { if (same(a[key], b[key])) continue; if (!isList(key)) { out[key] = b[key]; continue; } const more = (b[key] as readonly unknown[]).filter((x) => !has(a, key, x)); if (more.length) out[key] = more; }
  return out as Partial<Known>;
}

const a = (thing: string) => (/^barbell|press$|[^s]$/.test(thing) ? `a ${thing}` : thing);
const long = (said: string | null) => (said && said.split(' ').length > 4 && !said.endsWith('…') ? upper(said) : null);
const PASS = new Map<Pass, string>([['wants', 'what I want'], ['moves', 'what’s hard for me'], ['floorhow', 'getting to the floor'], ['rest', 'which movements are hard'], ['health', 'my health'], ['experience', 'what I’ve done before'], ['place', 'where I train'], ['gear', 'what I have to train with'], ['gymgear', 'what my gym has'], ['week', 'my week'], ['days', 'which days suit me'], ['minutes', 'how long I have'], ['numbers', 'my numbers'], ['age', 'my age'], ['weight', 'my weight'], ['height', 'my height'], ['name', 'my name']]);
const named = (days: readonly DayKey[]) => (days.length === 7 ? 'every day' : `on ${list(days.map((d) => LONG_DAY[d]))}`);

/** Everything in plain sentences, one for each thing. */
function sentences(k: Known, units: Units): Entry[] {
  const out: Entry[] = [], say = (words: string, means: Partial<Known>) => out.push({ words, means: Object.fromEntries(Object.entries(means).filter(([key, value]) => !same(value, NOTHING[key as keyof Known]))) }), { stairs } = k.limits, home = k.places.length || k.gear || k.gymGear;
  for (const w of k.wants) say(/^(?:more|less|better|a|an|the|my|some|good)\b/i.test(w.said) ? `I’d like ${w.said}` : `I’d like to ${w.said}`, { wants: [w] });
  if (stairs) say(stairs.said ? upper(stairs.said) : { fine: 'Stairs are fine', help: 'I can do stairs with help', hard: 'Stairs are hard for me', rather: 'I’d rather not do stairs', cant: 'I can’t do stairs', unsure: 'I’m not sure about stairs' }[stairs.can], { limits: { stairs } });
  for (const x of k.sore) say(upper(x.said ?? 'I have another sore spot'), { sore: [x] });
  // The same words can be about the stairs and about a condition. They are one sentence.
  for (const c of k.conditions) { const at = out.findIndex((e) => e.words === upper(c.said)); if (at < 0) say(upper(c.said), { conditions: [c] }); else out[at] = { ...out[at], means: { ...out[at].means, conditions: [c] } }; }
  for (const u of k.unclear) say(upper(u), { unclear: [u] });
  if (k.nothingElse) say('There’s nothing else about my health to mention', { nothingElse: true });
  if (k.experience) say(long(k.experienceSaid) ?? { new: 'Strength training is new to me', returning: 'I’ve done strength training before', regular: 'I train regularly' }[k.experience], { experience: k.experience, experienceSaid: k.experienceSaid });
  if (home) { const things = [...(k.gear ?? []), ...(k.gymGear ?? [])], where = k.places.map((p) => PLACE_WORD[p].toLowerCase()); say(`I${where.length ? '' : ' have'}${where.length ? ` train ${list(where)}` : ''}${things.length ? `${where.length ? ', with' : ''} ${list([...new Set(things)].map(a))}` : k.gear ? `${where.length ? ', with' : ''} no equipment` : ''}`, { places: k.places, gear: k.gear, gymGear: k.gymGear, gearSaid: k.gearSaid }); }
  if (k.days.length || k.minutes) say(`I can train${k.days.length ? ` ${named(k.days)}` : ''}${k.minutes ? `${k.days.length ? ',' : ''} for about ${k.minutes} minutes` : ''}`, { days: k.days, daysChosen: k.daysChosen, minutes: k.minutes, weekSaid: k.weekSaid });
  const body = [...(k.age ? [`I’m ${Math.round(k.age.value)}`] : []), ...(k.height ? [`${k.age ? '' : 'I’m '}${heightLine(k.height.value, units)} tall`] : []), ...(k.weight ? [`${k.age || k.height ? '' : 'I '}weigh ${weightLine(k.weight.value, units)}`] : [])];
  if (body.length) say(list(body), { ...(k.age && { age: k.age }), ...(k.height && { height: k.height }), ...(k.weight && { weight: k.weight }) });
  if (k.passed.length) say(`I’d rather not talk about ${list(k.passed.map((p) => PASS.get(p)!), 'or')}`, { passed: k.passed });
  return out;
}
/** The same sentences as before where they still hold, in the same order, then a new one for anything no sentence says yet. */
export function sayAll(known: Known, units: Units, kept: readonly Entry[] = []): Entry[] {
  const k = sentencePart(known), stay = kept.filter((e) => stands(k, e.means));
  return [...stay, ...sentences(stay.reduce((left, e) => without(left, e.means), k), units)];
}
