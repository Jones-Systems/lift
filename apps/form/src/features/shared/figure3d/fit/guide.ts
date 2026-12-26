// Says what a fit means for the person it was made for: how the lift looks on them, where that comes from, what helps today
// and when the help is no longer needed. Every number is solved on their own body. Nothing here calls a body long, short,
// good or bad, and nothing claims to prevent an injury.
import type { AnatomyHeader, Body } from '../body';
import { createBody } from '../body';
import type { Exercise } from '../exercise';
import { fitsFor, LEAST_ANKLE, USUAL_ANKLE, type Checked as Case, type Fitted, type Limits, type Setup } from './fit';
import { compareReach, flatFoot, haveFrom, needsFrom, WIDE, type Comparisons, type Evidence, type Have, type Stuck } from './needs';
import { buildOf, vary, type Build, type Person } from './person';
import { factorsOf, shapeBody } from './shape';

/** Who it is for. `ankleError` is one standard deviation of the ankle reading, in degrees. */
export type Lifter = Evidence & Comparisons & { person: Person; heelsLift?: boolean; observedLift?: string };
/** How far lifters lean a shin forward over a flat foot, unloaded, in degrees from upright: 42, give or take 5.7 (Fuglsang and others 2017). Active students average 39 to 51 (Dill and others 2014). */
const ORDINARY_SHIN = 42, SHIN_SPREAD = 5.7;
/** Degrees a phone held to the shin is off by. Testers did a little better; nobody has studied people doing it alone. */
const PHONE = 3;
/** Degrees by which lifters differ in how much of that lean they use under a bar. */
const RESERVE = 4.4;
/**
 * The ankle limit to fit with, from a shin's lean as a phone reads it. An ordinary reading or better changes nothing: that
 * person is fitted like anyone who was never measured. Each degree short of it counts for as much as a phone can be
 * believed. The limit stays at or above what lifters with the same reading used in a loaded squat, on average, and meets it at
 * 25 degrees, where the ankle is what stops them. `seen` is the deepest bend already filmed in a squat with the heels
 * down: an ankle that has done it can do it.
 */
export function ankleFrom({ shin, seen }: { shin?: number; seen?: number }): Pick<Lifter, 'limits' | 'ankleError'> {
  if (shin === undefined || !Number.isFinite(shin)) return {};
  const real = SHIN_SPREAD ** 2 / (SHIN_SPREAD ** 2 + PHONE ** 2), ankle = USUAL_ANKLE - real * Math.max(0, ORDINARY_SHIN - shin);
  const ankleError = Math.hypot(Math.sqrt(real) * PHONE, RESERVE);
  const { limits } = haveFrom({ ankle: { atLeast: seen, error: ankleError } }, { limits: { ankle: Math.max(LEAST_ANKLE, ankle) } });
  return { limits, ankleError };
}
/** `low` and `high` hold two times in three, given how well the lengths and the ankles are known. People of one build still differ by several degrees, so the words say "about". */
export type Fact = { what: 'lean' | 'depth' | 'hands' | 'step' | 'hips' | 'bar'; value: number; low?: number; high?: number; /** The same lift on a usual build of this height with usual ankles. */ usual: number; unit: 'degrees' | 'cm'; text: string };
/** Degrees of squat lean, and what they come from. `together` is what limbs and ankles add only because they meet in one person. */
export type Why = { usual: number; limbs: number; ankles: number; together: number };
/** A change of setup, solved on this person. `short` is how many centimetres the hips stop above full depth. */
export type Way = { help: 'stance' | 'heels' | 'both' | 'blocks'; setup: Setup; lean: number; short: number; enough: boolean };
/** `maybe` marks help that is only offered in case: the ankles as read do not need it, or slightly freer ones would not. */
export type Step = { when: 'now' | 'meanwhile' | 'later'; text: string; setup?: Setup; maybe?: true };
export type Reach = { needs: ReturnType<typeof needsFrom>; have: Have; stuck: Stuck; tryWider: boolean; text: string };
export type Guide = { lift: string; reach?: Reach; fitted: Fitted; /** `scanned` when no fit held: draw the file on the figure as scanned, and say `note`. */ body: 'theirs' | 'scanned'; note?: string; facts: Fact[]; why?: Why; ways: Way[]; path: Step[]; /** The ankle bend at which this lift needs no help, in degrees. */ free?: number };

