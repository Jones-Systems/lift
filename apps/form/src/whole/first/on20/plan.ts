// The first plan. Every exercise is chosen by rules from what someone said, and carries the words that chose it. Anything
// that needs a movement they can't do, or would rather not, is left out, and the plan shows what they get instead and why.
// Starting weights are never asked for or guessed: the first workout finds them.
import { movementById } from '../../../movements/data/movements';
import { DAY_KEYS, MOVE_WORD, avoids, daysLine, list, lower, needsClearing, onHold, quote, soreName, supported, upper, waiting, type CareArea, type DayKey, type Goal, type Known, type MoveId } from './model';

export type Pattern = 'legs' | 'hips' | 'push' | 'pull' | 'shoulders' | 'steady' | 'middle' | 'carry';
type Kit = 'dumbbells' | 'kettlebell' | 'bench' | 'chair' | 'bands' | 'barbell' | 'machines' | 'pullup';
type Rule = Readonly<{
  /** From the app's movement library, which has the name, the steps and the moving pictures. */ id: string; pattern: Pattern;
  /** Any one set of these is enough. None means it needs only a wall, a counter or a chair. */ kit?: readonly (readonly Kit[])[];
  needs?: readonly MoveId[]; /** Sore places it would load. */ loads?: readonly CareArea[];
  /** How ready someone should be: anyone, new and under 60, done it before, or training regularly. */ from?: 0 | 1 | 2 | 3 | 9;
  /** Done with something to hold, so shaky balance is no reason to leave it out. */ held?: boolean; /** Works just as well on a chair. */ seat?: boolean;
}>;

