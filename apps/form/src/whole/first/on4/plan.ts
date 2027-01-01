// The rules that turn answers into a first plan. Pure and local. Starting weights are never guessed or asked for here:
// they are found in the first workouts. Nothing here is medical advice.
import { allKit, AREAS, areaWords, capital, DAY_KEYS, DAY_NAMES, isHeld, KIT_NAMES, LIMITS, listWords, PLACES, sortedDays, type Answers, type Area, type DayKey, type Effort, type Goal, type Kit, type Level, type Limit, type Place, type Start } from './model';
import { movementById } from '../../../movements/data/movements';
import { answerFor, spotAt, type Place as Spot } from '../../core/care';
import { nameOf } from '../../core/facts';

/** Every movement comes from the app's library, so the plan here reads the same on Today. */
type Pattern = 'legs' | 'push' | 'pull' | 'hinge' | 'step' | 'calf' | 'press' | 'arms';
type Option = Readonly<{
  id: string; /** How it is done, when not the usual way. */ how?: string; why: string;
  /** Needs one thing from every group. */ needs?: readonly (readonly Kit[])[];
  asks?: readonly Limit[]; strain?: readonly Area[]; /** Asks less of a sore place. */ kinder?: string;
  level?: 'some' | 'regular'; loaded?: boolean; only?: (a: Answers) => boolean;
}>;
const HAND: readonly Kit[] = ['dumbbells', 'kettlebell'];