/** Metres of heel lift: a small plate under each heel, or lifting shoes. Studies used 2 to 2.5 cm. */
const HEELS: Setup = { wedge: 0.02 };
/** A squat this many degrees further over than the same limbs need with usual ankles is one the ankles spoil. */
const LEEWAY = 5;
/** Degrees from upright at which a deadlift starts with the back all but level. */
const LEVEL = 80;
/** Degrees that ankle work can be expected to give. Trials of calf stretching found 2 to 3 (Radford and others 2006), and trials of loaded work disagree. */
const GAIN = 4;

const DEG = Math.PI / 180, whole = (n: number): number => Math.round(n);
/** A back this many degrees from upright, in words. Within 2 degrees of level, or past it, is level. */
const above = (lean: number): string => 90 - lean < 2 ? 'about level' : `about ${whole(90 - lean)}° above level`;
type Mine = { build: Build; body: Body; usual: Body; limits: Limits; run: (body: Body, limits: Limits, setup?: Setup) => Case; thigh: (sds: number) => Body; ankleError: number; observed: boolean };
type Told = Omit<Guide, 'lift' | 'fitted' | 'body'>;

/** Nothing, when some fit that was only a question does not exist. */
function attempt<T>(ask: () => T): T | undefined { try { return ask(); } catch (e) { if (e instanceof NoFit) return undefined; throw e; } }
class NoFit extends Error {}

/** The least ankle bend for which `good` holds, or nothing if even usual ankles do not do it. */
function least(from: number, good: (ankle: number) => boolean): number | undefined {
  const holds = (ankle: number): boolean => attempt(() => good(ankle)) ?? false;
  let lo = from, hi = USUAL_ANKLE; if (!holds(hi)) return undefined;
  while (hi - lo > 0.5) { const m = (lo + hi) / 2; if (holds(m)) hi = m; else lo = m; }
  return Math.ceil(hi);
}
/** The same person with ankles so many degrees freer. */
const bent = (l: Limits, by: number): Limits => ({ ...l, ankle: Math.min(USUAL_ANKLE, Math.max(LEAST_ANKLE, (l.ankle ?? USUAL_ANKLE) + by)) });
/** How far a number moves when thighs and ankles are off by one standard deviation. A side that cannot be fitted counts as far as the other. */
function unsure(m: Mine, value: (c: Case) => number): number {
  const { ankle } = m.limits, mid = value(m.run(m.body, m.limits)), half = (...sides: (() => Case)[]): number => { const off = sides.map((side) => attempt(() => Math.abs(value(side()) - mid))).filter((x) => x !== undefined); return off.length ? off.reduce((a, b) => a + b, 0) / off.length : 0; };
  const thigh = (sds: number) => (): Case => m.run(m.thigh(sds), m.limits), bend = (by: number) => (): Case => m.run(m.body, bent(m.limits, by));
  return Math.hypot(half(thigh(1), thigh(-1)), ankle === undefined ? 0 : half(bend(m.ankleError), bend(-m.ankleError)));
}
const ankleWork = (now: number, need: number): Step => ({ when: 'meanwhile', text: need - now <= GAIN
  ? `Try calf stretches. This setup needs about ${need - now}° more ankle bend without the help.`
  : `You could try calf stretches. With about ${need - now}° to go, keep the help for now.` });
const measureFirst = (need: number): Step => ({ when: 'meanwhile', text: `We do not know how far your ankles bend yet. If it is less than about ${need}°, this lift changes for you.` });

