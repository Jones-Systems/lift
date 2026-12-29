// Know your starting point: the questions, the three check-ins and the rules that turn them into a first plan.
// Pure data and functions. Nothing here is stored or sent, and no reading is ever turned into a score, an age or a pass.
import type { PersonMove } from './body/contract';
import type { FactId } from './facts';
import type { LookId, ToneId } from './settings';

/* ---------------- screens ---------------- */

export const SCREENS = [
  { id: 'welcome', part: 'Welcome', tone: 'deep' },
  { id: 'aim', part: 'You', tone: 'paper' },
  { id: 'experience', part: 'You', tone: 'paper' },
  { id: 'expect', part: 'You', tone: 'mist' },
  { id: 'place', part: 'Your week', tone: 'paper' },
  { id: 'week', part: 'Your week', tone: 'sand' },
  { id: 'rules', part: 'Your week', tone: 'mist' },
  { id: 'care', part: 'Taking care', tone: 'paper' },
  { id: 'checks', part: 'Check-ins', tone: 'deep' },
  { id: 'start', part: 'Your starting point', tone: 'sand' },
  { id: 'weight', part: 'One optional detail', tone: 'paper' },
  { id: 'plan', part: 'Your first plan', tone: 'paper' },
  { id: 'keep', part: 'Keeping it', tone: 'mist' },
  { id: 'ready', part: 'First workout', tone: 'deep' },
] as const satisfies readonly { id: string; part: string; tone: ToneId }[];
export type ScreenId = (typeof SCREENS)[number]['id'];
export const SCREEN_IDS: readonly ScreenId[] = SCREENS.map((s) => s.id);

/* ---------------- answers ---------------- */

export type Aim = 'ease' | 'steady' | 'strong' | 'active' | 'return';
export type Experience = 'new' | 'some' | 'regular';
export type Place = 'home' | 'gym' | 'both';
export type Kit = 'chair' | 'counter' | 'dumbbells' | 'bands';
export type Area = 'knees' | 'hips' | 'back' | 'shoulders' | 'wrists' | 'dizzy';
export type Asked = 'no' | 'yes' | 'unsure';
export type Minutes = 15 | 25 | 40;
export type Day = 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun';
export const DAYS: readonly { id: Day; short: string; name: string }[] = [
  { id: 'mon', short: 'Mon', name: 'Monday' }, { id: 'tue', short: 'Tue', name: 'Tuesday' }, { id: 'wed', short: 'Wed', name: 'Wednesday' }, { id: 'thu', short: 'Thu', name: 'Thursday' },
  { id: 'fri', short: 'Fri', name: 'Friday' }, { id: 'sat', short: 'Sat', name: 'Saturday' }, { id: 'sun', short: 'Sun', name: 'Sunday' },
];

export type CheckId = 'rise' | 'balance' | 'reach';
export type Feel = 'light' | 'some' | 'hard';
/** `value`: rises in 30 seconds, seconds on one leg, or a reach level 0 to 3. `recall`: an answer given from memory. */
export type Reading = Readonly<{ how: 'now' | 'memory'; value: number; easier: boolean; feel: Feel | null }>;

export type Answers = Readonly<{
  look: LookId;
  aim: Aim | null;
  experience: Experience | null;
  place: Place | null;
  kit: readonly Kit[];
  days: readonly Day[];
  minutes: Minutes;
  areas: readonly Area[]; areasNone: boolean;
  /** Is any of it new, severe or getting worse. */ worse: Asked | null;
  /** Heart, metabolic or kidney condition, or told to limit activity. */ condition: Asked | null;
  checks: Readonly<Partial<Record<CheckId, Reading | 'skipped'>>>;
  compareWeeks: 0 | 4 | 8 | 12;
  weight: number | null; unit: 'lb' | 'kg';
  swaps: Readonly<Record<string, number>>;
  keep: 'phone' | 'account' | null; healthConsent: boolean; reminders: boolean;
}>;

export const EMPTY: Answers = {
  look: 'standard', aim: null, experience: null, place: null, kit: ['chair', 'counter'], days: ['tue', 'fri'], minutes: 25, areas: [], areasNone: false, worse: null, condition: null,
  checks: {}, compareWeeks: 8, weight: null, unit: 'lb', swaps: {}, keep: null, healthConsent: false, reminders: false,
};
/** What a reviewer sees when a later screen is opened directly. */
export const SAMPLE: Answers = {
  ...EMPTY, aim: 'ease', experience: 'some', place: 'home', kit: ['chair', 'counter', 'dumbbells'], areas: ['knees'], worse: 'no', condition: 'no',
  checks: { rise: { how: 'now', value: 11, easier: false, feel: 'some' }, balance: { how: 'now', value: 18, easier: false, feel: 'some' }, reach: { how: 'memory', value: 2, easier: false, feel: null } },
};

