// The first plan. Every exercise is chosen by rules from what someone said, and carries the words that chose it. Anything
// that needs a movement they can't do, or would rather not, is left out, and the plan shows what they get instead and why.
// Starting weights are never asked for or guessed: the first session finds them together.
import { DAY_KEYS, MOVE_WORD, avoids, daysLine, list, lower, needsClearing, onHold, quote, soreName, supported, upper, waiting, type CareArea, type DayKey, type Goal, type Known, type MoveId } from './model';

export type Pattern = 'legs' | 'hips' | 'push' | 'pull' | 'shoulders' | 'steady' | 'middle' | 'carry' | 'floor';
/** The exercises the app's 3D person can already show. */
export type FigureId = 'back-squat' | 'reverse-lunge' | 'calf-raise' | 'deadlift' | 'romanian-deadlift' | 'bench-press' | 'push-up' | 'overhead-press' | 'lateral-raise' | 'bent-over-row' | 'pull-up' | 'biceps-curl';
type Kit = 'dumbbells' | 'kettlebell' | 'bands' | 'barbell' | 'rack' | 'bench' | 'cable' | 'pullup' | 'legpress' | 'pulldown' | 'trainer' | 'machines';
type Exercise = Readonly<{
  id: string; name: string; pattern: Pattern; figure?: FigureId; how: string;
  /** Any one set of these is enough. None means it needs only a wall, a counter or a chair. */ kit?: readonly (readonly Kit[])[];
  needs?: readonly MoveId[]; /** Sore places it would load. */ loads?: readonly CareArea[]; /** Only once someone trains regularly. */ seasoned?: boolean; /** Practice for balance itself, always with something to hold. */ balance?: boolean; /** Carries weight, so it waits while a condition is unchecked. */ weighted?: boolean;
  unit?: 'reps' | 'seconds' | 'steps' | 'breaths'; seated?: boolean;
}>;

