// What a person can change in the plan, and the words that go with it. Pure: nothing here is saved or sent.
import {
  BEFORE, blocked, buildPlan, CARE, DAYS, daysPhrase, doneBy, FIXED_PLAN, gentler, GOALS, loadOf, minutesFor, onHold, pickVariant, setsFor, startOf, SWAPS, toolOf, variant, VARIANTS,
  type Answers, type CareId, type DayKey, type PlaceId, type PatternId, type Plan, type PlanItem, type PlanSet, type VariantId,
} from './model';

export type Edit = {
  variant?: VariantId; sets?: readonly PlanSet[]; /** The movement those sets were made for. Reps and weights never carry over to another one. */ for?: VariantId;
  /** The sets come from how the last workout felt, not from a change by hand. */ felt?: boolean; out?: boolean;
};
/** What the person changed, by exercise. `order` is the whole workout in the order they put it. */
export type Edits = Partial<Record<PatternId, Edit>> & { order?: readonly PatternId[] };

const PART: Record<PatternId, string> = { legs: 'legs', hips: 'hips', push: 'pushing', pull: 'pulling', calves: 'calves', shoulders: 'shoulders and arms', step: 'single-leg work' };

const sameSets = (a: readonly PlanSet[], b: readonly PlanSet[]): boolean => a.length === b.length && a.every((x, i) => x.reps === b[i].reps && x.load === b[i].load);
/** The sets of an exercise: the person's own when they were made for this very movement, or else as many as they chose, as Form would start them. */
function setsOf(item: PlanItem, e: Edit | undefined): readonly PlanSet[] {
  const id = e?.variant ?? item.variant; if (!e?.sets) return id === item.variant ? item.sets : setsFor(id, item.sets.length, null);
  if ((e.for ?? id) === id) return e.sets;
  return id === item.variant ? e.sets.map((_, i) => item.sets[Math.min(i, item.sets.length - 1)]) : setsFor(id, e.sets.length, null);
}
/** Every exercise in the person's own order, with their changes, including the ones they left out. */
export function orderedItems(plan: Plan, edits: Edits): (PlanItem & { out: boolean })[] {
  const at = (p: PatternId) => { const i = edits.order?.indexOf(p) ?? -1; return i < 0 ? plan.items.length : i; };
  return plan.items.map((item) => {
    const e = edits[item.pattern], sets = setsOf(item, e);
    return { ...item, variant: e?.variant ?? item.variant, sets, minutes: minutesFor(sets.length), out: !!e?.out };
  }).sort((a, b) => at(a.pattern) - at(b.pattern));
}
export function applyEdits(plan: Plan, edits: Edits): Plan {
  const items = orderedItems(plan, edits).filter((i) => !i.out).map(({ out: _, ...item }): PlanItem => item);
  const moved = items.length > 0 && plan.items.length > 0 && items[0].pattern !== plan.items[0].pattern;
  // With one or two exercises left it is no longer the whole body.
  const few = items.length < 3 && items.length < plan.items.length, name = !items.length ? 'Your workout' : few ? listed(items.map((i) => PART[i.pattern])).replace(/^./, (x) => x.toUpperCase()) : moved ? `Whole body, ${PART[items[0].pattern]} first` : plan.name;
  return { ...plan, name, items, minutes: items.reduce((n, i) => n + i.minutes, 0) };
}

/* ---------------- equipment and care ---------------- */