/** In order of preference within each kind: the first one that fits someone is theirs. */
const RULES: readonly Rule[] = [
  { id: 'goblet-squat', pattern: 'legs', kit: [['dumbbells'], ['kettlebell']], needs: ['bend', 'grip', 'balance', 'stand'], loads: ['knees', 'back', 'hips', 'wrists', 'ankles', 'shoulders'], from: 2 },
  { id: 'split-squat', pattern: 'legs', needs: ['bend', 'balance', 'stand'], loads: ['knees', 'hips', 'ankles'], from: 3 },
  { id: 'bodyweight-squat', pattern: 'legs', needs: ['bend', 'balance', 'stand'], loads: ['knees', 'hips', 'ankles'], from: 1 },
  { id: 'sit-to-stand', pattern: 'legs', needs: ['stand'] },

  { id: 'dumbbell-hinge', pattern: 'hips', kit: [['dumbbells'], ['kettlebell']], needs: ['bend', 'grip', 'balance', 'stand'], loads: ['back', 'hips', 'wrists'], from: 2 },
  { id: 'single-leg-deadlift', pattern: 'hips', needs: ['bend', 'balance', 'stand'], loads: ['back', 'hips', 'ankles', 'knees'], from: 3 },
  { id: 'glute-bridge', pattern: 'hips', needs: ['floor', 'lie'], loads: ['neck'] },
  { id: 'hip-hinge', pattern: 'hips', needs: ['bend', 'stand'], loads: ['back'] },

  { id: 'floor-press', pattern: 'push', kit: [['dumbbells']], needs: ['floor', 'lie', 'grip'], loads: ['shoulders', 'wrists', 'neck'], from: 2 },
  { id: 'push-up', pattern: 'push', needs: ['floor', 'kneel'], loads: ['shoulders', 'wrists', 'neck', 'back'], from: 3 },
  { id: 'incline-push-up', pattern: 'push', kit: [['bench']], needs: ['stand', 'bend'], loads: ['shoulders', 'wrists', 'neck'], from: 2 },
  { id: 'wall-push-up', pattern: 'push', needs: ['stand'] },

  { id: 'bent-over-row', pattern: 'pull', kit: [['dumbbells'], ['kettlebell']], needs: ['bend', 'grip', 'balance', 'stand'], loads: ['back', 'shoulders', 'wrists', 'neck'], from: 3 },
  { id: 'supported-row', pattern: 'pull', kit: [['dumbbells', 'bench'], ['dumbbells', 'chair'], ['kettlebell', 'chair']], needs: ['bend', 'grip', 'stand'], loads: ['back', 'shoulders', 'wrists', 'neck'], held: true },
  { id: 'reverse-fly', pattern: 'pull', kit: [['dumbbells']], needs: ['bend', 'grip', 'stand', 'balance'], loads: ['back', 'shoulders', 'wrists', 'neck'], from: 3 },

  { id: 'overhead-press', pattern: 'shoulders', kit: [['dumbbells']], needs: ['overhead', 'grip'], loads: ['shoulders', 'neck', 'back', 'wrists'], from: 2, seat: true },
  { id: 'side-raise', pattern: 'shoulders', kit: [['dumbbells']], needs: ['grip'], loads: ['shoulders', 'neck', 'wrists'], from: 2, seat: true },
  { id: 'bicep-curl', pattern: 'shoulders', kit: [['dumbbells']], needs: ['grip'], loads: ['wrists'], seat: true },
  { id: 'hammer-curl', pattern: 'shoulders', kit: [['dumbbells'], ['kettlebell']], needs: ['grip'], loads: [], seat: true },

  { id: 'reverse-lunge', pattern: 'steady', needs: ['balance', 'bend', 'stand'], loads: ['knees', 'hips', 'ankles'], from: 3 },
  { id: 'step-up', pattern: 'steady', needs: ['stairs', 'stand'], loads: ['knees', 'hips', 'ankles'], from: 2, held: true },
  { id: 'single-leg-calf-raise', pattern: 'steady', needs: ['stand', 'balance'], loads: ['ankles'], from: 3 },
  { id: 'calf-raise', pattern: 'steady', needs: ['stand'], loads: ['ankles'], held: true },

  { id: 'forearm-plank', pattern: 'middle', needs: ['floor', 'kneel'], loads: ['neck', 'shoulders', 'back'], from: 3 },
  { id: 'dead-bug', pattern: 'middle', needs: ['floor', 'lie'], loads: ['neck', 'hips'], from: 2 },
  { id: 'toe-taps', pattern: 'middle', needs: ['floor', 'lie'], loads: ['neck', 'hips'] },
  { id: 'standing-march', pattern: 'middle', needs: ['stand'], loads: ['hips'], held: true },

  { id: 'suitcase-carry', pattern: 'carry', kit: [['dumbbells'], ['kettlebell']], needs: ['grip', 'balance', 'stand'], loads: ['back', 'shoulders', 'wrists', 'knees', 'hips', 'neck', 'ankles'], from: 2 },

  // Never in a first plan, but the rest of the app asks whether they suit someone.
  { id: 'wall-sit', pattern: 'legs', needs: ['bend', 'stand'], loads: ['knees', 'hips'], from: 9 },
  { id: 'single-leg-sit', pattern: 'legs', needs: ['bend', 'balance', 'stand'], loads: ['knees', 'hips', 'ankles'], from: 9 },
  { id: 'single-leg-squat', pattern: 'legs', needs: ['bend', 'balance', 'stand'], loads: ['knees', 'hips', 'ankles', 'back'], from: 9 },
  { id: 'single-leg-bridge', pattern: 'hips', needs: ['floor', 'lie'], loads: ['neck', 'hips', 'back'], from: 9 },
  { id: 'side-leg-lift', pattern: 'hips', needs: ['floor'], loads: ['hips', 'shoulders'], from: 9 },
  { id: 'bridge-march', pattern: 'hips', needs: ['floor', 'lie'], loads: ['neck', 'hips'], from: 9 },
  { id: 'knee-push-up', pattern: 'push', needs: ['floor', 'kneel'], loads: ['shoulders', 'wrists', 'neck', 'knees'], from: 9 },
  { id: 'one-arm-push-up', pattern: 'push', needs: ['floor', 'kneel'], loads: ['shoulders', 'wrists', 'neck', 'back'], from: 9 },
  { id: 'back-lift', pattern: 'pull', needs: ['floor'], loads: ['back', 'neck'], from: 9 },
  { id: 'long-arm-back-lift', pattern: 'pull', needs: ['floor'], loads: ['back', 'neck', 'shoulders'], from: 9 },
  { id: 'triceps-kickback', pattern: 'shoulders', needs: ['bend', 'grip', 'stand'], loads: ['back', 'shoulders', 'wrists'], from: 9 },
  { id: 'overhead-triceps', pattern: 'shoulders', needs: ['overhead', 'grip'], loads: ['shoulders', 'neck', 'wrists'], from: 9 },
  { id: 'bird-dog', pattern: 'middle', needs: ['floor', 'kneel'], loads: ['knees', 'wrists', 'shoulders'], from: 9 },
  { id: 'knee-plank', pattern: 'middle', needs: ['floor', 'kneel'], loads: ['knees', 'shoulders', 'neck', 'back'], from: 9 },
  { id: 'plank-leg-lift', pattern: 'middle', needs: ['floor', 'kneel'], loads: ['shoulders', 'neck', 'back'], from: 9 },
];
const nameOf = (id: string) => movementById[id].name, weighs = (id: string) => !/body/i.test(movementById[id].loadLabel);