/** In order of preference within each kind: the first one that fits someone is theirs. */
const LIBRARY: readonly Exercise[] = [
  { id: 'back-squat', name: 'Back squat', pattern: 'legs', figure: 'back-squat', how: 'Bar across your upper back. Sit between your feet, then stand.', kit: [['barbell', 'rack']], needs: ['bend', 'balance', 'grip'], loads: ['knees', 'back', 'hips', 'shoulders', 'neck', 'ankles'], seasoned: true, weighted: true },
  { id: 'front-squat', name: 'Front squat', pattern: 'legs', how: 'Bar on the front of your shoulders, elbows high. Sit down between your feet.', kit: [['barbell', 'rack']], needs: ['bend', 'balance', 'grip'], loads: ['knees', 'back', 'hips', 'shoulders', 'neck', 'ankles', 'wrists'], seasoned: true, weighted: true },
  { id: 'leg-press', name: 'Leg press', pattern: 'legs', how: 'Back against the pad. Press the plate away without locking your knees.', kit: [['machines'], ['legpress']], needs: [], loads: ['knees', 'hips'], weighted: true, seated: true },
  { id: 'goblet-squat', name: 'Squat to a chair, holding a weight', pattern: 'legs', how: 'Hold the weight at your chest. Sit back to the chair, touch it, stand.', kit: [['dumbbells'], ['kettlebell']], needs: ['bend', 'grip', 'balance', 'stand'], loads: ['knees', 'back', 'hips', 'wrists', 'ankles', 'shoulders'], weighted: true },
  { id: 'sit-stand', name: 'Chair stand', pattern: 'legs', how: 'Sit near the front of a firm chair. Lean forward, stand up tall, lower slowly.', needs: ['bend'], loads: [] },
  { id: 'high-sit-stand', name: 'Chair stand from a higher seat', pattern: 'legs', how: 'Add a firm cushion, and use your hands on the chair arms as much as you like.', needs: [], loads: [] },

  { id: 'deadlift', name: 'Deadlift', pattern: 'hips', figure: 'deadlift', how: 'Bar over your feet. Push the floor away and stand tall.', kit: [['barbell']], needs: ['bend', 'grip'], loads: ['back', 'hips', 'knees', 'wrists'], seasoned: true, weighted: true },
  { id: 'rdl', name: 'Romanian deadlift', pattern: 'hips', figure: 'romanian-deadlift', how: 'Soft knees. Send your hips back, weight close to your legs, then stand.', kit: [['dumbbells'], ['barbell'], ['kettlebell']], needs: ['bend', 'grip', 'balance'], loads: ['back', 'hips', 'wrists'], weighted: true },
  { id: 'bridge', name: 'Hip lift on your back', pattern: 'hips', how: 'Lie with knees bent. Press through your heels and lift your hips.', needs: ['floor', 'lie'], loads: ['neck'] },
  { id: 'hip-back', name: 'Leg reach back, at a counter', pattern: 'hips', how: 'Both hands on the counter. Reach one leg behind you, squeeze, and set it down.', needs: ['stand'], loads: ['hips'] },
  { id: 'seat-squeeze', name: 'Seated hip squeeze', pattern: 'hips', how: 'Sit tall. Squeeze your seat muscles for five slow counts, then let go.', needs: [], loads: [], seated: true },

  { id: 'bench-press', name: 'Bench press', pattern: 'push', figure: 'bench-press', how: 'Lower the weight to your chest with control, then press.', kit: [['barbell', 'rack', 'bench'], ['dumbbells', 'bench']], needs: ['lie', 'grip'], loads: ['shoulders', 'wrists', 'neck'], weighted: true },
  { id: 'incline-press', name: 'Incline dumbbell press', pattern: 'push', how: 'Bench at a low slope. Press up and slightly together.', kit: [['dumbbells', 'bench']], needs: ['grip'], loads: ['shoulders', 'wrists', 'neck'], weighted: true, seasoned: true },
  { id: 'chest-machine', name: 'Chest press machine', pattern: 'push', how: 'Back against the pad. Press the handles away, then let them return slowly.', kit: [['machines'], ['trainer']], needs: ['grip'], loads: ['shoulders', 'wrists'], weighted: true, seated: true },
  { id: 'floor-press', name: 'Floor press', pattern: 'push', how: 'Lie with knees bent. Press the weights up; the floor stops your elbows.', kit: [['dumbbells']], needs: ['floor', 'lie', 'grip'], loads: ['shoulders', 'wrists', 'neck'], weighted: true },
  { id: 'counter-push', name: 'Push-up against a counter', pattern: 'push', how: 'Hands on a solid counter. Bring your chest in, then push away.', needs: ['stand'], loads: ['shoulders', 'wrists', 'neck'] },
  { id: 'wall-push', name: 'Push-up against a wall', pattern: 'push', how: 'Hands on the wall at chest height. Lean in only as far as feels easy.', needs: ['stand'], loads: [] },
  { id: 'chair-push', name: 'Seated press forward', pattern: 'push', how: 'Sit tall, palms together at your chest. Press them together as you reach forward.', needs: [], loads: [], seated: true },

  { id: 'pull-up', name: 'Pull-up', pattern: 'pull', figure: 'pull-up', how: 'Hang from the bar and drive your elbows down.', kit: [['pullup']], needs: ['overhead', 'grip'], loads: ['shoulders', 'wrists', 'neck'], seasoned: true },
  { id: 'bent-row', name: 'Bent-over row', pattern: 'pull', figure: 'bent-over-row', how: 'Lean forward with a long back and pull towards your belly.', kit: [['barbell']], needs: ['bend', 'grip'], loads: ['back', 'shoulders', 'wrists', 'neck'], seasoned: true, weighted: true },
  { id: 'seated-row', name: 'Seated row', pattern: 'pull', how: 'Sit tall. Pull the handle to your ribs and let it return slowly.', kit: [['machines'], ['cable'], ['trainer']], needs: ['grip'], loads: ['wrists'], weighted: true, seated: true },
  { id: 'one-arm-row', name: 'One-arm row, hand on a chair', pattern: 'pull', how: 'One hand on a sturdy chair. Pull the weight towards your pocket.', kit: [['dumbbells'], ['kettlebell']], needs: ['bend', 'grip', 'stand'], loads: ['back', 'shoulders', 'wrists', 'neck'], weighted: true },
  { id: 'band-row', name: 'Seated band row', pattern: 'pull', how: 'Sit tall with the band round something solid. Pull your elbows back.', kit: [['bands']], needs: ['grip'], loads: ['wrists'], seated: true },
  { id: 'blade-squeeze', name: 'Shoulder-blade squeeze', pattern: 'pull', how: 'Sit or stand tall, elbows bent. Draw your elbows back and hold for two counts.', needs: [], loads: [], seated: true },

  { id: 'overhead-press', name: 'Overhead press', pattern: 'shoulders', figure: 'overhead-press', how: 'Ribs down, legs still. Press overhead and lower with control.', kit: [['barbell'], ['dumbbells']], needs: ['overhead', 'grip'], loads: ['shoulders', 'neck', 'back', 'wrists'], weighted: true },
  { id: 'lateral-raise', name: 'Lateral raise', pattern: 'shoulders', figure: 'lateral-raise', how: 'Light weights. Raise them out to the sides and stop at shoulder height.', kit: [['dumbbells']], needs: ['grip'], loads: ['shoulders', 'neck', 'wrists'], weighted: true },
  { id: 'curl', name: 'Biceps curl', pattern: 'shoulders', figure: 'biceps-curl', how: 'Elbows by your sides. Lower slower than you lift.', kit: [['dumbbells'], ['barbell']], needs: ['grip'], loads: ['wrists'], weighted: true },

  { id: 'lunge', name: 'Reverse lunge', pattern: 'steady', figure: 'reverse-lunge', how: 'Step back quietly, lower with control, and drive through the front foot.', kit: [['dumbbells'], ['barbell']], needs: ['balance', 'bend', 'stand'], loads: ['knees', 'hips', 'ankles'], seasoned: true, weighted: true },
  { id: 'step-up', name: 'Step-up, hand on the rail', pattern: 'steady', how: 'Use the bottom stair and the rail. Step up, stand tall, step down slowly.', needs: ['stairs', 'stand'], balance: true, loads: ['knees', 'hips', 'ankles'] },
  { id: 'calf-raise', name: 'Calf raise', pattern: 'steady', figure: 'calf-raise', how: 'Fingertips on a counter. Rise, pause, and lower slowly.', needs: ['stand'], loads: ['ankles'] },
  { id: 'heel-raise-seated', name: 'Seated heel raise', pattern: 'steady', how: 'Sit tall with your feet flat. Lift your heels, pause, and lower.', needs: [], loads: [], seated: true },

  { id: 'press-out', name: 'Cable press-out', pattern: 'middle', how: 'Stand side-on to the cable. Press it straight out and don’t let it turn you.', kit: [['cable']], needs: ['grip', 'stand', 'balance'], loads: ['shoulders', 'back', 'wrists'], weighted: true, seasoned: true },
  { id: 'dead-bug', name: 'Lying arm and leg reach', pattern: 'middle', how: 'On your back. Reach the opposite arm and leg away while your back stays still.', needs: ['floor', 'lie'], loads: ['neck', 'hips'] },
  { id: 'march', name: 'Slow march, hands on a counter', pattern: 'middle', how: 'Stand tall. Lift one knee, pause, set it down, and change sides.', needs: ['stand'], balance: true, loads: ['hips'], unit: 'steps' },
  { id: 'seated-march', name: 'Seated march', pattern: 'middle', how: 'Sit tall, away from the chair back. Lift one knee, pause, and change sides.', needs: [], loads: [], unit: 'steps', seated: true },

  { id: 'floor-practice', name: 'Down to the floor and back up', pattern: 'floor', how: 'Hold a sofa or a sturdy chair, with a cushion under your knee. Go down one leg at a time, and come back up the same way.', needs: ['floor', 'kneel'], loads: [] },
  { id: 'carry', name: 'Carry and walk', pattern: 'carry', how: 'A weight in each hand. Walk tall with short, steady steps.', kit: [['dumbbells'], ['kettlebell']], needs: ['grip', 'balance', 'stand'], loads: ['back', 'shoulders', 'wrists', 'knees', 'hips', 'neck', 'ankles'], weighted: true, unit: 'steps' },
  { id: 'squeeze-hold', name: 'Towel squeeze', pattern: 'carry', how: 'Roll up a towel and squeeze it with both hands for five slow counts.', needs: ['grip'], loads: ['wrists'], seated: true },
];

