// Says what a fit means for the person it was made for: how the lift looks on them, where that comes from, what helps today
// and when the help is no longer needed. Every number is solved on their own body. Nothing here calls a body long, short,
// good or bad, and nothing claims to prevent an injury.
import type { AnatomyHeader, Body } from '../body';
import { createBody } from '../body';
import type { Exercise } from '../exercise';
import { createStills } from '../motion';
import { fitExercise, readStill, USUAL_ANKLE, type Fitted, type Limits, type Reading, type Setup } from './fit';
import { buildOf, vary, type Build, type Person } from './person';
import { factorsOf, shapeBody } from './shape';

/** Who it is for. `ankleError` is one standard deviation of the ankle reading, in degrees. */
export type Lifter = { person: Person; limits?: Limits; ankleError?: number };
/**
 * What a loaded ankle has, from a shin's lean in degrees when the knee is pushed forward over a flat foot, unloaded, as a
 * phone held against the shin reads it. Lifters at the bottom of a squat used 11.4 degrees less than that, give or take
 * 4.4 (Fuglsang and others 2017), and a phone is good to about 3. `seen` is the deepest bend already filmed in a squat with
 * the heels down: an ankle that has done it can do it.
 */
export function ankleFrom({ shin, seen }: { shin?: number; seen?: number }): Pick<Lifter, 'limits' | 'ankleError'> {
  if (shin === undefined) return {};
  return { limits: { ankle: Math.min(USUAL_ANKLE, Math.max(8, shin - 11.4, seen ?? 0)) }, ankleError: Math.hypot(4.4, 3) };
}
/** `low` and `high` hold two times in three, given how well the lengths and the ankles are known. */
export type Fact = { what: 'lean' | 'depth' | 'hands' | 'step' | 'hips' | 'bar'; value: number; low?: number; high?: number; /** The same lift on a usual build of this height with usual ankles. */ usual: number; unit: 'degrees' | 'cm'; text: string };
/** Degrees of squat lean, and what they come from. `together` is what limbs and ankles add only because they meet in one person. */
export type Why = { usual: number; limbs: number; ankles: number; together: number };
/** A change of setup, solved on this person. `short` is how many centimetres the hips stop above full depth. */
export type Way = { help: 'stance' | 'heels' | 'both' | 'blocks'; setup: Setup; lean: number; short: number; enough: boolean };
export type Step = { when: 'now' | 'meanwhile' | 'later'; text: string; setup?: Setup };
export type Guide = { lift: string; fitted: Fitted; facts: Fact[]; why?: Why; ways: Way[]; path: Step[]; /** The ankle bend at which this lift needs no help, in degrees. */ free?: number };

/** Feet a good deal wider than hip width, turned out to match. The widest stance that every body in the tests can hold. */
const WIDE: Setup = { stance: 2.3, toeOut: 25 };
/** Metres of heel lift: a small plate under each heel, or lifting shoes. Studies used 2 to 2.5 cm. */
const HEELS: Setup = { wedge: 0.02 };
/** A squat this many degrees further over than the same limbs need with usual ankles is one the ankles spoil. */
const LEEWAY = 5;
/** Degrees from upright at which a deadlift starts with the back all but level. */
const LEVEL = 80;
/** Degrees that ankle work can be expected to give. Trials of calf stretching found 2 to 3 (Radford and others 2006), and trials of loaded work disagree. */
const GAIN = 4;

const DEG = Math.PI / 180, whole = (n: number): number => Math.round(n);
type Case = { fitted: Fitted; top: Reading; low: Reading };
type Mine = { file: Exercise; was: Body; build: Build; body: Body; usual: Body; limits: Limits; run: (body: Body, limits: Limits, setup?: Setup) => Case; shape: (b: Build) => Body; ankleError: number };
type Told = Omit<Guide, 'lift' | 'fitted'> & { fitted?: Fitted };

/** The least ankle bend for which `good` holds, or nothing if even usual ankles do not do it. */
function least(from: number, good: (ankle: number) => boolean): number | undefined {
  let lo = from, hi = USUAL_ANKLE; if (!good(hi)) return undefined;
  while (hi - lo > 0.5) { const m = (lo + hi) / 2; if (good(m)) hi = m; else lo = m; }
  return Math.ceil(hi);
}
/** How far a number moves when thighs and ankles are off by one standard deviation. */
function unsure(m: Mine, value: (c: Case) => number): number {
  const half = (a: Case, b: Case): number => Math.abs(value(a) - value(b)) / 2, { ankle } = m.limits;
  return Math.hypot(half(m.run(m.shape(vary(m.build, 'thigh', 1)), m.limits), m.run(m.shape(vary(m.build, 'thigh', -1)), m.limits)), ankle === undefined ? 0 : half(m.run(m.body, { ...m.limits, ankle: ankle + m.ankleError }), m.run(m.body, { ...m.limits, ankle: ankle - m.ankleError })));
}
const ankleWork = (now: number, need: number): Step => ({ when: 'meanwhile', text: need - now <= GAIN
  ? `Stretch your calves most days. You need about ${need - now}° more ankle bend, and that is within what most people gain.`
  : `Calf stretching usually adds only 2 to 3°, and you are about ${need - now}° away. Treat the help as part of your setup, not as a stopgap.` });