const OPTIONS: Record<Pattern, readonly Option[]> = {
  legs: [
    { id: 'goblet-squat', needs: [HAND], asks: ['grip', 'balance', 'stand'], strain: ['knees', 'hips', 'back'], level: 'some', loaded: true, why: 'Strong thighs and hips for lifting and carrying.' },
    { id: 'bodyweight-squat', asks: ['stand'], strain: ['knees', 'hips'], level: 'some', why: 'Sitting down and standing up, without the chair.' },
    { id: 'sit-to-stand', strain: ['knees', 'hips'], why: 'Getting up, stairs and low sofas all use this one.' },
    { id: 'sit-to-stand', how: 'From a higher seat', why: 'The same strength, with a shorter way up.', kinder: 'A higher seat asks less of' },
  ],
  push: [
    { id: 'floor-press', needs: [['dumbbells']], asks: ['floor', 'lie', 'grip'], strain: ['shoulders', 'elbows', 'wrists'], level: 'some', loaded: true, why: 'Pushing strength for doors, mowers and suitcases.' },
    { id: 'push-up', asks: ['floor'], strain: ['shoulders', 'elbows', 'wrists'], level: 'regular', why: 'Pushing strength with no equipment.' },
    { id: 'knee-push-up', asks: ['floor', 'kneel'], strain: ['shoulders', 'elbows', 'wrists', 'knees'], level: 'some', only: (a) => !heavyPush(a), why: 'Pushing strength with no equipment.' },
    { id: 'incline-push-up', needs: [['bench', 'parkbench']], strain: ['shoulders', 'wrists', 'elbows'], level: 'some', why: 'Pushing strength, with less of your weight to move.' },
    { id: 'wall-push-up', strain: ['shoulders', 'wrists', 'elbows'], why: 'Pushing strength for heavy doors and getting up.' },
    { id: 'wall-push-up', how: 'Half way', why: 'Pushing strength in a smaller range.', kinder: 'Going half way asks less of' },
  ],
  pull: [
    { id: 'supported-row', needs: [HAND, ['bench']], asks: ['grip', 'bend'], strain: ['wrists', 'elbows'], loaded: true, why: 'A strong back for bags and suitcases.' },
    { id: 'bent-over-row', needs: [['dumbbells']], asks: ['bend', 'grip'], strain: ['back', 'wrists', 'elbows'], loaded: true, why: 'A strong back for bags and suitcases.' },
    { id: 'back-lift', asks: ['floor', 'lie'], strain: ['back', 'neck'], why: 'A stronger back with nothing to hold.' },
  ],
  hinge: [
    { id: 'dumbbell-hinge', needs: [['dumbbells']], asks: ['bend', 'grip'], strain: ['back', 'hips'], level: 'some', loaded: true, why: 'Picking things up with your hips doing the work.' },
    { id: 'hip-hinge', asks: ['bend'], strain: ['back'], why: 'Picking things up with your hips doing the work.' },
    { id: 'hip-hinge', how: 'Half way', asks: ['bend'], why: 'The same movement in a smaller range.', kinder: 'Going half way asks less of' },
    { id: 'glute-bridge', asks: ['floor', 'lie'], why: 'The hips that help you stand up and climb.' },
  ],
  step: [
    { id: 'step-up', needs: [['step', 'stairs']], asks: ['balance'], strain: ['knees', 'hips', 'ankles'], why: 'Exactly what stairs and curbs ask for.' },
    { id: 'reverse-lunge', asks: ['balance', 'kneel'], strain: ['knees', 'hips', 'ankles'], level: 'regular', why: 'Strength on one leg at a time.' },
    { id: 'standing-march', asks: ['balance', 'stand'], strain: ['hips'], why: 'Steadiness while one foot is off the floor.' },
    { id: 'standing-march', how: 'With a hand on the counter', asks: ['stand'], strain: ['hips'], why: 'Steadier feet, with something solid beside you.' },
    { id: 'standing-march', how: 'Low knees, a hand on the counter', asks: ['stand'], why: 'Steadier feet in a smaller range.', kinder: 'Keeping your knees low asks less of' },
  ],
  calf: [
    { id: 'calf-raise', asks: ['balance'], strain: ['ankles'], why: 'A springier step on hills and stairs.' },
    { id: 'calf-raise', how: 'With a hand on the counter', strain: ['ankles'], why: 'A springier step, with something solid beside you.' },
  ],
  press: [
    { id: 'overhead-press', needs: [['dumbbells']], asks: ['overhead', 'grip'], strain: ['shoulders', 'neck', 'elbows', 'back'], level: 'some', loaded: true, why: 'High shelves and overhead bins.' },
    { id: 'side-raise', needs: [['dumbbells']], asks: ['grip'], strain: ['shoulders', 'neck'], loaded: true, why: 'Shoulder strength below shoulder height.' },
  ],
  arms: [{ id: 'bicep-curl', needs: [['dumbbells']], asks: ['grip'], strain: ['elbows', 'wrists'], loaded: true, why: 'Carrying bags with bent arms.' }],
};
/** Machines and bands do the same job, but the library does not show them yet. The plan names them beside the movement they can replace. */
const INSTEAD: Partial<Record<Pattern, readonly { kit: Kit; words: string; asks?: readonly Limit[]; strain: readonly Area[] }[]>> = {
  legs: [{ kit: 'legpress', words: 'the leg press', strain: ['knees', 'hips'] }],
  push: [{ kit: 'chestpress', words: 'the chest press', asks: ['grip'], strain: ['shoulders', 'elbows', 'wrists'] }, { kit: 'trainer', words: 'the press on your trainer', asks: ['grip'], strain: ['shoulders', 'elbows', 'wrists'] }],
  pull: [{ kit: 'cable', words: 'a cable row', asks: ['grip'], strain: ['wrists', 'elbows', 'shoulders'] }, { kit: 'trainer', words: 'the row on your trainer', asks: ['grip'], strain: ['wrists', 'elbows', 'shoulders'] }, { kit: 'pulldown', words: 'the lat pulldown', asks: ['grip', 'overhead'], strain: ['shoulders', 'elbows', 'wrists', 'neck'] }, { kit: 'bands', words: 'a band row', asks: ['grip'], strain: ['wrists', 'elbows'] }],
};
/** Everything a kind of movement works. An area that still has to be checked keeps all of them out. */
const TOUCHES: Record<Pattern, readonly Area[]> = {
  legs: ['knees', 'hips', 'back', 'ankles'], push: ['shoulders', 'wrists', 'elbows', 'neck'], pull: ['shoulders', 'elbows', 'wrists', 'back', 'neck'], hinge: ['back', 'hips', 'knees'],
  step: ['knees', 'hips', 'ankles', 'back'], calf: ['ankles', 'knees', 'hips'], press: ['shoulders', 'neck', 'elbows', 'wrists', 'back'], arms: ['elbows', 'wrists', 'shoulders', 'neck'],
};
const PATTERN_WORDS: Record<Pattern, string> = { legs: 'leg strength', push: 'pushing exercises', pull: 'pulling exercises', hinge: 'bending and lifting', step: 'stepping and balance', calf: 'heel raises', press: 'overhead work', arms: 'arm work' };
const ORDER: Record<Goal, readonly Pattern[]> = {
  everyday: ['legs', 'pull', 'hinge', 'push', 'step', 'calf'], stronger: ['legs', 'push', 'pull', 'hinge', 'press', 'arms'], active: ['step', 'legs', 'pull', 'push', 'hinge', 'calf'], balance: ['step', 'legs', 'calf', 'pull', 'push'],
  joints: ['legs', 'pull', 'push', 'hinge', 'calf'], bones: ['legs', 'hinge', 'press', 'push', 'pull', 'step'], comeback: ['legs', 'push', 'pull', 'step', 'hinge'],
};