export type Reply = Readonly<{ /** Why Form suits this answer. */ why: string; /** What an ordinary day could look like. */ life?: string; fact?: FactId }>;
export type Choice<T extends string> = Readonly<{ id: T; title: string; reply: Reply }>;

export const AIMS: readonly Choice<Aim>[] = [
  { id: 'ease', title: 'Everyday things with less effort', reply: { why: 'Form trains the movements a day is made of: rising, carrying, reaching and stepping up.', life: 'A low sofa, a full shopping bag, a second flight of stairs: things you do without planning for them.', fact: 'overview' } },
  { id: 'steady', title: 'Steadier on my feet', reply: { why: 'Every session keeps a few minutes for standing on one leg, beside something solid.', life: 'Putting on a sock while standing, or crossing wet grass without looking for a hand.', fact: 'overview' } },
  { id: 'strong', title: 'Stronger, with more muscle', reply: { why: 'Form raises weight or repetitions in small steps, and only after a set has felt comfortable.', life: 'The suitcase goes in the overhead locker, and you don’t think about it beforehand.', fact: 'over50' } },
  { id: 'active', title: 'Keep doing what I love', reply: { why: 'Two short strength sessions sit beside walking, swimming, gardening or golf. They don’t replace them.', life: 'The long walk on Sunday, and legs that are ready for Monday.', fact: 'mobility' } },
  { id: 'return', title: 'Come back after time away', reply: { why: 'Form starts below what you remember and lets you catch up at your own pace.', life: 'A few familiar movements, twice a week, that begin to feel like yours again.', fact: 'pause' } },
];

export const EXPERIENCES: readonly Choice<Experience>[] = [
  { id: 'new', title: 'I’m new to it', reply: { why: 'Each movement is shown first, with no weight. You’ll do two sets of each, not three.', fact: 'over50' } },
  { id: 'some', title: 'Some, on and off', reply: { why: 'You’ll recognize most movements. The first two weeks stay lighter than you remember.', fact: 'pause' } },
  { id: 'regular', title: 'Most weeks', reply: { why: 'You’ll do three sets and can adjust the weights in your first session.', fact: 'shortOfFailure' } },
];

export const PLACES: readonly { id: Place; title: string }[] = [{ id: 'home', title: 'At home' }, { id: 'gym', title: 'At a gym' }, { id: 'both', title: 'Some of each' }];
export const KITS: readonly { id: Kit; title: string }[] = [
  { id: 'chair', title: 'A firm chair' }, { id: 'counter', title: 'A kitchen counter' }, { id: 'dumbbells', title: 'Dumbbells' }, { id: 'bands', title: 'Bands' },
];
export const AREAS: readonly { id: Area; title: string; noun: string; change: string }[] = [
  { id: 'knees', title: 'Knees', noun: 'knees', change: 'Rising starts from a higher seat, so your knees bend less.' },
  { id: 'hips', title: 'Hips', noun: 'hips', change: 'The hip hinge stays short until it feels easy.' },
  { id: 'back', title: 'Lower back', noun: 'lower back', change: 'The hinge is done without weight, hands on your thighs.' },
  { id: 'shoulders', title: 'Shoulders', noun: 'shoulders', change: 'Pressing stays at chest height, with nothing overhead.' },
  { id: 'wrists', title: 'Hands or wrists', noun: 'hands or wrists', change: 'You press with your hands round the counter’s edge, so your wrists bend less.' },
  { id: 'dizzy', title: 'Dizziness or falls', noun: 'balance', change: 'Balance is done with both hands on the counter, and the timed check-in is left out.' },
];