type Need = 'bells' | 'bands' | 'gym' | null;
export const needOf = (id: VariantId): Need => {
  const tool = variant(id).tool;
  return tool === 'barbell' ? 'gym' : tool.includes('dumbbell') ? 'bells' : tool === 'a band' ? 'bands' : null;
};
export function hasGear(id: VariantId, a: Answers): boolean {
  const need = needOf(id), gym = a.place === 'gym';
  return need === null || gym || (need === 'bells' && a.gear.includes('dumbbells')) || (need === 'bands' && a.gear.includes('bands'));
}
/** Movements that ask more of a part. Not a medical judgment, only where the load goes. */
const ASKS_MORE: Record<CareId, readonly VariantId[]> = {
  knees: ['goblet-squat', 'back-squat', 'reverse-lunge'], back: ['goblet-squat', 'back-squat', 'dumbbell-deadlift', 'romanian-deadlift', 'deadlift', 'dumbbell-row', 'bent-over-row', 'overhead-press', 'reverse-lunge'],
  shoulders: ['push-up', 'bench-press', 'lateral-raise', 'overhead-press'], wrists: ['push-up', ...(Object.keys(VARIANTS) as VariantId[]).filter((id) => /dumbbell|barbell/.test(variant(id).tool))], hips: ['goblet-squat', 'back-squat', 'dumbbell-deadlift', 'romanian-deadlift', 'deadlift', 'reverse-lunge'], balance: ['low-step', 'reverse-lunge', 'calf-raise'],
};
export const cautionFor = (id: VariantId, a: Answers): string | null => {
  // It marks what asks more than the version Form chose, so the chosen one is never marked.
  const care = pickVariant(patternOf(id), a).id === id ? undefined : a.care.find((x) => ASKS_MORE[x].includes(id));
  return care ? `Asks more of your ${CARE.find((x) => x.id === care)!.noun}` : null;
};
const patternOf = (id: VariantId): PatternId => (Object.keys(SWAPS) as PatternId[]).find((p) => SWAPS[p].includes(id))!;
/** Nothing that waits for a clinician is ever offered: not the version, and not the part of the workout it belongs to. */
const waits = (id: VariantId, a: Answers): boolean => blocked(id, a) || !!pickVariant(patternOf(id), a).out;
/** A curl stands in for the shoulders when they need care. It works other muscles, so it is never offered as an ordinary swap. */
const otherMuscles = (id: VariantId, a: Answers): boolean => id === 'biceps-curl' && pickVariant('shoulders', a).id !== id;
/** What may be offered during a workout: the equipment is there, and it asks no more of an area to be careful with. */
export const fitsFor = (a: Answers) => (id: VariantId): boolean => hasGear(id, a) && !waits(id, a) && !otherMuscles(id, a) && !cautionFor(id, a);
/** In the plan there is time to read, so a version that asks more is offered and marked. */
const mayChoose = (id: VariantId, a: Answers): boolean => hasGear(id, a) && !waits(id, a) && !otherMuscles(id, a);
export const choicesFor = (pattern: PatternId, a: Answers): VariantId[] => SWAPS[pattern].filter((id) => mayChoose(id, a));
/** Part of the workout waits until a clinician has had a look. */
export const holding = (a: Answers): boolean => onHold(a) && (Object.keys(SWAPS) as PatternId[]).some((p) => pickVariant(p, a).out);
/** What the plan is called. While something waits, that comes before anything else. */
export const titleOf = (plan: Plan, a: Answers): string => (holding(a) && plan.items.length ? 'A shorter plan for now' : plan.name);
/** The movements that wait, and why. One calm line on the plan. */
export function waitingLine(a: Answers): string | null {
  const names = (Object.keys(SWAPS) as PatternId[]).map((p) => pickVariant(p, a)).filter((x) => x.out).map((x) => variant(x.id).name.toLowerCase().replace(', with ', ' with '));
  if (!names.length) return null;
  return onHold(a) ? `Left out until a clinician has had a look: ${listed(names)}.` : `Left out for now, because of your ${listed(a.care.map((x) => CARE.find((y) => y.id === x)!.noun))}: ${listed(names)}.`;
}

/** Drops changes that no longer fit, after someone goes back and changes an answer. A chosen number of sets stays; reps and weights only stay with their own movement. */
export function tidyEdits(edits: Edits, a: Answers): Edits {
  const items = buildPlan(a).items; let next = edits;
  for (const p of Object.keys(SWAPS) as PatternId[]) {
    const e = edits[p]; if (!e) continue;
    const item = items.find((x) => x.pattern === p), base = item?.variant ?? pickVariant(p, a).id, chosen = e.variant && e.variant !== base && mayChoose(e.variant, a) ? e.variant : undefined, id = chosen ?? base;
    const usual = setsFor(id, item?.sets.length ?? e.sets?.length ?? 2, startOf(a)), sets = e.sets && ((e.for ?? e.variant ?? base) === id ? e.sets : setsFor(id, e.sets.length, startOf(a))), own = sets && !sameSets(sets, usual) ? sets : undefined;
    const tidy: Edit = { ...(chosen ? { variant: chosen, sets: sets ?? usual, for: id } : own ? { sets: own, for: id } : null), ...(own && own === e.sets && e.felt ? { felt: true } : null), ...(e.out ? { out: true } : null) };
    if (JSON.stringify(tidy) === JSON.stringify(e)) continue;
    if (Object.keys(tidy).length) next = { ...next, [p]: tidy }; else { const { [p]: _, ...rest } = next; next = rest; }
  }
  return next;
}