/* ---------------- what each number changes ---------------- */

/** A floor push-up moves about 64% of a person's weight (Ebben and others, 2011). */
export const PUSH_UP_SHARE = 0.64;
export const pushUpLoad = (lb: number): number => Math.round(lb * PUSH_UP_SHARE);
/** Above this, push-ups start standing up for everyone but regulars. */
export const heavyPush = (a: Answers): boolean => a.start !== 'regular' && (a.weightLb === null || pushUpLoad(a.weightLb) > 120);
/** Push-ups on the floor: for people who know them, can get down there, and would not move too much weight. */
export const floorPush = (a: Answers): boolean => (a.start === 'regular' || a.start === 'returning') && !heavyPush(a) && !limitsOf(a).floor;
/** Rest between sets, in seconds. Without an age it starts long rather than short. */
export const restFor = (a: Answers): number => (a.age !== null && a.age < 60 ? 60 : 90);
/** A seat about as high as the knees. */
export const seatInches = (a: Answers): number | null => (a.heightIn === null ? null : Math.round(a.heightIn * 0.26));
export const setsFor = (a: Answers): number => (a.start === 'regular' ? 3 : 2);

/* ---------------- the movements ---------------- */

export type PlanMove = Readonly<{
  pattern: Pattern; /** In the movement library. */ id: string; name: string; how: string | null; why: string; sets: number; amount: number; unit: 'reps' | 'seconds'; loaded: boolean;
  /** A machine or band at this place that does the same job. */ or: string | null;
  /** What it replaces because of an answer, and why. */ instead: { id: string; name: string; because: string } | null;
}>;
export type Session = Readonly<{ effort: Effort; minutes: number; moves: readonly PlanMove[]; rest: number; feel: string; cool: string }>;

/** What a doctor said wins over what someone says about it. */
export const limitsOf = (a: Answers): Partial<Record<Limit, 'cant' | 'help' | 'rather'>> => ({ ...a.limits, ...Object.fromEntries(a.doctorLimits.map((l) => [l, 'cant'])) });
const careOf = (a: Answers): Area[] => [...new Set([...a.care, ...a.doctorAreas])];
/** The app's names for the places it can leave alone. */
const SORE: Record<Area, Spot> = { knees: 'knee', hips: 'hip', back: 'lower-back', shoulders: 'shoulders', elbows: 'elbow', wrists: 'wrist', neck: 'neck', ankles: 'ankle' };
/** Places to be careful with, as the app keeps them. Anything new, worse, unchecked, or that a doctor named waits. */
export const spotsOf = (a: Answers) => careOf(a).map((x) => spotAt(SORE[x], (isHeld(a) && a.care.includes(x)) || a.doctorAreas.includes(x) ? 'wait' : 'careful'));
/** What is hard, as the app keeps it. */
export function asked(a: Answers) { const said = Object.entries(limitsOf(a)), at = (level: Level) => said.filter(([, x]) => x === level).map(([id]) => id); return { limits: at('cant'), helped: at('help'), rather: at('rather') }; }
/** The app's own rule has the last word on every movement. Why it leaves one out, or null when it is fine. */
const appSays = (a: Answers) => { const who = { areas: { body: { sore: spotsOf(a) } }, profile: { name: '', units: a.unit, onHold: false, ...asked(a) } }; return (id: string): string | null => answerFor(who, id).why ?? null; };
const meets = (o: Option, kit: readonly Kit[]): boolean => (o.needs ?? []).every((group) => group.some((k) => kit.includes(k)));
const knows = (o: Option, start: Start | null): boolean => !o.level || (o.level === 'some' ? start === 'returning' || start === 'regular' : start === 'regular');
/** The first limit that rules a version out. */
function blockedBy(o: Pick<Option, 'asks'>, a: Answers): Limit | null { const l = limitsOf(a); return (o.asks ?? []).find((x) => l[x]) ?? null; }

