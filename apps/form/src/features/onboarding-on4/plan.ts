// The rules that turn answers into a first plan. Pure and local. Starting weights are never guessed or asked for here:
// they are found in the first workouts. Nothing here is medical advice.
import { allKit, AREAS, areaWords, capital, DAY_KEYS, DAY_NAMES, isHeld, KIT_NAMES, LIMITS, listWords, PLACES, sortedDays, type Answers, type Area, type DayKey, type Effort, type Goal, type Kit, type Limit, type Place, type Start } from './model';

export type Still = 'sit-to-stand' | 'counter-push-up' | 'floor-push-up' | 'hip-hinge' | 'dumbbell-hinge' | 'dumbbell-row' | 'band-row' | 'heel-raise' | 'march' | 'one-leg' | 'step-up' | 'overhead-press' | 'bench-press' | 'dumbbell-squat' | 'side-raise' | 'curl' | 'lunge';
type Pattern = 'legs' | 'push' | 'pull' | 'hinge' | 'step' | 'calf' | 'press' | 'arms';
type Option = Readonly<{
  name: string; /** The person doing it, or the machine it is done on. */ still?: Still; machine?: Kit; why: string; cue: string;
  /** Needs one thing from every group. */ needs?: readonly (readonly Kit[])[];
  asks?: readonly Limit[]; /** Steady to do with something to hold. */ held?: boolean; strain?: readonly Area[]; kinder?: string;
  level?: 'some' | 'regular'; loaded?: boolean; only?: (a: Answers) => boolean;
}>;
const HAND: readonly Kit[] = ['dumbbells', 'kettlebell'];