/* ---------------- after a workout ---------------- */

/** What a finished workout means for the next one, by exercise. `was` is what the plan had before it. */
export type Next = Readonly<{ pattern: PatternId; variant: VariantId; sets: readonly PlanSet[]; was: readonly PlanSet[] }>;
/** Puts the next workout's sets into the plan. Everything the person changed by hand elsewhere stays. */
export function applyNext(edits: Edits, next: readonly Next[]): Edits {
  return next.reduce<Edits>((all, x) => ({ ...all, [x.pattern]: { ...all[x.pattern], variant: x.variant, sets: x.sets, for: x.variant, felt: true } }), edits);
}
const then = (words: readonly (number | string)[]): string => (words.every((x) => x === words[0]) ? String(words[0]) : words.join(', ').replace(/, (\S+)$/, ' then $1'));
/** "15 lb, was 10": what a workout changed in an exercise, for as long as the plan still has it. */
export function nextNote(item: Pick<PlanItem, 'pattern' | 'variant' | 'sets'>, next: readonly Next[] | undefined): { say: string; was: readonly PlanSet[]; back: string } | null {
  const x = next?.find((n) => n.pattern === item.pattern); if (!x || x.variant !== item.variant || !sameSets(x.sets, item.sets) || sameSets(x.sets, x.was)) return null;
  const word = unit(item.variant) === 'seconds' ? 'seconds' : 'reps', loads = (s: readonly PlanSet[]) => then(s.map((y) => y.load ?? 0)), reps = (s: readonly PlanSet[]) => then(s.map((y) => y.reps));
  const lines = [...(loads(x.sets) === loads(x.was) ? [] : [[`${loads(x.sets)} lb`, `${loads(x.was)}`, `${loads(x.was)} lb`]]), ...(reps(x.sets) === reps(x.was) ? [] : [[`${reps(x.sets)} ${word}`, `${reps(x.was)}`, `${reps(x.was)} ${word}`]])];
  if (!lines.length) return { say: `${x.sets.length} sets, was ${x.was.length}`, was: x.was, back: `Back to ${x.was.length} sets.` };
  return { say: `${lines.map(([now, was]) => `${now}, was ${was}`).join('. ')}.`, was: x.was, back: `Back to ${lines.map((l) => l[2]).join(' and ')}.` };
}