export type Because = Readonly<{ /** Their own words, or null when they answered yes or no. */ said: string | null; /** The reason in the coach's words. */ line: string; /** The kind of movement it is about. */ move?: MoveId; topic: 'wants' | 'moves' | 'health' | 'experience' | 'place' | 'week' | 'numbers' }>;
export type PlanMove = Readonly<{
  id: string; name: string; pattern: Pattern; sets: number; count: number; unit: 'reps' | 'seconds'; /** "10 reps each side". */ amount: string; weighted: boolean; /** Done on a chair. */ sitting: boolean;
  why: Because; /** What this replaces, when something they said ruled out the usual choice. */ instead: string | null;
}>;
export type Left = Readonly<{ what: string; why: Because }>;
export type Session = Readonly<{ day: DayKey; workout: 'first' | 'second'; easy: boolean }>;
export type Plan = Readonly<{
  title: string; days: readonly DayKey[]; dayCount: number; minutes: number; warmup: number; rest: number; moves: readonly PlanMove[]; /** With four days or more, legs and upper body take turns. */ second: readonly PlanMove[] | null; left: readonly Left[];
  week: Because; time: Because; pace: Because; /** Standing long is hard: what the plan does about it. */ sit: Because | null; /** What the plan had to do without, in plain words. */ gaps: readonly string[]; sessions: readonly Session[];
  /** No workout can be started while this is set. */ hold: 'clear' | 'check' | null;
}>;

const TITLE: Readonly<Record<Pattern, string>> = { legs: 'Squatting', hips: 'Hip work', push: 'Pushing', pull: 'Pulling', shoulders: 'Shoulder work', steady: 'Calf and step work', middle: 'Trunk work', carry: 'Carrying' };
const ORDER: Readonly<Record<Goal, readonly Pattern[]>> = {
  family: ['legs', 'hips', 'pull', 'push', 'carry', 'middle', 'steady', 'shoulders'], daily: ['legs', 'steady', 'pull', 'hips', 'push', 'carry', 'middle', 'shoulders'],
  steady: ['legs', 'steady', 'middle', 'hips', 'pull', 'push', 'carry', 'shoulders'], stronger: ['legs', 'push', 'pull', 'hips', 'shoulders', 'middle', 'steady', 'carry'],
  muscle: ['legs', 'push', 'pull', 'hips', 'shoulders', 'steady', 'middle', 'carry'], sore: ['legs', 'pull', 'hips', 'push', 'middle', 'steady', 'carry', 'shoulders'],
};
/** Why a kind of exercise serves a wish, when the wish really calls for it. Nothing here promises a result. */
const SERVES: Readonly<Partial<Record<Pattern, readonly (readonly [RegExp, string])[]>>> = {
  legs: [[/\b(?:floor|ground|pick\w*|grand\w*|kids?|garden\w*)\b/i, 'Getting down low and standing up again starts with your legs.'], [/\b(?:own (?:house|home)|independen\w*|chair)\b/i, 'Getting up from a chair by yourself is where that starts.'], [/\b(?:stairs|hills?|walk\w*|hik\w*|carry\w*|suitcase|shopping)\b/i, 'Your legs do most of that work.']],
  steady: [[/\b(?:stairs|steps|hills?|walk\w*|hik\w*)\b/i, 'Your calves and ankles push you up every step.'], [/\b(?:balance|stead\w*|fall\w*|own (?:house|home)|independen\w*)\b/i, 'Strong ankles make the small corrections that keep you steady.']],
  pull: [[/\b(?:pick\w*|hold\w*|carry\w*|lift\w*|suitcase|shopping|garden\w*|dig\w*)\b/i, 'Your back and arms do the lifting and holding.']],
  hips: [[/\b(?:pick\w*|lift\w*|carry\w*|suitcase|shopping|garden\w*)\b/i, 'Strong hips help you lift from low down.']],
  push: [[/\b(?:floor|ground)\b/i, 'Your arms help push you back up.']],
  carry: [[/\b(?:carry\w*|suitcase|shopping|pick\w*|bags?)\b/i, 'This is carrying, practiced.']],
  middle: [[/\b(?:balance|stead\w*|fall\w*|own (?:house|home))\b/i, 'A moment on one leg, with something to hold close by.']],
};
const COUNT = (minutes: number) => (minutes <= 15 ? 3 : minutes <= 20 ? 4 : minutes <= 30 ? 5 : minutes <= 45 ? 6 : 7);