function squat(m: Mine): Told {
  const { run, body, usual, limits } = m, mine = run(body, limits), loose = run(body, {}), plain = run(usual, {}), fact: Fact[] = [], path: Step[] = [];
  /** Centimetres the hips stop above full depth. */
  const short = (c: Case): number => Math.max(0, Math.sin(c.low.thigh * DEG) - Math.sin(loose.low.thigh * DEG)) * m.build.parts.thigh.cm, good = (c: Case): boolean => short(c) < 1 && c.low.lean <= loose.low.lean + LEEWAY;
  const give = unsure(m, (c) => c.low.lean), lean = mine.low.lean, own = whole(loose.low.lean), stopped = short(mine);
  fact.push({ what: 'lean', value: lean, low: lean - give, high: lean + give, usual: plain.low.lean, unit: 'degrees', text: `Expect your back to lean about ${whole(lean)}° at the bottom, give or take a few.${good(mine) ? ' That suits your build, so there is no need to force yourself upright.' : ` The reference rep is nearer ${own}°.`}` });
  // Asked again with ankles one standard deviation freer and stiffer: help is only certain if both need it, and still worth a mention if one does.
  const fine = (by: number): boolean => limits.ankle !== undefined && (attempt(() => good(run(body, bent(limits, by)))) ?? false), sure = !fine(m.ankleError);
  if (stopped >= 1) { const off = unsure(m, short); fact.push({ what: 'depth', value: stopped, low: Math.max(0, stopped - off), high: stopped + off, usual: 0, unit: 'cm', text: `With your heels down, the figure turns back about ${whole(stopped)} cm above full depth.` }); }
  // How far everyone would have to lean to get all the way down, so that the four can be compared.
  const need = (b: Body, l: Limits): number => run(b, l, { anyway: true }).low.lean;
  let why: Why | undefined;
  if (!m.observed && limits.ankle !== undefined) why = attempt(() => { const both = need(body, limits), stiff = need(usual, limits), u = plain.low.lean; return { usual: u, limbs: loose.low.lean - u, ankles: stiff - u, together: both - loose.low.lean - stiff + u }; }); // Nothing to split if no squat goes all the way down with these ankles.
  const free = least(5, (ankle) => good(run(body, { ...limits, ankle })));
  if (limits.ankle === undefined) return { facts: fact, ways: [], path: free ? [measureFirst(free)] : [], free };
  if (!m.observed && good(mine) && fine(-m.ankleError)) return { facts: fact, why, ways: [], path: [], free };
  // Ankles that would do as read get help that suits them if they turn out stiffer.
  const asked = !m.observed && good(mine) ? bent(limits, -m.ankleError) : limits, ways = ([['stance', WIDE], ['heels', HEELS], ['both', { ...WIDE, ...HEELS }]] as const).map(([help, setup]): Way | undefined => attempt(() => { const c = run(body, asked, setup); return { help, setup, lean: c.low.lean, short: short(c), enough: good(c) }; })).filter((w) => w !== undefined);
  if (m.observed) return { facts: fact, ways, path: [], free };
  const best = ways.find((w) => w.enough) ?? [...ways].sort((a, b) => a.short - b.short || a.lean - b.lean)[0]; if (!best) return { facts: fact, why, ways, path: [], free };
  const put = { stance: 'Stand wider, with your toes turned out a little more.', heels: 'Put 2 cm under your heels, or wear lifting shoes.', both: 'Put 2 cm under your heels and stand wider, with your toes turned out a little more.', blocks: '' }[best.help];
  if (good(mine)) return { facts: fact, why, ways, path: [{ when: 'now', maybe: true, setup: best.setup, text: `If your heels lift or you tip back, try this. ${put}` }], free };
  path.push({ when: 'now', ...(sure ? {} : { maybe: true }), setup: best.setup, text: `${sure ? '' : 'If your heels lift or you tip back, try this. '}${put} ${best.short < 1 ? `You should then get all the way down, leaning about ${whole(best.lean)}°.` : `You should then get about ${whole(stopped - best.short)} cm lower. Stop there, about ${whole(best.short)} cm above full depth.`}` });
  if (free) path.push(ankleWork(whole(limits.ankle), free), { when: 'later', text: `At about ${free}° of ankle bend, try it flat-footed again. You can film a squat from the side with your heels in view.` });
  return { facts: fact, why, ways, path, free };
}