/** What to have ready, once each, from the exercises themselves. */
export function toolsOf(items: readonly PlanItem[], place: PlaceId | null): string[] {
  const names = items.map((i) => toolOf(i.variant, place)).filter((x) => x !== 'bodyweight').map((x) => (x === 'barbell' ? 'a barbell' : x === 'a dumbbell and a chair' ? (place === 'gym' ? 'a bench or box' : 'a sturdy chair') : x));
  const bells = items.some((i) => variant(i.variant).tool === 'two dumbbells') ? 'two dumbbells' : items.some((i) => variant(i.variant).tool.includes('dumbbell')) ? 'a dumbbell' : null;
  // "A towel and a solid door" is two things, so a list of them still ends with a single "and".
  return [...new Set([...(bells ? [bells] : []), ...names.filter((x) => !/^(one|two) dumbbells?$/.test(x)).flatMap((x) => x.split(' and '))])];
}
/** A name breaks between its words, not inside “push-up”. */
export const unbroken = (words: string): string => words.replace(/-/g, '\u2011');
export const listed = (words: readonly string[]): string => (words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}`);

/* ---------------- words ---------------- */

const unit = (id: VariantId) => (id === 'one-leg-stand' ? 'seconds' : 'reps');
/** Movements done one side at a time. Their reps are for each side. */
const SIDES: Partial<Record<VariantId, 'leg' | 'arm'>> = { 'low-step': 'leg', 'reverse-lunge': 'leg', 'one-leg-stand': 'leg', 'supported-row': 'arm' };
export const sideOf = (id: VariantId): 'leg' | 'arm' | null => SIDES[id] ?? null;
/** " each leg", or nothing for a movement that uses both sides together. */
export const eachSide = (id: VariantId): string => (SIDES[id] ? ` each ${SIDES[id]}` : '');
export const unitOf = unit;
export const loadUnit = (id: VariantId): string => (variant(id).tool === 'two dumbbells' ? 'lb each hand' : variant(id).tool === 'barbell' ? 'lb with the bar' : 'lb');
/** "2 × 10, bodyweight", or every set when they differ. */
export function doseLine(item: Pick<PlanItem, 'variant' | 'sets'>): string {
  const { sets } = item, sec = item.variant === 'one-leg-stand' ? ' sec' : '', side = eachSide(item.variant);
  const even = sets.every((x) => x.reps === sets[0].reps), level = sets.every((x) => x.load === sets[0].load);
  if (!even && !level) return `${sets.map((x) => `${x.reps}${sec} at ${loadOf(x)}`).join(', ')}${side ? `,${side}` : ''}`;
  const reps = even ? `${sets.length} × ${sets[0].reps}${sec}` : `${then(sets.map((x) => x.reps))}${sec}`;
  return `${reps}${side}, ${level ? loadOf(sets[0]) : `${then(sets.map((x) => x.load ?? 0))} lb`}`;
}
const EVERY = 'Here every time you train.';
/** The longer reason, without promising the whole body when part of it is missing. */
export const whyOf = (item: PlanItem, whole: boolean): string => (whole || !item.why.startsWith('Here so the whole body') ? item.why : EVERY);
/** The one line under each exercise. It names the answer it comes from. `whole` is true when every part of the body is in the workout. */
export function reasonOf(item: PlanItem, a: Answers, swapped: boolean, whole: boolean): string {
  if (swapped) return cautionFor(item.variant, a) ? `Your choice. ${cautionFor(item.variant, a)}.` : `Your choice. ${variant(item.variant).trains}.`;
  if (item.eased) { const noun = CARE.find((x) => x.id === item.eased)!.noun; return `For your ${noun}. ${gentler(item.variant, item.eased)}`; }
  const goal = a.goals.map((g) => GOALS.find((x) => x.id === g)!).find((g) => g.lead === item.pattern || g.second === item.pattern);
  if (goal) return item.why;
  const twice = !whole ? EVERY : a.days.length > 1 ? `Every part gets ${a.days.length === 2 ? 'two' : a.days.length === 3 ? 'three' : 'several'} turns a week.` : 'One session a week covers every part.';
  const gym = a.place === 'gym';
  switch (item.variant) {
    case 'counter-push-up': return a.start === 'regular' ? 'Easy to make harder: use a lower surface.' : 'On a raised edge, so the first ones are manageable.';
    case 'push-up': return 'You train most weeks, so from the floor.';
    case 'dumbbell-row': case 'supported-row': return gym ? 'Pulling, to balance the pushing.' : 'With your dumbbells. It balances the pushing.';
    case 'band-row': return 'With your band. It balances the pushing.';
    case 'towel-row': return 'A pull that needs no equipment.';
    case 'dumbbell-deadlift': return gym ? 'Lifting from the floor, with light weights first.' : 'Lifting from the floor, with what you have.';
    case 'hip-hinge': return 'How to bend and lift, before any weight.';
    case 'low-step': return 'One leg at a time, on a low step.';
    case 'reverse-lunge': return 'One leg at a time, the way walking is.';
    case 'lateral-raise': case 'biceps-curl': case 'band-press': return a.minutes === 20 ? 'Light, and quick to do.' : 'The one to skip on a short day.';
    case 'calf-raise': case 'held-calf-raise': return a.minutes === 60 ? 'Fits because you chose 60 minutes.' : 'Small, and useful every time you walk.';
    case 'back-squat': case 'bench-press': case 'bent-over-row': case 'overhead-press': case 'romanian-deadlift': return 'You lift most weeks and your gym has a bar.';
    default: return twice;
  }
}
/** Why this one differs from the ordinary plan's, in one or two lines. */
export function differenceOf(item: PlanItem, a: Answers): string {
  const care = item.eased ? CARE.find((x) => x.id === item.eased)!.noun : null, fixed = FIXED_PLAN.items.find((x) => x.pattern === item.pattern);
  if (!fixed) return 'The fixed plan here leaves this part out. You had room for it.';
  const same = variant(item.variant).name === fixed.name;
  if (same) return 'The same movement. What differs is that your weight follows how each set feels.';
  if (care) return `You said to be careful with your ${care}. A printed plan can’t hear that.`;
  if (a.place === 'home' && fixed.needs) return `You train at home without ${fixed.needs}. This trains the same muscles with what you have.`;
  return a.start === 'regular' ? 'The same muscles, from where you are now.' : `You said “${a.start === 'new' ? 'new to it' : 'on and off'}”, so it starts where you can do it well.`;
}

/** "Stairs, getting up" inside a sentence. */
const goalWords = (id: Answers['goals'][number]): string => GOALS.find((g) => g.id === id)!.label.toLowerCase().replace(/, ([^,]+)$/, ' and $1');
/** Which of the person's goals an exercise serves. */
const goalOf = (pattern: PatternId, a: Answers): Answers['goals'][number] | null => a.goals.find((id) => { const g = GOALS.find((x) => x.id === id)!; return g.lead === pattern || g.second === pattern; }) ?? null;
const plain = (id: VariantId): string => variant(id).name.split(',')[0];
/** Where the ordinary plan loads an area most. */
const FIRST_LOAD: Record<CareId, PatternId> = { knees: 'legs', back: 'hips', shoulders: 'shoulders', wrists: 'push', hips: 'hips', balance: 'step' };
export type CompareRow = { id: string; about: string; fixed: string; form: string };
const NUMBER = ['none', 'one', 'two', 'three', 'four', 'five', 'six', 'seven'];
export const spelled = (n: number): string => NUMBER[n] ?? String(n);
/** One line each side for every answer that was given. */
export function compareRows(plan: Plan, a: Answers, edits: Edits): CompareRow[] {
  const rows: CompareRow[] = [], before = BEFORE.find((b) => b.id === a.before), first = plan.items[0];
  if (before) rows.push({ id: 'before', about: before.id === 'first' ? 'Your first time' : 'Last time', fixed: before.fixed, form: before.form });
  if (a.goals.length && first) rows.push({ id: 'goals', about: 'What it’s for', fixed: `${FIXED_PLAN.items[0].name} first, for everyone.`, form: goalOf(first.pattern, a) ? `${plain(first.variant)} first, for ${goalWords(goalOf(first.pattern, a)!)}.` : pickVariant(GOALS.find((g) => g.id === a.goals[0])!.lead, a).out ? `${plain(first.variant)} first. The part you came for waits until a clinician has had a look.` : `${plain(first.variant)} first, the way you set it.` });
  if (a.start && first) rows.push({ id: 'start', about: 'Where you start', fixed: `${FIXED_PLAN.sets} sets of ${FIXED_PLAN.reps} at the printed weight.`, form: `${spelled(first.sets.length).replace(/^./, (x) => x.toUpperCase())} ${first.sets.length === 1 ? 'set' : 'sets'}, starting light, then by how they feel.` });
  if (a.days.length) rows.push({ id: 'days', about: 'Your days', fixed: `${daysPhrase(FIXED_PLAN.days)}, missed or not.`, form: `${daysPhrase(a.days)}. Miss one and it moves forward.` });
  if (a.minutes) {
    const done = doneBy(FIXED_PLAN.items.map(() => ({ minutes: FIXED_PLAN.perItem })), a.minutes), lost = FIXED_PLAN.items.length - done;
    rows.push({ id: 'minutes', about: 'Your time', fixed: lost ? `${FIXED_PLAN.minutes} minutes. Stop at ${a.minutes} and you miss ${spelled(lost)}.` : `${FIXED_PLAN.minutes} minutes, whatever you have.`, form: `About ${plan.minutes} minutes, ${plan.items.length === 1 ? 'one exercise' : plan.items.length === 2 ? 'both exercises' : `all ${spelled(plan.items.length)} exercises`}.` });
  }
  if (a.place) { const tools = toolsOf(plan.items, a.place); rows.push({ id: 'place', about: 'Your equipment', fixed: 'Needs a barbell, a bench and a rack.', form: tools.length ? `Needs ${listed(tools)}.` : 'Needs nothing but floor.' }); }
  for (const care of a.care) {
    if (onHold(a)) { rows.push({ id: `care-${care}`, about: `Your ${CARE.find((x) => x.id === care)!.noun}`, fixed: `The same ${FIXED_PLAN.items.find((f) => f.pattern === FIRST_LOAD[care])!.name.toLowerCase()}.`, form: 'Waits until a clinician has had a look.' }); continue; }
    const item = plan.items.find((i) => i.eased === care), fixed = item && FIXED_PLAN.items.find((f) => f.pattern === item.pattern), noun = CARE.find((x) => x.id === care)!.noun;
    if (item) rows.push({ id: `care-${care}`, about: `Your ${noun}`, fixed: fixed ? `The same ${fixed.name.toLowerCase()}.` : 'It can’t ask.', form: `${variant(item.variant).name} instead.` });
  }
  const mine = [...plan.items.filter((i) => edits[i.pattern]?.variant), ...plan.items.filter((i) => !edits[i.pattern]?.variant && edits[i.pattern]?.sets && !edits[i.pattern]?.felt)];
  if (mine.length) rows.push({ id: 'mine', about: 'What you changed', fixed: 'The plan stays as printed.', form: `${listed(mine.map((i) => variant(i.variant).name)).replace(/^./, (x) => x.toUpperCase())}.` });
  return rows;
}

/* ---------------- the next two weeks ---------------- */

export type DayCell = { date: Date; key: DayKey; /** Which workout this is, counted from the first. Null on a rest day. */ session: number | null; /** Already behind you. */ done?: boolean };
const ORDER: readonly DayKey[] = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
/** Fourteen days from the first training day on or after `from`. */
export function twoWeeks(days: readonly DayKey[], from: Date): DayCell[] {
  let session = 0;
  const all = Array.from({ length: 21 }, (_, i) => new Date(from.getFullYear(), from.getMonth(), from.getDate() + i));
  const first = Math.max(0, all.findIndex((d) => days.includes(ORDER[d.getDay()])));
  return all.slice(first, first + 14).map((date) => { const key = ORDER[date.getDay()]; return { date, key, session: days.includes(key) ? session++ : null }; });
}
/** Fourteen days from the day of a finished workout. It counts as the first one, also when it came early; then the next one leaves a day between. */
export function weeksAfter(days: readonly DayKey[], done: Date): DayCell[] {
  let session = 0; const planned = days.includes(ORDER[done.getDay()]);
  return Array.from({ length: 14 }, (_, i) => {
    const date = new Date(done.getFullYear(), done.getMonth(), done.getDate() + i), key = ORDER[date.getDay()];
    return i === 0 ? { date, key, session: 0, done: true } : { date, key, session: days.includes(key) && (planned || i > 1) ? (session += 1) : null };
  });
}
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const dateName = (d: Date): string => `${DAYS.find((x) => x.id === ORDER[d.getDay()])!.name}, ${MONTHS[d.getMonth()]} ${d.getDate()}`;
export const dayName = (d: Date): string => DAYS.find((x) => x.id === ORDER[d.getDay()])!.name;
export const monthDay = (d: Date): string => `${MONTHS[d.getMonth()].slice(0, 3)} ${d.getDate()}`;
/** What to expect of one coming workout. It says how Form decides, never what you will lift. */
export function sessionNote(n: number, perWeek: number): string {
  if (n === 0) return 'The first one. Lighter than you could manage, on purpose.';
  if (n === 1) return 'The same exercises. The weights follow how the first one felt.';
  if (n === perWeek * 2 - 1) return 'After this one, look at the plan again and change what you like.';
  return 'The same exercises, a small step up only where sets felt easy.';
}