export type Because = Readonly<{ /** Their own words, or null when they answered yes or no. */ said: string | null; /** The reason in the coach's words. */ line: string; topic: 'wants' | 'moves' | 'health' | 'experience' | 'place' | 'week' | 'numbers' }>;
export type PlanMove = Readonly<{
  id: string; name: string; pattern: Pattern; figure: FigureId | null; how: string; sets: number; amount: string; weighted: boolean;
  why: Because; /** What this replaces, when something they said ruled out the usual choice. */ instead: string | null;
}>;
export type Left = Readonly<{ what: string; why: Because }>;
export type Session = Readonly<{ day: DayKey; workout: 'first' | 'second'; easy: boolean }>;
export type Plan = Readonly<{
  title: string; days: readonly DayKey[]; dayCount: number; minutes: number; warmup: number; rest: number; moves: readonly PlanMove[]; /** With four days or more, legs and upper body take turns. */ second: readonly PlanMove[] | null; left: readonly Left[];
  week: Because; time: Because; pace: Because; /** What the plan had to do without, in plain words. */ gaps: readonly string[]; sessions: readonly Session[];
  /** No workout can be started while this is set. */ hold: 'clear' | 'check' | null;
}>;

const TITLE: Readonly<Record<Pattern, string>> = { legs: 'Squatting', hips: 'Hip work', push: 'Pushing', pull: 'Pulling', shoulders: 'Shoulder work', steady: 'Calf and step work', middle: 'Trunk work', carry: 'Carrying', floor: 'Practicing the floor' };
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
  hips: [[/\b(?:pick\w*|lift\w*|carry\w*|suitcase|shopping|garden\w*)\b/i, 'This is how you lift something from low down.']],
  push: [[/\b(?:floor|ground)\b/i, 'Your arms help push you back up.']],
  carry: [[/\b(?:carry\w*|suitcase|shopping|pick\w*|bags?)\b/i, 'This is carrying, practiced.']],
  middle: [[/\b(?:balance|stead\w*|fall\w*|own (?:house|home))\b/i, 'A moment on one leg, with something to hold close by.']],
};
const COUNT = (minutes: number) => (minutes <= 15 ? 3 : minutes <= 20 ? 4 : minutes <= 30 ? 5 : minutes <= 45 ? 6 : 7);