function deadlift(m: Mine): Told {
  const { run, body, usual, limits } = m, mine = run(body, limits), plain = run(usual, {}), loose = run(body, {}), lean = mine.top.lean, give = unsure(m, (c) => c.top.lean);
  const facts: Fact[] = [{ what: 'lean', value: lean, low: lean - give, high: lean + give, usual: plain.top.lean, unit: 'degrees', text: `Expect to start with your back ${above(lean)}, and your shoulders just ahead of the bar.${lean > loose.top.lean + LEEWAY ? ` In the reference rep the hips start lower, and the back ${above(loose.top.lean)}.` : ''}` }];
  if (lean <= LEVEL) return { facts, ways: [], path: [] };
  const ways = [0.025, 0.05, 0.075, 0.1].map((blocks): Way | undefined => attempt(() => { const c = run(body, limits, { blocks }); return { help: 'blocks', setup: { blocks }, lean: c.top.lean, short: 0, enough: c.top.lean <= LEVEL }; })).filter((w) => w !== undefined), best = ways.find((w) => w.enough) ?? ways[ways.length - 1]; if (!best) return { facts, ways, path: [] };
  const free = loose.top.lean <= LEVEL ? least(5, (ankle) => run(body, { ...limits, ankle }).top.lean <= LEVEL) : undefined;
  const sure = limits.ankle === undefined || !(attempt(() => run(body, bent(limits, m.ankleError)).top.lean <= LEVEL) ?? false);
  const path: Step[] = [{ when: 'now', ...(sure ? {} : { maybe: true }), setup: best.setup, text: `${sure ? '' : 'If your back starts almost level, try this. '}Raise the plates ${best.setup.blocks! * 100} cm. Your back should then start ${above(best.lean)}.` }];
  if (free && limits.ankle !== undefined) path.push(ankleWork(whole(limits.ankle), free), { when: 'later', text: `At about ${free}° of ankle bend, try it from the floor. You can film the start from the side with your heels in view.` });
  return { facts, ways, path, free };
}

function lunge(m: Mine): Told {
  const long = (c: Case, b: Body): number => { const back = c.fitted.exercise.feet.rear!.back as [number, number][]; return Math.max(...back.map(([, v]) => v)) * (b.leg.L.thigh + b.leg.L.shank) * 100; };
  const { run, body, usual, limits } = m, mine = run(body, limits), loose = run(body, {}), step = long(mine, body), own = long(loose, body), more = step - own, free = Math.ceil(Math.max(loose.maxAnkle, 0));
  const facts: Fact[] = [{ what: 'step', value: step, usual: long(run(usual, {}), usual), unit: 'cm', text: `Step back about ${whole(step)} cm, measured from toe to toe.` }];
  if (limits.ankle === undefined) return { facts, ways: [], path: [measureFirst(free)], free };
  return { facts, ways: [], free, path: more < 2 ? [] : [{ when: 'now', text: `That is ${whole(more)} cm further than in the reference rep. It keeps your front shin more upright, so your heel stays down.` }] };
}