function choose(pattern: Pattern, a: Answers, kit: readonly Kit[]): { option: Option; instead: PlanMove['instead'] } | { gone: string } | null {
  const held = isHeld(a) ? a.care : [];
  if (TOUCHES[pattern].some((x) => held.includes(x))) return { gone: `No ${PATTERN_WORDS[pattern]} until you’ve had your ${areaWords(TOUCHES[pattern].filter((x) => held.includes(x)))} checked.` };
  // What a doctor named is left alone altogether, not only made easier.
  if (TOUCHES[pattern].some((x) => a.doctorAreas.includes(x))) return { gone: `No ${PATTERN_WORDS[pattern]}, because a doctor told you to protect your ${areaWords(TOUCHES[pattern].filter((x) => a.doctorAreas.includes(x)))}.` };
  // Holding a weight loads the wrists in every kind of movement.
  const wrists = [...held, ...a.doctorAreas].includes('wrists');
  const care = careOf(a), able = OPTIONS[pattern].filter((o) => meets(o, kit) && knows(o, a.start) && (o.only?.(a) ?? true) && !(wrists && o.loaded));
  const why = appSays(a), best = able.find((o) => !o.kinder), option = able.find((o) => !why(o.id) && !blockedBy(o, a) && !(o.strain ?? []).some((x) => care.includes(x)));
  if (!best) return null;
  const limit = blockedBy(best, a), sore = (best.strain ?? []).filter((x) => care.includes(x));
  const level = limit ? limitsOf(a)[limit] : null, words = limit ? LIMITS.find((l) => l.id === limit)!.words : '';
  const because = limit ? (a.doctorLimits.includes(limit) ? `a doctor said to avoid ${words}` : level === 'rather' ? `you would rather avoid ${words}` : level === 'help' ? `${words} needs help` : `${words} isn’t possible for you`) : sore.length ? `it asks less of your ${areaWords(sore)}` : (why(best.id) ?? '').toLowerCase();
  if (!option) return { gone: `No ${PATTERN_WORDS[pattern]} for now, because ${because.replace('it asks less of', 'we have no version that is easy on')}.` };
  return { option, instead: option === best ? null : { id: best.id, name: nameOf(best.id), because } };
}
function patterns(a: Answers): Pattern[] {
  const goals: readonly Goal[] = a.goals.length ? a.goals : ['everyday'], out: Pattern[] = [];
  for (let i = 0; i < 6; i += 1) for (const g of goals) { const p = ORDER[g][i]; if (p && !out.includes(p)) out.push(p); }
  for (const p of ['legs', 'pull', 'push', 'hinge', 'step', 'press', 'arms', 'calf'] as const) if (!out.includes(p)) out.push(p);
  // From 65 on, balance work is advised for everyone, so it is always one of the first four.
  if (a.age !== null && a.age >= 65 && out.indexOf('step') > 3) { out.splice(out.indexOf('step'), 1); out.splice(3, 0, 'step'); }
  return out;
}
const lighter = (minutes: number) => Math.max(8, Math.round((minutes * 0.7) / 5) * 5);
export const minutesFor = (a: Answers, effort: Effort): number => (effort === 'harder' ? a.minutes : a.minutes === 10 ? 8 : lighter(a.minutes));