const OPTIONS: Record<Pattern, readonly Option[]> = {
  legs: [
    { name: 'Leg press', machine: 'legpress', needs: [['legpress']], strain: ['knees', 'hips'], loaded: true, why: 'Strong thighs for stairs and standing up.', cue: 'Press through your whole foot, then come back slowly.' },
    { name: 'Squat holding weights', still: 'dumbbell-squat', needs: [HAND], asks: ['grip', 'balance'], strain: ['knees', 'hips', 'back'], level: 'some', loaded: true, why: 'Strong thighs and hips for lifting and carrying.', cue: 'Sit back and down, then push the floor away.' },
    { name: 'Sit-to-stand', still: 'sit-to-stand', strain: ['knees', 'hips'], why: 'Getting up, stairs and low sofas all use this one.', cue: 'Nose over toes, then push the floor away.' },
    { name: 'Sit-to-stand from a higher seat', still: 'sit-to-stand', why: 'The same strength, with a shorter way up.', cue: 'Add a firm cushion, then lean forward and stand.', kinder: 'A higher seat asks less of' },
  ],
  push: [
    { name: 'Dumbbell bench press', still: 'bench-press', needs: [['dumbbells'], ['bench']], asks: ['lie', 'grip'], strain: ['shoulders', 'elbows', 'wrists'], level: 'some', loaded: true, why: 'Pushing strength for doors, mowers and suitcases.', cue: 'Lower beside your chest, then press up smoothly.' },
    { name: 'Chest press machine', machine: 'chestpress', needs: [['chestpress']], asks: ['grip'], strain: ['shoulders', 'elbows', 'wrists'], loaded: true, why: 'Pushing strength, sitting down.', cue: 'Back against the pad, press away, return slowly.' },
    { name: 'Press on your full-body trainer', machine: 'trainer', needs: [['trainer']], asks: ['grip'], strain: ['shoulders', 'elbows', 'wrists'], loaded: true, why: 'Pushing strength with steady support.', cue: 'Press away smoothly, return slowly.' },
    { name: 'Floor push-up', still: 'floor-push-up', asks: ['floor'], strain: ['shoulders', 'elbows', 'wrists'], level: 'some', only: (a) => !heavyPush(a), why: 'Pushing strength with no equipment.', cue: 'One long line from head to heels.' },
    { name: 'Counter push-up', still: 'counter-push-up', strain: ['shoulders', 'wrists', 'elbows'], why: 'Pushing strength for heavy doors and getting up.', cue: 'Hands on a solid counter, body in one long line.' },
    { name: 'Counter push-up, half way', still: 'counter-push-up', why: 'Pushing strength in a smaller range.', cue: 'Bend your elbows a little, then press away.', kinder: 'Going half way asks less of' },
  ],
  pull: [
    { name: 'Dumbbell row', still: 'dumbbell-row', needs: [HAND], asks: ['bend', 'grip'], strain: ['back', 'wrists', 'elbows'], loaded: true, why: 'A strong back for bags and suitcases.', cue: 'Long back, pull your elbows to your back pockets.' },
    { name: 'Cable row', machine: 'cable', needs: [['cable']], asks: ['grip'], strain: ['wrists', 'elbows', 'shoulders'], loaded: true, why: 'A strong upper back, standing or sitting tall.', cue: 'Sit tall, pull your elbows back past your ribs.' },
    { name: 'Row on your full-body trainer', machine: 'trainer', needs: [['trainer']], asks: ['grip'], strain: ['wrists', 'elbows', 'shoulders'], loaded: true, why: 'A strong upper back with steady support.', cue: 'Sit tall, pull your elbows back past your ribs.' },
    { name: 'Lat pulldown', machine: 'pulldown', needs: [['pulldown']], asks: ['grip', 'overhead'], strain: ['shoulders', 'elbows', 'wrists', 'neck'], loaded: true, why: 'A strong back, sitting down.', cue: 'Pull the bar to your collarbones, return slowly.' },
    { name: 'Band row', still: 'band-row', needs: [['bands']], asks: ['grip'], strain: ['wrists', 'elbows'], why: 'A strong upper back, standing tall.', cue: 'Stand tall, pull your elbows back past your ribs.' },
    { name: 'Band row, lightest band', still: 'band-row', needs: [['bands']], asks: ['grip'], why: 'The same pull with less to hold.', cue: 'Loop the band round your hands and pull gently.', kinder: 'The lightest band asks less of' },
  ],
  hinge: [
    { name: 'Hip hinge with weights', still: 'dumbbell-hinge', needs: [['dumbbells', 'kettlebell', 'barbell']], asks: ['bend', 'grip'], strain: ['back', 'hips'], level: 'some', loaded: true, why: 'Picking things up with your hips doing the work.', cue: 'Hips back, weights close to your legs, stand tall.' },
    { name: 'Hip hinge', still: 'hip-hinge', asks: ['bend'], strain: ['back'], why: 'Picking things up with your hips doing the work.', cue: 'Slide your hands down your thighs, hips back, stand tall.' },
    { name: 'Hip hinge, half way', still: 'hip-hinge', asks: ['bend'], why: 'The same pattern in a smaller range.', cue: 'Hips back a hand’s width, then stand tall.', kinder: 'Going half way asks less of' },
  ],
  step: [
    { name: 'Step-up', still: 'step-up', needs: [['step', 'stairs']], asks: ['balance'], strain: ['knees', 'hips', 'ankles'], why: 'Exactly what stairs and curbs ask for.', cue: 'Whole foot on the step, stand all the way up.' },
    { name: 'Step-back lunge', still: 'lunge', asks: ['balance'], strain: ['knees', 'hips', 'ankles'], level: 'regular', why: 'Strength on one leg at a time.', cue: 'A long step back, then push the floor away.' },
    { name: 'March on the spot', still: 'march', asks: ['balance'], strain: ['hips'], why: 'Steadiness while one foot is off the floor.', cue: 'Lift one knee, then the other. No rush.' },
    { name: 'One-leg stand, holding on', still: 'one-leg', held: true, strain: ['ankles'], why: 'Steadier feet, with something solid beside you.', cue: 'Keep a hand on the counter and lift one foot.' },
  ],
  calf: [{ name: 'Heel raise', still: 'heel-raise', asks: ['balance'], strain: ['ankles'], why: 'A springier step on hills and stairs.', cue: 'Rise up tall, lower slowly.' }],
  press: [
    { name: 'Overhead press', still: 'overhead-press', needs: [['dumbbells']], asks: ['overhead', 'grip'], strain: ['shoulders', 'neck', 'elbows', 'back'], level: 'some', loaded: true, why: 'High shelves and overhead bins.', cue: 'Ribs down, press up beside your ears.' },
    { name: 'Side raise', still: 'side-raise', needs: [['dumbbells']], asks: ['grip'], strain: ['shoulders', 'neck'], loaded: true, why: 'Shoulder strength below shoulder height.', cue: 'Lift out to the side, no higher than your shoulders.' },
  ],
  arms: [{ name: 'Biceps curl', still: 'curl', needs: [['dumbbells']], asks: ['grip'], strain: ['elbows', 'wrists'], loaded: true, why: 'Carrying bags with bent arms.', cue: 'Elbows by your sides, lower slowly.' }],
};
/** Everything a kind of movement works. An area that still has to be checked keeps all of them out. */
const TOUCHES: Record<Pattern, readonly Area[]> = {
  legs: ['knees', 'hips', 'back', 'ankles'], push: ['shoulders', 'wrists', 'elbows', 'neck'], pull: ['shoulders', 'elbows', 'wrists', 'back', 'neck'], hinge: ['back', 'hips', 'knees'],
  step: ['knees', 'hips', 'ankles', 'back'], calf: ['ankles', 'knees'], press: ['shoulders', 'neck', 'elbows', 'wrists', 'back'], arms: ['elbows', 'wrists', 'shoulders'],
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
/** Above this, push-ups start with the hands on a counter for everyone but regulars. */
const heavyPush = (a: Answers): boolean => a.start !== 'regular' && (a.weightLb === null || pushUpLoad(a.weightLb) > 120);
/** Rest between sets, in seconds. Without an age it starts long rather than short. */
export const restFor = (a: Answers): number => (a.age !== null && a.age < 60 ? 60 : 90);
/** A seat about as high as the knees. */
export const seatInches = (a: Answers): number | null => (a.heightIn === null ? null : Math.round(a.heightIn * 0.26));
export const setsFor = (a: Answers): number => (a.start === 'regular' ? 3 : 2);

/* ---------------- the movements ---------------- */

export type PlanMove = Readonly<{
  pattern: Pattern; name: string; still: Still | null; machine: Kit | null; why: string; cue: string; sets: number; reps: string; loaded: boolean;
  /** What it replaces because of an answer, and why. */ instead: { name: string; still: Still | null; because: string } | null;
}>;
export type Session = Readonly<{ effort: Effort; minutes: number; moves: readonly PlanMove[]; rest: number; feel: string; cool: string }>;

const limitsOf = (a: Answers): Partial<Record<Limit, 'cant' | 'help' | 'rather'>> => ({ ...Object.fromEntries(a.doctorLimits.map((l) => [l, 'cant'])), ...a.limits });
const careOf = (a: Answers): Area[] => [...new Set([...a.care, ...a.doctorAreas])];
const meets = (o: Option, kit: readonly Kit[]): boolean => (o.needs ?? []).every((group) => group.some((k) => kit.includes(k)));
const knows = (o: Option, start: Start | null): boolean => !o.level || (o.level === 'some' ? start === 'returning' || start === 'regular' : start === 'regular');
/** The first limit that rules a version out. "With help" keeps the versions that have something to hold. */
function blockedBy(o: Option, a: Answers): Limit | null { const l = limitsOf(a); return (o.asks ?? []).find((x) => l[x] && !(l[x] === 'help' && o.held)) ?? null; }

function choose(pattern: Pattern, a: Answers, kit: readonly Kit[]): { option: Option; instead: PlanMove['instead'] } | { gone: string } | null {
  const held = isHeld(a) ? a.care : [];
  if (TOUCHES[pattern].some((x) => held.includes(x))) return { gone: `No ${PATTERN_WORDS[pattern]} until you’ve had your ${areaWords(TOUCHES[pattern].filter((x) => held.includes(x)))} checked.` };
  const care = careOf(a), able = OPTIONS[pattern].filter((o) => meets(o, kit) && knows(o, a.start) && (o.only?.(a) ?? true));
  const best = able.find((o) => !o.kinder), option = able.find((o) => !blockedBy(o, a) && !(o.strain ?? []).some((x) => care.includes(x)));
  if (!best) return null;
  const limit = blockedBy(best, a), sore = (best.strain ?? []).filter((x) => care.includes(x));
  const level = limit ? limitsOf(a)[limit] : null, words = limit ? LIMITS.find((l) => l.id === limit)!.words : '';
  const because = limit ? (a.doctorLimits.includes(limit) ? `a doctor said to avoid ${words}` : level === 'rather' ? `you would rather avoid ${words}` : level === 'help' ? `${words} needs help` : `${words} isn’t possible for you`) : `it asks less of your ${areaWords(sore)}`;
  if (!option) return { gone: `No ${PATTERN_WORDS[pattern]} for now, because ${because.replace('it asks less of', 'we have no version that is easy on')}.` };
  return { option, instead: option === best ? null : { name: best.name, still: best.still ?? null, because } };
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
  const moves: PlanMove[] = [];
  for (const pattern of patterns(a)) {
    if (moves.length >= count) break;
    const c = choose(pattern, a, kit);
    if (!c || 'gone' in c) continue;
    const o = c.option, seat = seatInches(a), cue = o.still === 'sit-to-stand' && seat ? `${o.cue} A seat near ${seat + (o.kinder ? 3 : 0)} inches high suits you.` : o.cue;
    moves.push({ pattern, name: o.name, still: o.still ?? null, machine: o.machine ?? null, why: o.kinder ? `${o.kinder} your ${areaWords(careOf(a).filter((x) => TOUCHES[pattern].includes(x)))}.` : o.why, cue, sets: effort === 'harder' ? sets : Math.max(1, sets - 1), reps: pattern === 'step' ? (o.held ? '20 seconds each side' : '8 to 10 each side') : '8 to 10', loaded: !!o.loaded, instead: c.instead });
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
  if (a.places.length && !OPTIONS.pull.some((o) => meets(o, kit))) out.push('No pulling exercise yet: it needs something to pull on. One light band would add it.');
  if (l.floor === 'help') out.push('Floor exercises stay out. You can add them for days when someone is with you.');
  if (l.stand) out.push('You sit down for every rest, so you never stand for long.');
  return [...new Set(out)];
}
/** The clearest swap an answer makes, to show beside the question. */
export function swapFor(a: Answers, limit: Limit): { from: string; fromStill: Still | null; to: string; toStill: Still | null } | null {
  const base: Answers = { ...a, start: 'regular', limits: {}, care: [], worsening: 'no', doctorAreas: [], doctorLimits: [], weightLb: 150 }, kit: readonly Kit[] = ['dumbbells', 'bands', 'bench'];
  const only: Partial<Record<Limit, readonly [Pattern, readonly Kit[]]>> = { floor: ['push', []], lie: ['push', kit], overhead: ['press', kit], bend: ['pull', kit], balance: ['step', []] };
  const pick = only[limit]; if (!pick) return null;
  const c = choose(pick[0], { ...base, limits: { [limit]: 'cant' } }, pick[1]);
  return c && 'option' in c && c.instead ? { from: c.instead.name, fromStill: c.instead.still, to: c.option.name, toStill: c.option.still ?? null } : null;
}
export const LIMIT_EFFECT: Record<Limit, string> = {
  floor: 'Nothing on the floor. Push-ups use a counter, and stretches are standing or seated.', kneel: 'No kneeling in any exercise or stretch.', lie: 'Nothing lying down. You press standing at a counter instead.', overhead: 'Arms stay below shoulder height.',
  bend: 'No bent-over exercises. You pull standing tall instead.', grip: 'Nothing heavy to hold. We use your legs and counter push-ups more.', stand: 'You sit down for every rest between sets.', balance: 'Something solid to hold for every balance exercise.',
};
export function careEffect(a: Answers, area: Area): string {
  const sore: Answers = { ...a, care: [area], worsening: 'no', doctorAreas: [], limits: {}, doctorLimits: [] }, kit = allKit(a).length ? allKit(a) : (['dumbbells'] as const);
  for (const p of patterns(a)) { const c = choose(p, sore, kit); if (c && 'option' in c && c.instead) return `For your ${areaWords([area])}: ${c.option.name.toLowerCase()} instead of ${c.instead.name.toLowerCase()}.`; }
  return `We keep the load on your ${areaWords([area])} low to start with.`;
}
/** What marking one thing adds, in a few words. Each line is true of the movements above. */
export const KIT_ADDS: Partial<Record<Kit, string>> = {
  chair: 'sit-to-stands', bands: 'band rows for your back', dumbbells: 'rows, squats and hip hinges with weight', kettlebell: 'rows and hip hinges with weight', barbell: 'hip hinges with weight', bench: 'a bench press, with dumbbells', step: 'step-ups', stairs: 'step-ups', parkbench: 'sit-to-stands',
  trainer: 'a seated press and row', cable: 'cable rows', pulldown: 'lat pulldowns', legpress: 'the leg press', chestpress: 'the chest press',
};
export const kitAdds = (kit: Kit): string => (KIT_ADDS[kit] ? `${KIT_NAMES[kit]} ticked. That adds ${KIT_ADDS[kit]}.` : `${KIT_NAMES[kit]} ticked. We’ll keep it for later workouts.`);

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
  if (a.weightLb !== null) out.push({ step: 'body', because: 'A floor push-up moves about two thirds of your weight', so: a.start === 'new' || heavyPush(a) || limitsOf(a).floor ? 'You start push-ups at a counter' : 'Push-ups can start on the floor' });
  if (l.length) out.push({ step: 'moves', because: `${capital(listWords(LIMITS.filter((x) => a.limits[x.id]).map((x) => x.words)))} ${l.length > 1 ? 'are' : 'is'} hard for you`, so: LIMIT_EFFECT[LIMITS.find((x) => a.limits[x.id])!.id] });
  if (a.care.length) out.push({ step: 'care', because: `Gentle with your ${areaWords(a.care)}`, so: isHeld(a) ? 'Those movements are left out until it’s checked' : careEffect(a, AREAS.find((x) => a.care.includes(x.id))!.id) });
  if (a.doctor === 'yes' && a.doctorNote) out.push({ step: 'doctor', because: `A doctor said: “${a.doctorNote.trim()}”`, so: a.doctorLimits.length || a.doctorAreas.length ? `We keep clear of ${listWords([...a.doctorLimits.map((x) => LIMITS.find((y) => y.id === x)!.words), ...(a.doctorAreas.length ? [`loading your ${areaWords(a.doctorAreas)}`] : [])])}` : 'We can’t read that into the plan ourselves. Show them this plan before you start' });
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