/** Lifts where only the place of the hands follows from the body. */
const hands = (why: string) => (m: Mine): Told => {
  const wide = (c: Case, b: Body): number => (c.fitted.exercise.hands as { grip: number }).grip * b.biacromial * 100, value = wide(m.run(m.body, m.limits), m.body);
  return { facts: [{ what: 'hands', value, usual: m.usual === m.body ? value : wide(m.run(m.usual, {}), m.usual), unit: 'cm', text: `Hold with the middle of your hands about ${whole(value)} cm apart${why}` }], ways: [], path: [] };
};
const press = hands('. Your forearms then stand upright under the load.'), row = hands(', a little wider than your shoulders.');
function hinge(m: Mine): Told {
  const low = (c: Case, b: Body): number => (b.leg.L.ankle[1] + b.leg.L.shank - c.low.bar) * 100, mine = m.run(m.body, m.limits), value = low(mine, m.body);
  return { facts: [{ what: 'bar', value, usual: low(m.run(m.usual, {}), m.usual), unit: 'cm', text: `Lower the bar to about ${whole(Math.abs(value))} cm ${value >= 0 ? 'below' : 'above'} your knees, then come up.` }], ways: [], path: mine.fitted.gave.includes('depth') ? [{ when: 'now', text: 'Stop there. Further down, your back would have to round or the plates would touch the floor.' }] : [] };
}
const LIFTS: Partial<Record<string, (m: Mine) => Told>> = { 'back-squat': squat, deadlift, 'reverse-lunge': lunge, 'romanian-deadlift': hinge, 'bench-press': press, 'bent-over-row': row, 'overhead-press': press, 'push-up': press, 'pull-up': press };

/** Keep the observations and the tentative explanation in separate sentences. */
function comparison(needs: Reach['needs'], have: Have, lifter: Lifter): Reach {
  const { stuck, tryWider } = compareReach(needs, have, lifter), squat = needs.lift === 'back-squat';
  const lines: string[] = [];
  if (have.ankle?.heelsRoseAt !== undefined) lines.push(`Your heels came up at about ${whole(have.ankle.heelsRoseAt)}° of ankle bend.`);
  lines.push(`On your build, this ${squat ? 'squat' : 'rep'} asks for about ${whole(needs.ankle.degrees)}° of ankle bend${squat ? ' with your heels down' : ''} and ${whole(needs.hip.degrees)}° of hip bend.`);
  for (const joint of ['ankle', 'hip'] as const) {
    const seen = have[joint]?.atLeast, rose = joint === 'ankle' ? have.ankle?.heelsRoseAt : undefined;
    if (seen === undefined || (rose !== undefined && seen <= rose)) continue; // The heel rise has already said it.
    lines.push(`You have shown at least ${Math.floor(seen)}° of ${joint} bend.`);
    if (rose === undefined) lines.push(seen < needs[joint].degrees ? 'We have not seen the full bend yet.' : `That is all the ${joint} bend it asks for.`);
  }
  if (squat && lifter.raisedHeels?.deeper === 'yes') lines.push('You went deeper with your heels raised.');
  if (squat && lifter.raisedHeels?.deeper === 'no') lines.push('You went no deeper with your heels raised.');
  if (lifter.holdingOn?.deeper === 'yes') lines.push('You went deeper while holding on. Balance, confidence or the load could all play a part.');
  // Someone who only showed a bend has not told us that anything held them back.
  const heldBack = have.ankle?.heelsRoseAt !== undefined || lifter.limits?.hinge !== undefined || lifter.raisedHeels || lifter.holdingOn || lifter.heelsLift;
  if (stuck.joint) lines.push(`Your ${stuck.joint} bend ${stuck.sure === 'likely' ? 'likely played' : 'may have played'} a part.`);
  else if (heldBack) lines.push('We cannot tell which joint, if any, played a part.');
  if (tryWider) lines.push('A wider stance changes how much bend the figure needs.');
  return { needs, have, stuck, tryWider, text: lines.join(' ') };
}