export function sessionFor(a: Answers, effort: Effort, place: Place): Session {
  const kit = a.kit[place], rest = restFor(a), full = setsFor(a), each = (sets: number) => sets * (45 + rest);
  let sets = full, count = Math.round(((a.minutes - 4) * 60) / each(sets));
  if (count < 3) { sets = Math.max(1, sets - 1); count = Math.round(((a.minutes - 4) * 60) / each(sets)); }
  count = Math.min(6, Math.max(3, count));
  // A lighter day is about a third shorter: one set fewer of everything, or with only one or two sets, fewer movements.
  if (effort === 'lighter') { if (sets > 2) sets -= 1; else count = Math.max(2, Math.round(count * 0.67)); }
  const moves: PlanMove[] = [];
  for (const pattern of patterns(a)) {
    if (moves.length >= count) break;
    const c = choose(pattern, a, kit);
    if (!c || 'gone' in c) continue;
    const o = c.option, seat = seatInches(a), start = movementById[o.id].start, sore = careOf(a).filter((x) => TOUCHES[pattern].includes(x));
    const why = `${o.kinder ? `${o.kinder} your ${areaWords(sore)}.` : o.why}${o.id === 'sit-to-stand' && seat ? ` A seat about ${seat + (o.kinder ? 3 : 0)} inches high suits you.` : ''}`;
    const other = (INSTEAD[pattern] ?? []).find((x) => kit.includes(x.kit) && !blockedBy(x, a) && !x.strain.some((y) => careOf(a).includes(y)));
    moves.push({ pattern, id: o.id, name: nameOf(o.id), how: o.how ?? null, why, sets, amount: start.seconds ?? start.reps ?? 8, unit: start.seconds ? 'seconds' : 'reps', loaded: !!o.loaded, or: other?.words ?? null, instead: c.instead });
  }
  const l = limitsOf(a);
  return {
    effort, minutes: minutesFor(a, effort), moves, rest, feel: effort === 'harder' ? 'Stop each set when you could still do 2 or 3 more.' : 'Stop each set with plenty left, about 5 more.',
    cool: l.floor || l.lie || l.kneel ? 'Seated and standing stretches, nothing on the floor' : 'A few easy stretches on the floor or standing',
  };
}
/** What was left out altogether, in whole sentences. */
export function leftOut(a: Answers): string[] {
  const kit = allKit(a), out: string[] = [], l = limitsOf(a);
  for (const p of patterns(a).slice(0, 6)) { const c = choose(p, a, kit); if (c && 'gone' in c) out.push(c.gone); }
  if (a.places.length && !OPTIONS.pull.some((o) => o.needs && meets(o, kit)) && !INSTEAD.pull!.some((x) => kit.includes(x.kit))) out.push('No rows yet: they need something to pull on. A pair of dumbbells would add one.');
  if (l.floor === 'help') out.push('Floor exercises stay out. You can add them for days when someone is with you.');
  if (l.stand) out.push('You sit down for every rest, so you never stand for long.');
  return [...new Set(out)];
}
/** The clearest swap an answer makes, to show beside the question. */
export function swapFor(a: Answers, limit: Limit): { from: string; to: string; how: string | null } | null {
  const base: Answers = { ...a, start: 'regular', limits: {}, care: [], worsening: 'no', doctorAreas: [], doctorLimits: [], weightLb: 150 }, kit: readonly Kit[] = ['dumbbells', 'bench'];
  const only: Partial<Record<Limit, readonly [Pattern, readonly Kit[]]>> = { floor: ['push', []], lie: ['push', kit], overhead: ['press', kit], bend: ['hinge', []], grip: ['legs', kit], balance: ['step', []] };
  const pick = only[limit]; if (!pick) return null;
  const c = choose(pick[0], { ...base, limits: { [limit]: 'cant' } }, pick[1]);
  return c && 'option' in c && c.instead ? { from: c.instead.id, to: c.option.id, how: c.option.how ?? null } : null;
}
export const LIMIT_EFFECT: Record<Limit, string> = {
  floor: 'Nothing on the floor. Push-ups use a wall, and stretches are standing or seated.', kneel: 'No kneeling in any exercise or stretch.', lie: 'Nothing lying down, in any exercise or stretch.', overhead: 'Arms stay at shoulder height or below.',
  bend: 'No bent-over rows or hip hinges. Your hips work another way.', grip: 'Nothing heavy to hold. Your own weight does the work.', stand: 'Less time on your feet, and you sit down for every rest.', balance: 'Something solid to hold whenever one foot is off the floor.',
};
const said = (o: Option) => `${nameOf(o.id).toLowerCase()}${o.how ? `, ${o.how.charAt(0).toLowerCase()}${o.how.slice(1)},` : ''}`;
export function careEffect(a: Answers, area: Area): string {
  const sore: Answers = { ...a, care: [area], worsening: 'no', doctorAreas: [], limits: {}, doctorLimits: [] }, kit = allKit(a).length ? allKit(a) : (['dumbbells'] as const);
  for (const p of patterns(a)) { const c = choose(p, sore, kit); if (c && 'option' in c && c.instead) return `For your ${areaWords([area])}: ${said(c.option)} instead of ${c.option.id === c.instead.id ? 'the usual way' : `a ${c.instead.name.toLowerCase()}`}.`; }
  return `We keep the load on your ${areaWords([area])} low to start with.`;
}
/** What ticking one thing adds, in a few words. Each line is true of the movements above. */
const KIT_ADDS: Partial<Record<Kit, string>> = { dumbbells: 'squats, rows and presses with weight', kettlebell: 'squats with weight', bench: 'push-ups with your hands raised, and a row you can lean on', parkbench: 'push-ups with your hands raised', step: 'step-ups', stairs: 'step-ups', chair: 'a steady seat for sit to stands' };
const KIT_SWAPS: Partial<Record<Kit, string>> = { trainer: 'push-ups and rows', cable: 'rows', pulldown: 'rows', bands: 'rows', legpress: 'squats', chestpress: 'push-ups' };
export const kitAdds = (kit: Kit): string => `${KIT_NAMES[kit]} ticked. ${KIT_ADDS[kit] ? `That adds ${KIT_ADDS[kit]}.` : KIT_SWAPS[kit] ? `Your plan says where you can use ${/s$/.test(KIT_NAMES[kit]) && kit === 'bands' ? 'them' : 'it'} instead of ${KIT_SWAPS[kit]}.` : 'We’ll keep it for later workouts.'}`;