const measureFirst = (need: number): Step => ({ when: 'meanwhile', text: `We do not know how far your ankles bend yet. If it is less than about ${need}°, this lift changes for you.` });

function squat(m: Mine): Told {
  const { run, body, usual, limits } = m, mine = run(body, limits), loose = run(body, {}), plain = run(usual, {}), fact: Fact[] = [], path: Step[] = [];
  /** Centimetres the hips stop above full depth. */
  const short = (c: Case): number => Math.max(0, Math.sin(c.low.thigh * DEG) - Math.sin(loose.low.thigh * DEG)) * m.build.parts.thigh.cm, good = (c: Case): boolean => short(c) < 1 && c.low.lean <= loose.low.lean + LEEWAY;
  const give = unsure(m, (c) => c.low.lean), lean = mine.low.lean, own = whole(loose.low.lean), stopped = short(mine);
  fact.push({ what: 'lean', value: lean, low: lean - give, high: lean + give, usual: plain.low.lean, unit: 'degrees', text: `At the bottom your back leans about ${whole(lean)}°.${good(mine) ? ' That suits your build, so there is no need to force yourself upright.' : ` With freer ankles it would be about ${own}°.`}` });
  if (stopped >= 1) fact.push({ what: 'depth', value: stopped, usual: 0, unit: 'cm', text: `Flat-footed, your squat stops about ${whole(stopped)} cm above full depth. Going lower would tip you over.` });
  // How far everyone would have to lean to get all the way down, so that the four can be compared.
  const need = (b: Body, l: Limits): number => run(b, l, { anyway: true }).low.lean;
  let why: Why | undefined;
  if (limits.ankle !== undefined) try { const both = need(body, limits), stiff = need(usual, limits), u = plain.low.lean; why = { usual: u, limbs: loose.low.lean - u, ankles: stiff - u, together: both - loose.low.lean - stiff + u }; } catch { /* No squat goes all the way down with these ankles, so there is nothing to split. */ }
  const free = least(5, (ankle) => good(run(body, { ...limits, ankle })));
  if (limits.ankle === undefined) return { facts: fact, ways: [], path: free ? [measureFirst(free)] : [], free };
  if (good(mine)) return { facts: fact, why, ways: [], path: [], free };
  const ways = ([['stance', WIDE], ['heels', HEELS], ['both', { ...WIDE, ...HEELS }]] as const).map(([help, setup]): Way => { const c = run(body, limits, setup); return { help, setup, lean: c.low.lean, short: short(c), enough: good(c) }; });
  const best = ways.find((w) => w.enough) ?? [...ways].sort((a, b) => a.short - b.short || a.lean - b.lean)[0];
  const put = { stance: 'Stand wider, with your toes turned out a little more.', heels: 'Put 2 cm under your heels, or wear lifting shoes.', both: 'Put 2 cm under your heels and stand wider, with your toes turned out a little more.', blocks: '' }[best.help];
  path.push({ when: 'now', setup: best.setup, text: `${put} ${best.short < 1 ? `You then get all the way down, leaning about ${whole(best.lean)}°.` : `You then get ${whole(stopped - best.short)} cm lower. Stop there, ${whole(best.short)} cm above full depth.`}` });
  if (free) path.push(ankleWork(whole(limits.ankle), free), { when: 'later', text: `Once your ankles bend about ${free}°, try it flat-footed again.` });
  return { facts: fact, why, ways, path, free };
}

function deadlift(m: Mine): Told {
  const { run, body, usual, limits } = m, mine = run(body, limits), plain = run(usual, {}), loose = run(body, {}), lean = mine.top.lean, give = unsure(m, (c) => c.top.lean);
  const facts: Fact[] = [{ what: 'lean', value: lean, low: lean - give, high: lean + give, usual: plain.top.lean, unit: 'degrees', text: `You start with your back about ${whole(90 - lean)}° above level, and your shoulders just ahead of the bar.${lean > loose.top.lean + LEEWAY ? ` With freer ankles your hips would start lower, and your back about ${whole(90 - loose.top.lean)}° above level.` : ''}` }];
  if (lean <= LEVEL) return { facts, ways: [], path: [] };
  const ways: Way[] = [0.025, 0.05, 0.075, 0.1].map((blocks) => { const c = run(body, limits, { blocks }); return { help: 'blocks', setup: { blocks }, lean: c.top.lean, short: 0, enough: c.top.lean <= LEVEL }; }), best = ways.find((w) => w.enough) ?? ways[3];
  const free = loose.top.lean <= LEVEL ? least(5, (ankle) => run(body, { ...limits, ankle }).top.lean <= LEVEL) : undefined;
  const path: Step[] = [{ when: 'now', setup: best.setup, text: `Raise the plates ${best.setup.blocks! * 100} cm. Your back then starts about ${whole(90 - best.lean)}° above level instead of ${whole(90 - lean)}°.` }];
  if (free && limits.ankle !== undefined) path.push(ankleWork(whole(limits.ankle), free), { when: 'later', text: `Once your ankles bend about ${free}°, try it from the floor.` });
  return { facts, ways, path, free };
}