/** With a filmed heel rise the picture is a trial at that bend, never a statement about the person's range. */
function trial(told: Told, { needs, tryWider }: Reach, lifter: Lifter, rise: number): Step[] {
  const lunge = needs.lift === 'reverse-lunge', noGain = lifter.raisedHeels?.deeper === 'no';
  const choices = told.ways.filter((w) => !noGain || !w.setup.wedge);
  const stance = tryWider && choices.find((w) => w.help === 'stance');
  const best = stance || choices.find((w) => w.enough) || choices.sort((a, b) => a.short - b.short || a.lean - b.lean)[0];
  const tryIt = best ? {
    stance: 'stand wider with your toes turned out a little more',
    heels: 'try 2 cm under your heels',
    both: 'stand wider with your toes turned out and try 2 cm under your heels',
    blocks: `try raising the plates by ${(best.setup.blocks ?? 0) * 100} cm`,
  }[best.help] : lunge ? 'try stepping further back' : 'try the movement without a load';
  const target = told.free;
  const later = target === undefined ? `Compare with about ${Math.ceil(needs.ankle.degrees)}° of ankle bend in the reference rep.`
    : rise < target ? `At about ${target}° of ankle bend, try your usual setup again.`
    : `The figure can use your usual setup from about ${target}° of ankle bend.`;
  return [
    { when: 'now', maybe: true, setup: best?.setup, text: `If you want to compare, ${tryIt}.` },
    { when: 'meanwhile', text: lunge ? 'Practise keeping your front foot flat.' : 'Practise with both feet flat and notice when your heels start to lift.' },
    { when: 'later', text: `Repeat the check or film the same movement from the side with your heels in view. ${later}` },
  ];
}

function explain(told: Told, reach: Reach, lifter: Lifter, rise?: number): void {
  told.reach = reach;
  const { needs, have, stuck } = reach, squat = needs.lift === 'back-squat', lunge = needs.lift === 'reverse-lunge';
  if (stuck.joint === 'hip') {
    const hinge = needs.lift === 'romanian-deadlift';
    if (!hinge) {
      told.note = 'The figure cannot yet adjust this lift to your hip bend.';
      told.ways = []; told.free = undefined;
    }
    told.path = [
      { when: 'now', maybe: true, text: hinge ? 'If that bar height feels comfortable, try turning back there.' : 'If you reach that point, stay in the range you can repeat today.' },
      { when: 'meanwhile', text: 'Practise the movement without a load and notice where you turn back.' },
      { when: 'later', text: `Check again with the same setup. You can film a rep from the side to compare with about ${Math.ceil(needs.hip.degrees)}° of hip bend.` },
    ];
  } else if (rise !== undefined) {
    told.note = `This shows the movement with your heels down at about ${whole(rise)}° of ankle bend.`;
    told.path = trial(told, reach, lifter, rise);
  } else if (reach.tryWider) {
    told.free = undefined;
    told.path = [
      { when: 'now', maybe: true, setup: WIDE, text: 'If you want to compare, stand wider with your toes turned out a little more.' },
      { when: 'meanwhile', text: 'Notice where you turn back in each stance.' },
      { when: 'later', text: 'Try each stance again. You can film both from the side.' },
    ];
  } else if ((squat || lunge) && lifter.heelsLift && have.ankle?.heelsRoseAt === undefined) {
    if (!have.ankle && !have.hip) reach.text = 'That tells us what you felt. We cannot tell which joint, if any, played a part.';
    told.path = [
      { when: 'now', maybe: true, text: squat ? 'If your heels want to lift, try standing wider with your toes turned out a little more.' : 'If your front heel wants to lift, try stepping further back.' },
      { when: 'meanwhile', text: squat ? 'Practise with both feet flat.' : 'Practise keeping your front foot flat.' },
      { when: 'later', text: 'Try the movement again in your usual stance. You can film it from the side with your feet in view.' },
    ];
    told.free = undefined;
  } else if ((squat || lunge) && have.ankle && !told.ways.length) {
    told.path = [{ when: 'later', text: 'You can repeat the check or film a rep from the side with your heels in view.' }];
  }
}

/** A heel rise belongs to one film. Only the demonstrated bends and separate fit estimates carry over. */
function sharedReadings(lifter: Lifter, lift: string): Lifter {
  const { have, person, limits, ankleError, hingeError } = lifter;
  return { person, ankleError, hingeError, limits: lift === 'romanian-deadlift' ? limits : { ankle: limits?.ankle },
    have: { hip: have?.hip, ankle: have?.ankle && { atLeast: have.ankle.atLeast, error: have.ankle.error } } };
}