function kitOf(k: Known): Set<Kit> {
  const all = [...(k.places.some((p) => p !== 'gym') || !k.places.length ? k.gear ?? [] : []), ...(k.places.includes('gym') ? k.gymGear ?? ['machines', 'dumbbells'] : [])], out = new Set<Kit>();
  const MAP: Readonly<Record<string, readonly Kit[]>> = { dumbbells: ['dumbbells'], 'adjustable dumbbells': ['dumbbells'], kettlebell: ['kettlebell'], bands: ['bands'], 'barbell and plates': ['barbell'], rack: ['rack'], bench: ['bench'], 'cable machine': ['cable'], 'pull-up bar': ['pullup'], 'leg press': ['legpress'], 'lat pulldown': ['pulldown'], 'full-body trainer': ['trainer', 'cable'], machines: ['machines', 'cable'] };
  for (const g of all) for (const id of MAP[g] ?? []) out.add(id);
  return out;
}

const words = (x: string | null) => (x && x.split(' ').length > 2 ? x : null);
const told = (k: Known, id: MoveId): Because => { const l = k.limits[id], what = MOVE_WORD[id] === 'your balance' ? 'balance work' : MOVE_WORD[id]; return { said: words(l?.said ?? null), line: l?.can === 'rather' ? `You’d rather leave ${what} out.` : l?.can === 'unsure' ? `You weren’t sure about ${what}, so it waits.` : l?.can === 'hard' ? `${upper(what)} is hard for you now.` : `${upper(what)} isn’t possible for you now.`, topic: 'moves' }; };

/** What stops one exercise for this person, or null when nothing does. */
function blocked(x: Exercise, k: Known): Because | null {
  const sore = k.sore.find((s) => (s.area === 'other' ? !!x.weighted : (x.loads ?? []).includes(s.area)));
  for (const id of x.needs ?? []) {
    const l = k.limits[id]; if (avoids(id, l)) return told(k, id);
    // Needing something to hold rules out anything done with both hands full and nothing beside you.
    if (id === 'balance' && supported(id, l)) return { said: words(l!.said), line: 'So I chose something with a hand on a support.', topic: 'moves' };
    // Passed over rather than answered: the plan keeps clear instead of assuming.
    if (!l && id !== 'grip' && id !== 'stand' && id !== 'bend') return { said: null, line: `You haven’t said whether ${MOVE_WORD[id]} is all right, so I’ve kept clear of it.`, topic: 'moves' };
  }
  if (x.balance && avoids('balance', k.limits.balance)) return told(k, 'balance');
  if (sore) return { said: words(sore.said), line: `This goes easy on your ${soreName(sore)}.`, topic: 'health' };
  if (x.weighted && k.avoid.length) return { said: words(k.avoid[0]), line: 'Your doctor’s advice comes first, so no weights yet.', topic: 'health' };
  if (x.weighted && needsClearing(k)) return { said: words(k.conditions[0]?.said ?? null), line: 'No weights until your doctor or nurse has agreed.', topic: 'health' };
  return null;
}
const fits = (x: Exercise, k: Known, kit: ReadonlySet<Kit>) => (!x.seasoned || k.experience === 'regular') && (!x.kit || x.kit.some((need) => need.every((id) => kit.has(id))));
const KIT_WORD: Readonly<Record<Kit, string>> = { dumbbells: 'dumbbells', kettlebell: 'kettlebell', bands: 'bands', barbell: 'barbell', rack: 'rack', bench: 'bench', cable: 'cable machine', pullup: 'pull-up bar', legpress: 'leg press', pulldown: 'pulldown', trainer: 'home machine', machines: 'machines' };
/** "Get my squat back": the exercise they named comes first. */
const NAMED: readonly (readonly [string, RegExp])[] = [['back-squat', /\bsquat/i], ['deadlift', /\bdeadlift/i], ['bench-press', /\bbench/i], ['pull-up', /\b(?:pull|chin)-? ?ups?\b/i], ['overhead-press', /\b(?:overhead|shoulder) press\b/i]];
const LOWER: readonly Pattern[] = ['legs', 'hips', 'steady', 'middle'], UPPER: readonly Pattern[] = ['push', 'pull', 'shoulders', 'carry'];