function lunge(m: Mine): Told {
  const long = (c: Case, b: Body): number => { const back = c.fitted.exercise.feet.rear!.back as [number, number][]; return Math.max(...back.map(([, v]) => v)) * (b.leg.L.thigh + b.leg.L.shank) * 100; };
  const { run, body, usual, limits } = m, mine = run(body, limits), loose = run(body, {}), step = long(mine, body), own = long(loose, body), more = step - own, free = Math.ceil(Math.max(loose.low.ankle, 0));
  const facts: Fact[] = [{ what: 'step', value: step, usual: long(run(usual, {}), usual), unit: 'cm', text: `Step back about ${whole(step)} cm, measured from toe to toe.` }];
  if (limits.ankle === undefined) return { facts, ways: [], path: [measureFirst(free)], free };
  return { facts, ways: [], free, path: more < 2 ? [] : [{ when: 'now', text: `That is ${whole(more)} cm further than with freer ankles. It keeps your front shin more upright, so your heel stays down.` }] };
}

/** Lifts where only the place of the hands follows from the body. */
const hands = (why: string) => (m: Mine): Told => {
  const wide = (c: Case, b: Body): number => (c.fitted.exercise.hands as { grip: number }).grip * b.biacromial * 100, value = wide(m.run(m.body, m.limits), m.body);
  return { facts: [{ what: 'hands', value, usual: wide(m.run(m.usual, {}), m.usual), unit: 'cm', text: `Hold with the middle of your hands about ${whole(value)} cm apart${why}` }], ways: [], path: [] };
};
const press = hands('. Your forearms then stand upright under the load.'), row = hands(', a little wider than your shoulders.');
function hinge(m: Mine): Told {
  const low = (c: Case, b: Body): number => (b.leg.L.ankle[1] + b.leg.L.shank - c.low.bar) * 100, mine = m.run(m.body, m.limits), value = low(mine, m.body);
  return { facts: [{ what: 'bar', value, usual: low(m.run(m.usual, {}), m.usual), unit: 'cm', text: `Lower the bar to about ${whole(Math.abs(value))} cm ${value >= 0 ? 'below' : 'above'} your knees, then come up.` }], ways: [], path: mine.fitted.gave.includes('depth') ? [{ when: 'now', text: 'Stop there. Further down, your back would have to round or the plates would touch the floor.' }] : [] };
}
const same = (): Told => ({ facts: [], ways: [], path: [] });
const LIFTS: Record<string, (m: Mine) => Told> = { 'back-squat': squat, deadlift, 'reverse-lunge': lunge, 'romanian-deadlift': hinge, 'bench-press': press, 'bent-over-row': row, 'overhead-press': press, 'push-up': press, 'pull-up': press };

/** Solves one lift for one person and says what it means. Give it the model file as it was scanned. */
export function guideFor(file: Exercise, header: AnatomyHeader, { person, limits = {}, ankleError = 3 }: Lifter): Guide {
  const was = createBody(header), shape = (b: Build): Body => shapeBody(header, factorsOf(b, person.group)).body, build = buildOf(person), body = shape(build), usual = shape(buildOf({ heightCm: person.heightCm, group: person.group }));
  const run = (b: Body, l: Limits, setup: Setup = {}): Case => { const fitted = fitExercise(file, was, b, l, setup), still = createStills(b, fitted.exercise, true); return { fitted, top: readStill(b, still(0)), low: readStill(b, still(1)) }; };
  return { lift: file.id, fitted: fitExercise(file, was, body, limits), ...(LIFTS[file.id] ?? same)({ file, was, build, body, usual, limits, run, shape, ankleError }) };
}

/** Everything one person should hear, over all their lifts: which need a change of setup today, and the ankle bend that frees them all. */
export function planFor(files: readonly Exercise[], header: AnatomyHeader, lifter: Lifter): { guides: Guide[]; helped: string[]; free?: number } {
  const guides = files.map((f) => guideFor(f, header, lifter)), helped = guides.filter((g) => g.path.some((s) => s.when === 'now')), free = helped.flatMap((g) => g.free ?? []);
  return { guides, helped: helped.map((g) => g.lift), ...(free.length ? { free: Math.max(...free) } : {}) };
}