/**
 * Solves one lift for one person and says what it means. Give it the model file as it was scanned. If no fit holds, it says
 * so and leaves the lift on the scanned figure, so one lift that does not work never takes the others with it.
 */
export function guideFor(file: Exercise, header: AnatomyHeader, input: Lifter): Guide {
  const lifter = input.observedLift && input.observedLift !== file.id ? sharedReadings(input, file.id) : input;
  const { person } = lifter;
  const { limits = {}, ankleError = 3, have = {} } = haveFrom(lifter.have ?? {}, { limits: lifter.limits, ankleError: lifter.ankleError });
  const was = createBody(header), shape = (b: Build): Body => shapeBody(header, factorsOf(b, person.group)).body, build = buildOf(person), body = shape(build);
  const tell = LIFTS[file.id], fit = fitsFor(file, was);
  const usual = person.readings && tell ? shape(buildOf({ heightCm: person.heightCm, group: person.group })) : body;
  const nearby = new Map<number, Body>(), thigh = (sds: number) => {
    if (!nearby.has(sds)) nearby.set(sds, shape(vary(build, 'thigh', sds)));
    return nearby.get(sds)!;
  };
  const run = (b: Body, l: Limits, setup?: Setup): Case => {
    const result = fit(b, l, setup);
    if (typeof result === 'string') throw new NoFit(result);
    return result;
  };
  const adjustsAnkle = tell === squat || tell === deadlift || tell === lunge;
  // On lifts without an ankle adjustment that value only validates the rep. Reuse the same check.
  const plain = file.root.mode === 'stand' ? fit(body, adjustsAnkle ? {} : { ankle: limits.ankle }) : undefined;
  const needs = plain && typeof plain !== 'string' ? needsFrom(build, plain, tell === squat ? fit(body, {}, WIDE) : undefined) : undefined;
  const rise = needs && adjustsAnkle ? flatFoot(needs.ankle, have.ankle) : undefined;
  // Only this drawing uses the observed bend. Never pass it on to another rep or lift as a personal limit.
  const draw: Limits = { ankle: rise ?? limits.ankle, hinge: tell === hinge ? limits.hinge : undefined };
  const primary = fit(body, draw);
  const fitted = typeof primary === 'string' ? { exercise: file, gave: [], failed: primary } : primary.fitted;
  const told: Told | undefined = fitted.failed ? undefined : tell ? attempt(() => tell({ build, body, usual, limits: draw, run, thigh,
    ankleError: rise === undefined ? ankleError : have.ankle!.error, observed: rise !== undefined })) : { facts: [], ways: [], path: [] };
  if (told) {
    if (needs) explain(told, comparison(needs, have, lifter), lifter, rise);
    return { lift: file.id, fitted, body: 'theirs', ...told };
  }
  return { lift: file.id, fitted: { exercise: file, gave: [], failed: fitted.failed ?? 'no guidance' }, body: 'scanned', note: 'This shows an average build. We could not fit this lift to you yet.', facts: [], ways: [], path: [] };
}

/** Everything one person should hear, over all their lifts: which need a change of setup today, and the ankle bend that frees them all. */
export function planFor(files: readonly Exercise[], header: AnatomyHeader, lifter: Lifter): { guides: Guide[]; helped: string[]; free?: number } {
  const unassigned = files.length > 1 && !lifter.observedLift;
  const guides = files.map((f) => guideFor(f, header, unassigned ? sharedReadings(lifter, f.id) : lifter));
  const helped = guides.filter((g) => g.path.some((s) => s.when === 'now')), free = helped.flatMap((g) => g.free ?? []);
  return { guides, helped: helped.map((g) => g.lift), ...(free.length ? { free: Math.max(...free) } : {}) };
}