function kitOf(k: Known): Set<Kit> {
  const all = [...(k.places.some((p) => p !== 'gym') || !k.places.length ? k.gear ?? [] : []), ...(k.places.includes('gym') ? [...(k.gymGear ?? ['machines', 'dumbbells']), 'bench'] : [])], out = new Set<Kit>(['chair']);
  const MAP: Readonly<Record<string, readonly Kit[]>> = { dumbbells: ['dumbbells'], 'adjustable dumbbells': ['dumbbells'], kettlebell: ['kettlebell'], bands: ['bands'], 'barbell and plates': ['barbell'], rack: ['barbell'], bench: ['bench'], 'cable machine': ['machines'], 'pull-up bar': ['pullup'], 'leg press': ['machines'], 'lat pulldown': ['machines'], 'full-body trainer': ['machines'], machines: ['machines'] };
  for (const g of all) for (const id of MAP[g] ?? []) out.add(id);
  return out;
}

const words = (x: string | null) => (x && x.split(' ').length > 2 ? x : null);
const told = (k: Known, id: MoveId): Because => { const l = k.limits[id], what = MOVE_WORD[id] === 'your balance' ? 'balance work' : MOVE_WORD[id]; return { said: words(l?.said ?? null), line: l?.can === 'rather' ? `You’d rather leave ${what} out.` : l?.can === 'unsure' ? `You weren’t sure about ${what}, so it waits.` : l?.can === 'hard' ? `${upper(what)} is hard for you now.` : `${upper(what)} isn’t possible for you now.`, move: id, topic: 'moves' }; };
/** Said beside what they get instead. */
const swapped = (b: Because, to: Rule): Because => (b.move === 'overhead' ? { ...b, line: 'This one never goes above your shoulders.' } : b.move && ['floor', 'lie', 'kneel'].includes(b.move) && !to.needs?.some((n) => ['floor', 'lie', 'kneel'].includes(n)) ? { ...b, line: 'So this one is done standing up.' } : b);