/* ---------------- harder and lighter days ---------------- */

export type WeekDay = Readonly<{ day: DayKey; effort: Effort; /** Chosen by the person rather than suggested. */ own: boolean; minutes: number; time: number }>;
const beside = (a: DayKey, b: DayKey): boolean => { const d = Math.abs(DAY_KEYS.indexOf(a) - DAY_KEYS.indexOf(b)); return d === 1 || d === 6; };
/** Which days Form suggests as harder: never two in a row, at most two a week (three for regulars), as far apart as they can be. */
export function suggestHarder(days: readonly DayKey[], start: Start | null): DayKey[] {
  const list = sortedDays(days), most = start === 'regular' ? 3 : 2;
  let best: DayKey[] = [], score = -1;
  for (let bits = 1; bits < 1 << list.length; bits += 1) {
    const pick = list.filter((_, i) => bits & (1 << i));
    if (pick.length > most || pick.some((d, i) => pick.slice(i + 1).some((e) => beside(d, e)))) continue;
    const gaps = pick.map((d, i) => (DAY_KEYS.indexOf(pick[(i + 1) % pick.length]) - DAY_KEYS.indexOf(d) + 7) % 7 || 7);
    const now = pick.length * 100 + Math.min(...gaps) * 10 - DAY_KEYS.indexOf(pick[0]);
    if (now > score) { score = now; best = pick; }
  }
  return best;
}
export function weekFor(a: Answers): WeekDay[] {
  const harder = suggestHarder(a.days, a.start);
  return sortedDays(a.days).map((day) => { const own = a.tweaks[day]?.effort, effort = own ?? (harder.includes(day) ? 'harder' : 'lighter'); return { day, effort, own: own !== undefined, minutes: minutesFor(a, effort), time: a.tweaks[day]?.time ?? a.time }; });
}
const names = (days: readonly DayKey[]) => listWords(days.map((d) => DAY_NAMES[d]));
/** One plain sentence on why the days fall as they do. */
export function weekWhy(a: Answers): string {
  const week = weekFor(a), hard = week.filter((d) => d.effort === 'harder').map((d) => d.day), easy = week.filter((d) => d.effort === 'lighter').map((d) => d.day);
  if (!week.length) return 'Choose your days and we’ll suggest which are harder and which are lighter.';
  const pair = hard.find((d) => hard.some((e) => beside(d, e)));
  if (week.some((d) => d.own)) {
    if (pair) { const other = hard.find((e) => beside(pair, e))!; return `You made ${names(sortedDays([pair, other]))} both harder. That’s fine if you feel rested. We’d put a lighter day between them.`; }
    return hard.length ? `You chose this mix. ${names(hard)} ${hard.length > 1 ? 'are' : 'is'} harder, with room to recover around ${hard.length > 1 ? 'them' : 'it'}.` : 'You chose only lighter days. That’s a gentle way to start.';
  }
  if (!easy.length) return hard.length === 1 ? `${names(hard)} is the harder one, with the rest of the week to recover.` : `${names(hard)} can ${hard.length > 2 ? 'all' : 'both'} be harder, because you rest in between.`;
  return `${names(hard)} ${hard.length > 1 ? 'are' : 'is'} harder because you’re fresh after a rest or lighter day. ${names(easy)} ${easy.length > 1 ? 'stay' : 'stays'} lighter so you recover.`;
}