export function makePlan(k: Known): Plan {
  const aim = k.wants.find((w) => w.goal !== 'stronger') ?? k.wants[0], goal = aim?.goal ?? 'stronger', kit = kitOf(k), minutes = k.minutes ?? 20, regular = k.experience === 'regular', age = k.age?.value ?? null, older = age !== null && age >= 60;
  const suggested: readonly DayKey[] = k.days.length ? k.days : ['tue', 'fri'], days = DAY_KEYS.filter((d) => suggested.includes(d)), split = days.length >= 4;
  const held = waiting(k), checked = held.flatMap((s) => PATTERNS_FOR[s.area]), left: Left[] = [], count = COUNT(minutes);
  const floorWish = k.wants.find((w) => /\b(?:floor|ground)\b/i.test(w.said)), seatNow = supported('stand', k.limits.stand);

  const build = (patterns: readonly Pattern[]): PlanMove[] => {
    const moves: PlanMove[] = [], used = new Set<string>(); let onFeet = 0;
    for (let pass = 0; pass < 2; pass += 1) for (const pattern of patterns) {
      if (moves.length >= count) break;
      if (checked.includes(pattern)) { if (!pass) left.push({ what: TITLE[pattern], why: { said: words(held[0].said), line: `Waiting until your ${list(held.map(soreName))} has been checked.`, topic: 'health' } }); continue; }
      const named = k.wants.flatMap((w) => NAMED.filter(([, re]) => re.test(w.said)).map(([id]) => ({ id, w })));
      const all = LIBRARY.filter((x) => x.pattern === pattern && fits(x, k, kit)), choices = [...all.filter((x) => named.some((n) => n.id === x.id)), ...all.filter((x) => !named.some((n) => n.id === x.id))];
      // Long standing is hard: half of it happens sitting down.
      const tooLong = (x: Exercise): Because | null => (seatNow && !x.seated && x.needs?.includes('stand') && onFeet >= Math.ceil(count / 2) ? { said: words(k.limits.stand!.said), line: 'So this one is done sitting down.', topic: 'moves' } : null);
      const stops = (x: Exercise) => blocked(x, k) ?? tooLong(x), pick = choices.find((x) => !used.has(x.id) && !stops(x) && (!pass || !!x.kit || !choices.some((y) => used.has(y.id) && y.kit)));
      if (!pick) { const first = choices[0]; if (first && !pass) left.push({ what: first.name, why: stops(first)! }); continue; }
      const passedOver = pass ? undefined : choices.slice(0, choices.indexOf(pick)).find((x) => stops(x)), reason = passedOver ? stops(passedOver) : null;
      const serves = (SERVES[pattern] ?? []).flatMap(([re, line]) => k.wants.filter((w) => re.test(w.said)).map((w) => ({ said: w.said, line })))[0], asked = named.find((n) => n.id === pick.id), tools = pick.kit?.find((need) => need.every((id) => kit.has(id)));
      const why: Because = pattern === 'floor' ? { said: floorWish!.said, line: k.limits.floor?.can === 'help' ? 'We practice exactly that, always with something to hold.' : 'We practice exactly that.', topic: 'wants' }
        : asked ? { said: asked.w.said, line: 'This is the one you asked for, so it comes first.', topic: 'wants' } : reason ?? (serves ? { ...serves, topic: 'wants' }
          : tools ? { said: null, line: `${BALANCE[pattern]} It uses your ${k.places.includes('gym') && k.places.length === 1 ? 'gym’s ' : ''}${list(tools.map((t) => KIT_WORD[t]))}.`, topic: 'place' }
            : { said: null, line: `${BALANCE[pattern]}${k.gear && !k.gear.length ? ' It needs no equipment.' : ''}`, topic: 'wants' });
      used.add(pick.id); if (pick.needs?.includes('stand')) onFeet += 1;
      moves.push({ id: pick.id, name: pick.name, pattern, figure: pick.figure ?? null, how: pick.how, sets: pattern === 'floor' ? 1 : regular && minutes >= 30 ? 3 : 2, amount: pattern === 'floor' ? '3 times' : pick.unit === 'steps' ? '20 steps' : goal === 'muscle' ? '10 to 12 reps' : regular ? '6 to 10 reps' : '8 to 10 reps', weighted: !!pick.weighted, why, instead: reason && passedOver ? passedOver.name : null });
    }
    return moves;
  };
  const order: readonly Pattern[] = floorWish && k.limits.floor ? [ORDER[goal][0], 'floor', ...ORDER[goal].slice(1)] : ORDER[goal];
  const moves = build(split ? [...order.filter((p) => LOWER.includes(p) || p === 'floor')] : order), second = split ? build(order.filter((p) => UPPER.includes(p))) : null;
  // What they can't do is said once more as a whole, so nobody has to check the list for it.
  const bans = (['floor', 'kneel', 'lie', 'overhead'] as const).filter((id) => avoids(id, k.limits[id]));
  const banLine: Readonly<Record<(typeof bans)[number], string>> = { floor: 'Anything on the floor', kneel: 'Kneeling exercises', lie: 'Lying on your back', overhead: 'Lifting overhead' };
  const all: Left[] = [...bans.map((id) => ({ what: banLine[id], why: told(k, id) })), ...left.filter((l, i) => left.findIndex((o) => o.what === l.what) === i && !(l.why.topic === 'moves' && bans.length))];
    const gaps = [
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
    week: { said: k.weekSaid, line: k.days.length ? `${upper(daysLine(days))}${days.length < 6 ? `, with ${7 - days.length} days to rest` : ''}.` : `${upper(daysLine(days))}, until you choose.`, topic: 'week' },
    time: { said: null, line: k.minutes ? `${minutes} minutes, because that’s what you can spare.` : 'About 20 minutes, until you choose.', topic: 'week' },
    pace: { said: null, line: age !== null && older ? `At ${Math.round(age)}, a longer warm-up and a minute and a half between sets.` : age === null ? 'The longer warm-up and rests, to be on the safe side.' : 'A warm-up first, and rest between sets.', topic: 'numbers' },
    sessions: days.map((day, i) => ({ day, workout: split && i % 2 ? 'second' : 'first', easy: days.length > 5 && i >= days.length - 2 })), hold: needsClearing(k) ? 'clear' : onHold(k) ? 'check' : null,
  };
}
const BALANCE: Readonly<Record<Pattern, string>> = { legs: 'Your legs are the biggest muscles you have.', hips: 'For lifting things safely from low down.', push: 'For pushing doors, and yourself up.', pull: 'It balances the pushing and helps you stand tall.', shoulders: 'For reaching and lifting.', steady: 'For stairs, hills and steady feet.', middle: 'It steadies everything else.', carry: 'For your grip and your posture.', floor: 'So the floor stops being somewhere to avoid.' };
/** Kinds of movement that wait while a sore place is new, severe or getting worse. */
const PATTERNS_FOR: Readonly<Record<CareArea, readonly Pattern[]>> = {
  knees: ['legs', 'steady', 'carry'], back: ['hips', 'carry', 'legs', 'pull'], shoulders: ['push', 'pull', 'shoulders', 'carry'], hips: ['legs', 'hips', 'carry', 'middle'], wrists: ['push', 'pull', 'shoulders', 'carry'], neck: ['push', 'pull', 'shoulders', 'carry'], ankles: ['steady', 'carry', 'legs'], balance: [], other: ['legs', 'hips', 'push', 'pull', 'steady', 'carry', 'middle', 'shoulders'],
};
/** "You said “…”", or the reason alone when they only answered yes or no. */
export const becauseLine = (b: Because) => (b.said ? `You said ${quote(b.said)}. ${b.line}` : b.line);
export const movesLine = (p: Plan) => list(p.moves.map((m) => lower(m.name)));