/** What stops one movement for this person, or null when nothing does. */
function blocked(x: Rule, k: Known): Because | null {
  const sore = k.sore.find((s) => (s.area === 'other' ? weighs(x.id) : (x.loads ?? []).includes(s.area)));
  for (const id of x.needs ?? []) {
    const l = k.limits[id]; if (avoids(id, l)) return told(k, id);
    // Needing something to hold rules out anything done with both hands full and nothing beside you.
    if (id === 'balance' && supported(id, l)) return { said: words(l!.said), line: 'So I chose one where you can hold on to something.', topic: 'moves' };
    // Passed over rather than answered: the plan keeps clear instead of assuming.
    if (!l && id !== 'grip' && id !== 'stand' && id !== 'bend') return { said: null, line: `You haven’t said whether ${MOVE_WORD[id]} is all right, so I’ve kept clear of it.`, topic: 'moves' };
  }
  if (sore) return { said: words(sore.said), line: `This goes easy on your ${soreName(sore)}.`, topic: 'health' };
  if (weighs(x.id) && k.avoid.length) return { said: words(k.avoid[0]), line: 'Your doctor’s advice comes first, so no weights yet.', topic: 'health' };
  if (weighs(x.id) && needsClearing(k)) return { said: words(k.conditions[0]?.said ?? null), line: 'No weights until your doctor or nurse has agreed.', topic: 'health' };
  return null;
}
const readiness = (k: Known) => (k.experience === 'regular' ? 3 : k.experience === 'returning' ? 2 : k.experience === 'new' && k.age && k.age.value < 60 ? 1 : 0);
/** Every movement in the library this person should be left alone with, for the rest of the app to respect. */
export const leaveAlone = (k: Known): string[] => RULES.filter((x) => blocked(x, k) || waiting(k).some((s) => PATTERNS_FOR[s.area].includes(x.pattern))).map((x) => x.id);
const KIT_WORD: Readonly<Record<Kit, string>> = { dumbbells: 'dumbbells', kettlebell: 'kettlebell', bench: 'bench', chair: 'chair', bands: 'bands', barbell: 'barbell', machines: 'machines', pullup: 'pull-up bar' };
/** "Get my squat back": the movement they named comes first. */
const NAMED: readonly (readonly [string, RegExp])[] = [['goblet-squat', /\bsquat/i], ['dumbbell-hinge', /\bdeadlift/i], ['floor-press', /\bbench/i], ['overhead-press', /\b(?:overhead|shoulder) press\b/i], ['push-up', /\b(?:push|press)-? ?ups?\b/i]];
const LOWER: readonly Pattern[] = ['legs', 'hips', 'steady', 'middle'], UPPER: readonly Pattern[] = ['push', 'pull', 'shoulders', 'carry'];