/* ---------------- the plan's words ---------------- */

export type Reason = Readonly<{ step: 'goals' | 'before' | 'body' | 'where' | 'moves' | 'care' | 'doctor' | 'days'; because: string; so: string }>;
const WANTS: Record<Goal, string> = { everyday: 'everyday things to feel easier', stronger: 'to get stronger', active: 'to keep doing what you love', balance: 'to feel steadier', joints: 'to look after your joints', bones: 'to look after your bones', comeback: 'to get back into it' };
export function reasonsFor(a: Answers): Reason[] {
  const out: Reason[] = [], order = patterns(a), l = Object.keys(a.limits) as Limit[];
  if (a.goals.length || a.goalNote) out.push({ step: 'goals', because: a.goals.length ? `You want ${listWords(a.goals.map((g) => WANTS[g]))}` : `You said: ${a.goalNote}`, so: `${capital(PATTERN_WORDS[order[0]])} and ${PATTERN_WORDS[order[1]]} come first` });
  if (a.start) out.push({ step: 'before', because: a.start === 'new' ? 'You’re new to strength work' : a.start === 'returning' ? 'You’ve done some before' : 'You train most weeks', so: `${setsFor(a) === 3 ? 'Three' : 'Two'} sets on harder days` });
  if (a.age !== null) out.push({ step: 'body', because: `You’re ${a.age}`, so: `${restFor(a)} seconds of rest between sets${a.age >= 65 ? ', and balance work every time' : ''}` });
  if (a.weightLb !== null) out.push({ step: 'body', because: 'A floor push-up moves about two thirds of your weight', so: floorPush(a) ? 'Push-ups can start on the floor' : 'You start push-ups standing up' });
  if (l.length) out.push({ step: 'moves', because: `${capital(listWords(LIMITS.filter((x) => a.limits[x.id]).map((x) => x.words)))} ${l.length > 1 ? 'are' : 'is'} hard for you`, so: LIMIT_EFFECT[LIMITS.find((x) => a.limits[x.id])!.id] });
  if (a.care.length) out.push({ step: 'care', because: `Gentle with your ${areaWords(a.care)}`, so: isHeld(a) ? 'Those movements are left out until it’s checked' : careEffect(a, AREAS.find((x) => a.care.includes(x.id))!.id) });
  if (a.doctor === 'yes' && a.doctorNote) out.push({ step: 'doctor', because: `A doctor said: “${a.doctorNote.trim()}”`, so: a.doctorLimits.length || a.doctorAreas.length ? `We keep clear of ${listWords([...a.doctorLimits.map((x) => LIMITS.find((y) => y.id === x)!.words), ...(a.doctorAreas.length ? [`loading your ${areaWords(a.doctorAreas)}`] : [])])}` : 'Coach goes through this with you before your first workout, and you choose what to leave out' });
  if (a.places.length) out.push({ step: 'where', because: `You train ${listWords(a.places.map((p) => PLACES.find((x) => x.id === p)!.at))}`, so: a.places.length > 1 ? 'A version for each place, using what you have there' : 'Only things you told us you have' });
  return out;
}
/** When more than five days are chosen: the lighter days to give back to rest, until five are left. */
export function restIdea(a: Answers): DayKey[] | null {
  const over = a.days.length - 5; if (over <= 0) return null;
  const week = weekFor(a), easy = [...week.filter((d) => d.effort === 'lighter').map((d) => d.day)];
  // Apart from each other, so neither stretch of training gets long.
  if (over === 2 && easy.length > 1) { const gap = (x: DayKey, y: DayKey) => { const d = Math.abs(DAY_KEYS.indexOf(x) - DAY_KEYS.indexOf(y)); return Math.min(d, 7 - d); }; let best: DayKey[] = easy.slice(-2); for (const x of easy) for (const y of easy) if (gap(x, y) > gap(best[0], best[1])) best = [x, y]; return sortedDays(best); }
  return sortedDays((easy.length ? easy : a.days.slice()).slice(-over));
}