export const list = (words: readonly string[]): string => (words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}`);

/* ---------------- what usually comes first ---------------- */

export type Stage = Readonly<{ id: string; when: string; title: string; feel: string; life: string; fact: FactId; /** A range from the study, drawn to scale. */ span?: { scale: number; from: number; to: number; low: string; high: string; typical?: { at: number; text: string }; says: string; title: string } }>;
export const STAGES: readonly Stage[] = [
  { id: 'first', when: 'First session', title: 'Easier than you may expect', feel: 'You stop each set with something left. Some soreness over the next days is common, and lighter work is fine meanwhile.', life: 'You know the movements, and the stairs may remind you that you did them.', fact: 'harm' },
  { id: 'weeks', when: 'First weeks', title: 'The movements become yours', feel: 'Form keeps these weeks light and works on skill first: slower, smoother, less to think about. A missed week is fine. You pick up near where you were.', life: 'You get up from the table and notice that you didn’t reach for it.', fact: 'habit',
    span: { title: 'Days until a new habit settled', scale: 260, from: 18, to: 254, low: '18', high: '254 days', typical: { at: 60, text: 'often about two months' }, says: 'New habits settled after anywhere from 18 to 254 days, often about two months.' } },
  { id: 'months', when: 'Three months', title: 'Strength you can compare', feel: 'Several studies measure again around now. On the same program some people change a lot and some very little.', life: 'You repeat a check-in and see your own two marks, side by side.', fact: 'range',
    span: { title: 'Strength gained by 585 people on one 12-week program', scale: 250, from: 0, to: 250, low: '0%', high: '250%', says: 'Strength gains ranged from 0% to 250% among 585 people on the same 12-week program.' } },
  { id: 'year', when: 'A year', title: 'A part of the week', feel: 'In one large set of gym records, people who trained once a week were clearly stronger after a year. By now it is mostly about keeping it pleasant.', life: 'Tuesday has its half hour, like the news or the market.', fact: 'weekly',
    span: { title: 'Strength gained in a first year, one session a week', scale: 100, from: 30, to: 50, low: '30%', high: '50%', says: 'Roughly 30 to 50% more strength in the first year, in gym records of 14,690 adults.' } },
];

/* ---------------- how a study becomes a choice ---------------- */

export type Rule = Readonly<{ id: string; title: string; fact: FactId; /** What the study made Form do. */ choice: (a: Answers) => string }>;
const DAY_NAME = (d: Day) => DAYS.find((x) => x.id === d)!.name;
export const RULES: readonly Rule[] = [
  { id: 'twice', title: 'How often', fact: 'twice', choice: (a) => (a.days.length >= 2 ? `Each of your ${a.days.length} days works legs, pushing and pulling, so every major muscle group comes up at least twice a week.` : `You chose one day, ${a.days.map(DAY_NAME).join('')}. It works legs, pushing and pulling. A second day is there when you want it.`) },
  { id: 'short', title: 'How hard', fact: 'shortOfFailure', choice: () => 'Your sets end while you could still do one or two more. If a set feels like the limit, the next one gets lighter.' },
  { id: 'yours', title: 'Whose pace', fact: 'range', choice: () => 'People differ so much on one program that an average says little about you. Form compares you only with your own earlier marks.' },
  { id: 'enjoy', title: 'Which moves', fact: 'enjoyment', choice: () => 'Any movement you don’t care for can be swapped for another that trains the same muscles.' },
];
export const NOT_KNOWN: readonly string[] = [
  'Form can’t see your health history, and it can’t tell why something hurts.',
  'It doesn’t diagnose or treat anything, and it doesn’t replace a clinician.',
  'It can’t say how quickly you’ll change. Nobody can.',
  'Where research gives no answer, such as how many repetitions to begin with, Form makes a careful choice and says so.',
];

/* ---------------- check-ins ---------------- */

export const REACH_LEVELS = [
  { title: 'Below my shoulders', short: 'Lower', at: 0.32, plain: 'below the shoulders' },
  { title: 'Shoulder height', short: 'Shoulder height', at: 0.5, plain: 'at shoulder height' },
  { title: 'Above my eyes', short: 'Above my eyes', at: 0.76, plain: 'above your eyes' },
  { title: 'Beside my ears', short: 'Beside my ears', at: 1, plain: 'beside your ears' },
] as const;
export const RISE_MEMORY = [
  { value: 4, easier: true, title: 'I push up with my hands', plain: 'with your hands' },
  { value: 8, easier: false, title: 'Without hands, with some effort', plain: 'without hands, with some effort' },
  { value: 12, easier: false, title: 'Without hands, comfortably', plain: 'without hands, comfortably' },
] as const;
export const BALANCE_MEMORY = [
  { value: 3, easier: true, title: 'I hold on to something', plain: 'holding on' },
  { value: 8, easier: false, title: 'For a moment, like putting on a sock', plain: 'for a moment' },
  { value: 20, easier: false, title: 'For a good while', plain: 'for a good while' },
] as const;

export type Check = Readonly<{
  id: CheckId; name: string; ask: string; /** What it takes. */ takes: string; move: PersonMove;
  how: string; safe: readonly string[]; easier: { off: string; on: string; note: string }; memory: string; tells: string;
}>;
export const CHECKS: readonly Check[] = [
  {
    id: 'rise', name: 'Rising from a chair', ask: 'How many times can you stand up in 30 seconds?', takes: '30 seconds, one firm chair', move: 'rise',
    how: 'Sit toward the front, feet flat. Stand fully up, then sit down with control. Go at a pace you could keep.',
    safe: ['Chair against a wall, no wheels.', 'Shoes on, or bare feet. No socks.', 'Stop whenever you like. Any number is a starting point.'],
    easier: { off: 'Arms free', on: 'Hands on the chair', note: 'Push up with your hands. Next time you compare with the same version.' },
    memory: 'Lately, how do you get up from a dining chair?', tells: 'It sets how many rises your first set asks for, and how high the seat is.',
  },
  {
    id: 'balance', name: 'Standing on one leg', ask: 'How long is it comfortable to stand on one leg?', takes: 'Up to 30 seconds, beside a counter', move: 'balance',
    how: 'Stand tall beside the counter. Lift one foot a little behind you. Put it down whenever you want to.',
    safe: ['Stay within reach of a counter, not a chair on wheels.', 'Clear the floor around you.', 'If you’ve fallen lately or feel dizzy, answer from memory instead.'],
    easier: { off: 'Hand nearby', on: 'Fingertips on it', note: 'Rest your fingertips on the counter the whole time.' },
    memory: 'Lately, how long can you stand on one leg?', tells: 'It sets how long each balance hold lasts, and whether you hold on.',
  },
  {
    id: 'reach', name: 'Raising both arms', ask: 'How high do your arms go comfortably?', takes: 'A few seconds, no equipment', move: 'reach',
    how: 'Stand or sit tall. Raise both arms in front of you as high as is comfortable, then slide to the height that matches.',
    safe: ['Move slowly, and stop before anything hurts.', 'Sitting down is fine.', 'No need to stretch further than feels natural.'],
    easier: { off: 'Standing', on: 'Seated', note: 'Sit tall, both feet on the floor.' },
    memory: 'When you reach for a high shelf, how high do your arms go?', tells: 'It decides whether you press overhead or at chest height.',
  },
];
export const checkOf = (id: CheckId): Check => CHECKS.find((c) => c.id === id)!;
export const isReading = (r: Reading | 'skipped' | undefined): r is Reading => !!r && r !== 'skipped';

/** Health answers that make Form hold back the timed check-ins and suggest a conversation first. */
export const checkFirst = (a: Answers): boolean => a.condition === 'yes' || a.condition === 'unsure' || a.worse === 'yes' || a.worse === 'unsure';
/** Whether a timed version is offered. A check-in can always be answered from memory or skipped. */
export const canTry = (id: CheckId, a: Answers): boolean => !checkFirst(a) && !(id === 'balance' && a.areas.includes('dizzy'));

/** A reading in words. It never says whether that is good. */
export function readingText(id: CheckId, r: Reading): { value: string; unit: string; detail: string } {
  if (id === 'reach') return { value: REACH_LEVELS[r.value].title, unit: '', detail: r.how === 'memory' ? 'From memory' : r.easier ? 'Seated' : 'Standing' };
  const options = id === 'rise' ? RISE_MEMORY : BALANCE_MEMORY;
  if (r.how === 'memory') return { value: options.find((o) => o.value === r.value)?.title ?? '', unit: '', detail: 'From memory' };
  if (id === 'rise') return { value: String(r.value), unit: r.value === 1 ? 'rise in 30 seconds' : 'rises in 30 seconds', detail: r.easier ? 'Hands on the chair' : 'Arms free' };
  return { value: String(r.value), unit: r.value === 1 ? 'second on one leg' : 'seconds on one leg', detail: r.easier ? 'Fingertips on the counter' : 'Hand near the counter' };
}

/** What this reading changes in the plan, in one sentence. */
export function readingChange(id: CheckId, r: Reading): string {
  if (id === 'rise' && r.value === 0) return 'Your plan starts from a higher seat, with your hands to help.';
  if (id === 'rise' && r.value > 24) return `Your first set asks for ${riseReps(r)} rises, well short of what you counted.`;
  if (id === 'rise') return `Your first set asks for ${riseReps(r)} ${riseReps(r) === 1 ? 'rise' : 'rises'}${r.easier ? ', with your hands to help' : ''}: about half, so you finish well before you tire.`;
  if (id === 'balance') return `Each balance hold lasts ${holdSeconds(r)} seconds${r.easier ? ', with your fingertips on the counter' : ', with the counter in reach'}.`;
  return r.value >= 2 ? 'Your plan includes an overhead press, starting very light.' : 'Your plan presses at chest height and leaves overhead work out for now.';
}
/** A mark that felt like hard work sets a gentler beginning. */
const gentle = (r: Reading): number => (r.feel === 'hard' ? r.value * 0.8 : r.value);
export const riseReps = (r: Reading): number => Math.min(12, Math.max(1, Math.round(gentle(r) / 2)));
export const holdSeconds = (r: Reading): number => Math.min(20, Math.max(2, Math.round((gentle(r) * 2) / 3)));

/* ---------------- the first plan ---------------- */

export type WorkSet = Readonly<{ amount: number; unit: 'reps' | 'sec'; /** Null means bodyweight. */ load: number | null }>;
export type Move = Readonly<{
  id: string; name: string; figure: PersonMove; easier: boolean; sets: readonly WorkSet[]; each?: string;
  /** Why it is in the plan, and which answer decided how it looks. */ why: string; from: string; fact: FactId | null; cues: readonly string[]; options: number;
}>;

type Draft = Omit<Move, 'options' | 'sets'> & { amount: number; unit?: 'sec'; load?: number | null };
const same = (count: number, d: Draft): WorkSet[] => Array.from({ length: count }, (_, i) => ({
  // The first set of a loaded movement is lighter; the last bodyweight set asks for a little less.
  amount: d.unit === 'sec' || d.load ? d.amount : Math.max(1, i === count - 1 && count > 2 ? d.amount - 1 : d.amount),
  unit: d.unit ?? 'reps', load: d.load ? Math.max(1, d.load - (i === 0 ? 2 : 0)) : null,
}));

export function buildPlan(a: Answers): Move[] {
  const sets = a.experience === 'regular' && a.minutes > 15 ? 3 : 2, bells = a.kit.includes('dumbbells') || a.place === 'gym' || a.place === 'both', bands = a.kit.includes('bands');
  const rise = a.checks.rise, balance = a.checks.balance, reach = a.checks.reach, has = (x: Area) => a.areas.includes(x);
  const pounds = a.experience === 'regular' ? 15 : a.experience === 'some' ? 8 : 5;
  const reps = isReading(rise) ? riseReps(rise) : 6, hands = isReading(rise) && (rise.easier || rise.value === 0), high = has('knees');
  const hold = isReading(balance) ? holdSeconds(balance) : 8, tips = has('dizzy') || (isReading(balance) && balance.easier);
  const overhead = !has('shoulders') && isReading(reach) && reach.value >= 2;
  const catalog: { minutes: Minutes; options: Draft[] }[] = [
    { minutes: 15, options: [
      { id: 'rise', name: hands ? 'Sit to stand, with hands' : high ? 'Sit to stand, higher seat' : 'Sit to stand', figure: 'rise', easier: hands, amount: reps, fact: 'overview',
        why: high ? 'It trains the legs for chairs and stairs. A cushion raises the seat, so your knees bend less.' : 'It trains the legs for chairs, stairs and getting out of the car.',
        from: isReading(rise) ? (rise.how === 'now' ? `You counted ${rise.value} ${rise.value === 1 ? 'rise' : 'rises'}, and a first set stays well below that` : 'From what you remember about getting up') : 'You skipped this check-in, so it starts with six. Change it any time', cues: ['Feet flat, a little behind your knees', 'Lean forward, then stand', 'Sit down slowly, all the way'] },
      { id: 'heel', name: 'Heel raise at the counter', figure: 'heel', easier: true, amount: 8, fact: 'overview', why: 'It trains the calves, which push you up every stair.', from: 'Swapped in by you', cues: ['Fingertips on the counter', 'Rise slowly onto your toes', 'Lower for longer than you rise'] },
    ] },
    { minutes: 15, options: [
      { id: 'press', name: has('wrists') ? 'Counter press, hands on the edge' : 'Counter press', figure: 'press', easier: false, amount: 8, fact: 'twice', why: 'It trains the chest and arms, without getting down to the floor.', from: has('wrists') ? 'Adjusted for your wrists' : a.kit.includes('counter') ? 'You have a counter' : 'Any solid surface at hip height works', cues: ['Hands under your shoulders', 'Body in one line', 'Chest toward the edge, then press away'] },
      { id: 'wall', name: 'Wall press', figure: 'press', easier: true, amount: 10, fact: 'twice', why: 'The same muscles with less weight on your hands.', from: 'Swapped in by you', cues: ['Stand an arm’s length away', 'Bend your elbows slowly', 'Press until your arms are straight'] },
    ] },
    { minutes: 15, options: [
      { id: 'row', name: bells ? 'Dumbbell row' : bands ? 'Band row' : 'Elbows back, no weight', figure: 'row', easier: false, amount: 8, load: bells ? pounds : null, fact: 'twice', why: 'It trains the back: the muscles that lift a bag and hold you upright.', from: bells ? (a.kit.includes('dumbbells') ? 'You have dumbbells' : 'Your gym has dumbbells') : bands ? 'You have a band' : 'No weights needed yet', cues: ['Lean from the hips, back long', 'Draw your elbows toward your back pockets', 'Lower without dropping'] },
      { id: 'curl', name: bells ? 'Dumbbell curl' : 'Curl, no weight', figure: 'curl', easier: false, amount: 10, load: bells ? pounds : null, fact: 'twice', why: 'It trains the arms for lifting and carrying close to you.', from: 'Swapped in by you', cues: ['Elbows stay by your sides', 'Lift without swinging', 'Lower slowly'] },
    ] },
    { minutes: 15, options: [
      { id: 'balance', name: tips ? 'One-leg stand, holding on' : 'One-leg stand', figure: 'balance', easier: tips, amount: hold, unit: 'sec', each: 'each side', fact: 'overview', why: 'It trains balance, a little at a time, always beside something solid.', from: has('dizzy') ? 'With both hands on the counter, because of dizziness or falls' : isReading(balance) ? (balance.how === 'now' ? `You held ${balance.value} seconds, and holds stay below that` : 'From what you remember') : 'You skipped this check-in, so holds start short', cues: ['Counter within reach', 'Stand tall, eyes ahead', 'Put your foot down whenever you like'] },
      { id: 'heel2', name: 'Heel raise at the counter', figure: 'heel', easier: true, amount: 8, fact: 'overview', why: 'Both feet stay down, and your calves and balance still work.', from: 'Swapped in by you', cues: ['Fingertips on the counter', 'Rise slowly onto your toes', 'Lower for longer than you rise'] },
    ] },
    { minutes: 25, options: [
      { id: 'hinge', name: has('back') || has('hips') ? 'Short hip hinge' : bells && a.experience !== 'new' ? 'Hip hinge with dumbbells' : 'Hip hinge', figure: 'hinge', easier: false, amount: 8, load: bells && a.experience !== 'new' && !has('back') ? pounds : null, fact: 'motion', why: 'It teaches you to pick things up with your hips instead of your back.', from: has('back') ? 'No weight, because of your lower back' : has('hips') ? 'A shorter bend, because of your hips' : 'Your session has room for five movements', cues: ['Soft knees, long back', 'Send your hips back', 'Stand up by pushing the floor away'] },
      { id: 'heel3', name: 'Heel raise at the counter', figure: 'heel', easier: true, amount: 8, fact: 'overview', why: 'It trains the lower legs, with nothing bending at the hip.', from: 'Swapped in by you', cues: ['Fingertips on the counter', 'Rise slowly onto your toes', 'Lower for longer than you rise'] },
    ] },
    { minutes: 40, options: [
      { id: 'reach', name: overhead ? (bells ? 'Light overhead press' : 'Overhead reach') : 'Arm raise to chest height', figure: 'reach', easier: false, amount: 8, load: overhead && bells ? Math.max(3, pounds - 5) : null, fact: 'motion', why: overhead ? 'It trains the shoulders for shelves and overhead lockers.' : 'It keeps the shoulders moving in the range that is comfortable now.', from: isReading(reach) ? `Your arms go ${REACH_LEVELS[reach.value].plain} today` : 'You skipped this check-in, so it stays at chest height', cues: ['Ribs down, legs still', 'Raise only as far as is comfortable', 'Lower slowly'] },
      { id: 'curl2', name: bells ? 'Dumbbell curl' : 'Curl, no weight', figure: 'curl', easier: false, amount: 10, load: bells ? pounds : null, fact: 'twice', why: 'It trains the arms and leaves the shoulders alone.', from: 'Swapped in by you', cues: ['Elbows stay by your sides', 'Lift without swinging', 'Lower slowly'] },
    ] },
    { minutes: 40, options: [
      { id: 'carry', name: bells ? 'Carry two dumbbells' : 'Slow march', figure: 'carry', easier: false, amount: 30, unit: 'sec', load: bells ? pounds : null, fact: 'overview', why: 'It is the shopping, practiced: grip, posture and steady steps.', from: 'Your session has room for seven movements', cues: ['Stand tall between the weights', 'Short, quiet steps', 'Set them down before your grip tires'] },
      { id: 'heel4', name: 'Heel raise at the counter', figure: 'heel', easier: true, amount: 8, fact: 'overview', why: 'It trains the calves, which push you up every stair.', from: 'Swapped in by you', cues: ['Fingertips on the counter', 'Rise slowly onto your toes', 'Lower for longer than you rise'] },
    ] },
  ];
  return catalog.filter((slot) => slot.minutes <= a.minutes).map(({ options }) => {
    const first = options[0], pick = options[(a.swaps[first.id] ?? 0) % options.length];
    const { amount, unit, load, ...rest } = pick;
    return { ...rest, id: first.id, options: options.length, sets: same(sets, pick) };
  });
}

const KG = 0.45359237;
export function loadText(load: number | null, unit: Answers['unit']): string {
  if (load === null) return 'bodyweight';
  return unit === 'lb' ? `${load} lb` : `${Math.max(1, Math.round(load * KG))} kg`;
}
export function setText(set: WorkSet, unit: Answers['unit']): string {
  return `${set.amount} ${set.unit === 'sec' ? 'sec' : set.amount === 1 ? 'rep' : 'reps'} · ${loadText(set.load, unit)}`;
}
/** A short line for a closed row: "2 sets · 6 reps · bodyweight". */
export function moveText(move: Move, unit: Answers['unit']): string {
  const amounts = [...new Set(move.sets.map((s) => s.amount))].sort((x, y) => x - y), last = move.sets[move.sets.length - 1];
  const range = amounts.length > 1 ? `${amounts[0]} to ${amounts[amounts.length - 1]}` : String(amounts[0]);
  return `${move.sets.length} sets · ${range} ${last.unit === 'sec' ? 'sec' : 'reps'}${move.each ? ` ${move.each}` : ''} · ${loadText(last.load, unit)}`;
}

/** Whether Continue has what it needs. Sensitive questions never hold anyone back. */
export function missing(screen: ScreenId, a: Answers): string | null {
  if (screen === 'aim' && !a.aim) return 'Choose the one closest to you.';
  if (screen === 'experience' && !a.experience) return 'Choose the one closest to you.';
  if (screen === 'place' && !a.place) return 'Choose where you’ll usually train.';
  if (screen === 'week' && !a.days.length) return 'Choose at least one day.';
  return null;
}

export const toggle = <T,>(items: readonly T[], item: T): T[] => (items.includes(item) ? items.filter((x) => x !== item) : [...items, item]);
export const toggleDay = (days: readonly Day[], day: Day): Day[] => DAYS.map((d) => d.id).filter((d) => (d === day ? !days.includes(d) : days.includes(d)));

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const dateText = (d: Date): string => `${MONTHS[d.getMonth()]} ${d.getDate()}`;
export const weeksFrom = (d: Date, weeks: number): Date => new Date(d.getFullYear(), d.getMonth(), d.getDate() + weeks * 7);
/** The first training day after `today`, for "Your first workout: Friday". */
export function nextDays(days: readonly Day[], today: Date, count: number): { day: Day; date: Date }[] {
  const out: { day: Day; date: Date }[] = [];
  for (let i = 0; out.length < count && i < 60 && days.length; i += 1) { const date = new Date(today.getFullYear(), today.getMonth(), today.getDate() + i), day = DAYS[(date.getDay() + 6) % 7].id; if (days.includes(day)) out.push({ day, date }); }
  return out;
}