export function makePlan(k: Known): Plan {
  const aim = k.wants.find((w) => w.goal !== 'stronger') ?? k.wants[0], goal = aim?.goal ?? 'stronger', kit = kitOf(k), minutes = k.minutes ?? 20, regular = k.experience === 'regular', age = k.age?.value ?? null, older = age !== null && age >= 60;
  const suggested: readonly DayKey[] = k.days.length ? k.days : ['tue', 'fri'], days = DAY_KEYS.filter((d) => suggested.includes(d)), split = days.length >= 4;
  const held = waiting(k), checked = held.flatMap((s) => PATTERNS_FOR[s.area]), left: Left[] = [], count = COUNT(minutes);
  const ready = readiness(k);

  const build = (patterns: readonly Pattern[]): PlanMove[] => {
    const moves: PlanMove[] = [], used = new Set<string>();
    for (let pass = 0; pass < 2; pass += 1) for (const pattern of patterns) {
      if (moves.length >= count) break;
      if (checked.includes(pattern)) { if (!pass) left.push({ what: TITLE[pattern], why: { said: words(held[0].said), line: `Waiting until your ${list(held.map(soreName))} has been checked.`, topic: 'health' } }); continue; }
      const named = k.wants.flatMap((w) => NAMED.filter(([, re]) => re.test(w.said)).map(([id]) => ({ id, w })));
      const able = (x: Rule, most: number) => x.pattern === pattern && (x.from ?? 0) <= most && (!x.kit || x.kit.some((need) => need.every((id) => kit.has(id)))), all = RULES.filter((x) => able(x, ready)), choices = [...all.filter((x) => named.some((n) => n.id === x.id)), ...all.filter((x) => !named.some((n) => n.id === x.id))];
      // The second time round brings more of the same kind, only when it adds something: a weight, or a new position.
      const pick = choices.find((x) => !used.has(x.id) && !blocked(x, k) && (!pass || x.kit || regular));
      if (!pick) { const first = choices[0]; if (first && !pass) left.push({ what: nameOf(first.id), why: blocked(first, k)! }); continue; }
      const next = RULES.filter((x) => able(x, ready + 1)), before = pass || named.some((n) => n.id === pick.id) ? [] : next.slice(0, next.indexOf(pick)), given = (x: Rule) => moves.some((m) => m.instead && m.why.line === blocked(x, k)?.line),
        // Something a little beyond them is only worth naming when its reason hasn't been said yet.
        passedOver = before.find((x) => (x.from ?? 0) <= ready && blocked(x, k)) ?? before.find((x) => blocked(x, k) && !given(x)), reason = passedOver ? swapped(blocked(passedOver, k)!, pick) : null, item = movementById[pick.id];
      const serves = (SERVES[pattern] ?? []).flatMap(([re, line]) => k.wants.filter((w) => re.test(w.said)).map((w) => ({ said: w.said, line })))[0], asked = named.find((n) => n.id === pick.id), tools = pick.kit?.find((need) => need.every((id) => kit.has(id)))?.filter((id) => id !== 'chair');
      const why: Because = asked ? { said: asked.w.said, line: kit.has('barbell') ? 'This is the closest the app has today.' : 'This is the one you asked for, so it comes first.', topic: 'wants' } : reason ?? (serves ? { ...serves, topic: 'wants' }
        : tools?.length ? { said: null, line: `${BALANCE[pattern]} It uses your ${k.places.includes('gym') && k.places.length === 1 ? 'gym’s ' : ''}${list(tools.map((t) => KIT_WORD[t]))}.`, topic: 'place' }
          : { said: null, line: `${BALANCE[pattern]}${k.gear && !k.gear.length ? ' It needs no equipment.' : ''}`, topic: 'wants' });
      const secs = item.start.seconds, each = secs ?? (goal === 'muscle' && !/march|calf/.test(pick.id) ? 10 : item.start.reps ?? 8), sitting = !!pick.seat && !!k.limits.stand && k.limits.stand.can !== 'fine';
      used.add(pick.id);
      moves.push({ id: pick.id, name: item.name, pattern, sets: regular && minutes >= 30 ? 3 : 2, count: each, unit: secs ? 'seconds' : 'reps', amount: `${each} ${secs ? 'seconds' : 'reps'}${item.perSide ? ' each side' : ''}`, weighted: weighs(pick.id), sitting, why, instead: reason && passedOver ? nameOf(passedOver.id) : null });
    }
    return moves;
  };
  const order = ORDER[goal], moves = build(split ? order.filter((p) => LOWER.includes(p)) : order), second = split ? build(order.filter((p) => UPPER.includes(p))) : null;
  // What they can't do is said once more as a whole, so nobody has to check the list for it.
  const bans = (['floor', 'kneel', 'lie', 'overhead'] as const).filter((id) => avoids(id, k.limits[id]));
  const banLine: Readonly<Record<(typeof bans)[number], string>> = { floor: 'Anything on the floor', kneel: 'Kneeling exercises', lie: 'Lying on your back', overhead: 'Lifting overhead' };
  const all: Left[] = [...bans.map((id) => ({ what: banLine[id], why: told(k, id) })), ...left.filter((l, i) => left.findIndex((o) => o.what === l.what) === i && !(l.why.topic === 'moves' && bans.length))];
  const stand = k.limits.stand, barbell = (['barbell', 'machines', 'bands', 'pullup'] as const).filter((id) => kit.has(id));
  const gaps = [
    ...(moves.length + (second?.length ?? 0) < 3 ? ['The app doesn’t have enough movements that suit you yet. I’d rather give you a short plan than one that doesn’t fit.'] : []),
    ...(barbell.length ? [`The app can’t teach ${barbell.includes('barbell') ? 'barbell' : ''}${barbell.includes('barbell') && barbell.length > 1 ? ', ' : ''}${list(barbell.filter((id) => id !== 'barbell').map((id) => ({ machines: 'machine', bands: 'band', pullup: 'pull-up', barbell: '' })[id]), 'or')} exercises yet, so this plan uses ${kit.has('dumbbells') || kit.has('kettlebell') ? 'your weights and your own body' : 'your own body'}.`] : []),
    ...(!kit.has('dumbbells') && !kit.has('kettlebell') && !second ? ['There’s no pulling exercise in here, because every one in the app needs a weight. One or two light dumbbells would add it.'] : []),
    ...(k.passed.includes('weight') || !k.weight ? ['I don’t know your weight, so the first session starts lighter and takes longer to find your level.'] : []),
    ...(age === null ? ['I don’t know your age, so you get the longer warm-up and the longer rests.'] : []),
    ...(!k.days.length ? ['You didn’t choose days, so I’ve put two in with rest between them.'] : []),
    ...(k.experience === null ? ['I don’t know how much you’ve done before, so everything starts at the gentle end.'] : []),
    ...(!k.places.length ? ['I don’t know where you’ll train, so nothing here needs equipment.'] : []),
    ...(!k.limits.floor ? ['You haven’t said how the floor is for you, so nothing here uses it.'] : []),
    ...(k.passed.includes('rest') ? ['I don’t know which movements are hard for you, so I’ve kept to the simplest ones.'] : []),
    ...(k.passed.includes('health') ? ['You’d rather not talk about your health. If you have a condition, pain or an injury, please ask a doctor or nurse before you start.'] : []),
  ];
  const long = older || age === null || k.experience !== 'regular';
  return {
    title: k.wants[0]?.said ?? 'get stronger', days, dayCount: days.length, minutes, warmup: long ? 5 : 3, rest: older || age === null ? 90 : regular && goal !== 'muscle' ? 120 : 60, moves, second, left: all, gaps,
    // They first asked for more days, and then agreed to keep some free.
    week: { said: days.length < 6 && /\b(?:six|seven|6|7|every|daily)\b/i.test(k.weekSaid ?? '') ? null : words(k.weekSaid), line: k.days.length ? `${upper(daysLine(days))}${days.length < 6 ? `, with ${7 - days.length} days to rest` : ''}.` : `${upper(daysLine(days))}, until you choose.`, topic: 'week' },
    time: { said: null, line: k.minutes ? `${minutes} minutes, because that’s what you can spare.` : 'About 20 minutes, until you choose.', topic: 'week' },
    sit: stand && stand.can !== 'fine' ? { said: words(stand.said), line: 'Each set takes less than a minute on your feet, and you can sit down between sets.', topic: 'moves' } : null,
    pace: { said: null, line: age !== null && older ? `At ${Math.round(age)}, a longer warm-up and a minute and a half between sets.` : age === null ? 'The longer warm-up and rests, to be on the safe side.' : 'A warm-up first, and rest between sets.', topic: 'numbers' },
    sessions: days.map((day, i) => ({ day, workout: split && i % 2 ? 'second' : 'first', easy: days.length > 5 && i >= days.length - 2 })), hold: needsClearing(k) ? 'clear' : onHold(k) ? 'check' : null,
  };
}
const BALANCE: Readonly<Record<Pattern, string>> = { legs: 'Your legs are the biggest muscles you have.', hips: 'Strong hips help you stand tall, climb and lift.', push: 'For pushing doors, and yourself up.', pull: 'It balances the pushing and helps you stand tall.', shoulders: 'For reaching and lifting.', steady: 'For stairs, hills and steady feet.', middle: 'It steadies everything else.', carry: 'For your grip and your posture.' };
/** Kinds of movement that wait while a sore place is new, severe or getting worse. */
const PATTERNS_FOR: Readonly<Record<CareArea, readonly Pattern[]>> = {
  knees: ['legs', 'steady', 'carry'], back: ['hips', 'carry', 'legs', 'pull'], shoulders: ['push', 'pull', 'shoulders', 'carry'], hips: ['legs', 'hips', 'carry', 'middle'], wrists: ['push', 'pull', 'shoulders', 'carry'], neck: ['push', 'pull', 'shoulders', 'carry'], ankles: ['steady', 'carry', 'legs'], balance: [], other: ['legs', 'hips', 'push', 'pull', 'steady', 'carry', 'middle', 'shoulders'],
};
/** "You said “…”", or the reason alone when they only answered yes or no. */
export const becauseLine = (b: Because) => (b.said ? `You said ${quote(b.said)}. ${b.line}` : b.line);
export const movesLine = (p: Plan) => list(p.moves.map((m) => lower(m.name)));
