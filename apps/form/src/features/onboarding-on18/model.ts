// The working body: the questions, what each answer lights on the body, and the rules that turn answers into a first
// plan. Pure data and functions. Nothing here is saved or sent.
import type { Group, JointId, PoseId, Shot, StageGear } from './figure/stageProps';
import type { SourceId } from './sources';

export const STEPS = [
  { id: 'welcome', name: 'Welcome', part: '' },
  { id: 'look', name: 'How it looks', part: 'You' },
  { id: 'goal', name: 'What you want', part: 'You' },
  { id: 'daily', name: 'In your day', part: 'You' },
  { id: 'experience', name: 'Experience', part: 'You' },
  { id: 'about', name: 'About you', part: 'You' },
  { id: 'ahead', name: 'What to expect', part: 'You' },
  { id: 'place', name: 'Place and equipment', part: 'Your week' },
  { id: 'week', name: 'Your week', part: 'Your week' },
  { id: 'careful', name: 'Go easy on', part: 'Your body' },
  { id: 'check', name: 'One more question', part: 'Your body' },
  { id: 'research', name: 'From study to plan', part: 'Your plan' },
  { id: 'plan', name: 'Your first plan', part: 'Your plan' },
  { id: 'keep', name: 'Keep your plan', part: 'Your plan' },
  { id: 'start', name: 'First workout', part: 'Your plan' },
] as const;
export type StepId = (typeof STEPS)[number]['id'];
/** `workout` is only ever reached through the confirmation. */
export type ScreenId = StepId | 'workout';

export type GoalId = 'stairs' | 'carry' | 'steady' | 'joints' | 'muscle' | 'return';
export type Experience = 'new' | 'returning' | 'regular';
export type AgeId = '35' | '50' | '65' | '75';
export type PlaceId = 'home' | 'gym' | 'away';
export type Tool = 'dumbbells' | 'bands' | 'barbell';
export type AreaId = JointId | 'balance' | 'other';
export type Minutes = 20 | 30 | 45;
export type Day = 0 | 1 | 2 | 3 | 4 | 5 | 6;
export type SlotId = 'squat' | 'hinge' | 'push' | 'pull' | 'press' | 'lunge' | 'calf' | 'core' | 'raise';

export type Answers = Readonly<{
  goals: readonly GoalId[]; experience: Experience | null; age: AgeId | null; units: 'lb' | 'kg'; place: PlaceId | null; tools: readonly Tool[];
  days: readonly Day[]; minutes: Minutes; areas: readonly AreaId[]; areasNone: boolean; worsening: 'no' | 'yes' | 'unsure' | null;
  /** Exercise chosen by hand for a slot, and repetitions changed by hand: `slot:set` → reps. */
  swaps: Readonly<Partial<Record<SlotId, string>>>; reps: Readonly<Record<string, number>>;
  /** Weights set by hand, in the chosen unit: `slot:set` → weight. A set without one follows the set before it. */ weights: Readonly<Record<string, number>>;
}>;
export const EMPTY: Answers = { goals: [], experience: null, age: null, units: 'lb', place: null, tools: [], days: [0, 3], minutes: 30, areas: [], areasNone: false, worsening: null, swaps: {}, reps: {}, weights: {} };
/** What a reviewer sees when a later screen is opened directly. */
export const SAMPLE: Answers = { ...EMPTY, goals: ['stairs'], experience: 'returning', age: '50', place: 'home', tools: ['dumbbells'], days: [0, 2, 4], areas: ['knee'], worsening: 'no' };

export const MAX_GOALS = 3;
export type Light = Readonly<{ main: readonly Group[]; help: readonly Group[] }>;

export const GOALS: readonly { id: GoalId; label: string; light: Light; shot: Shot; reply: string; source?: SourceId }[] = [
  { id: 'stairs', label: 'Stairs and hills', light: { main: ['quads', 'gluteMax'], help: ['calves', 'gluteMed'] }, shot: { turn: 62 },
    reply: 'Every step up is your thighs and hips lifting your whole weight. Your plan trains both from the first workout.' },
  { id: 'carry', label: 'Lifting and carrying', light: { main: ['lats', 'trapMid', 'gluteMax'], help: ['forearm', 'erectors'] }, shot: { turn: 152 },
    reply: 'A bag hangs from your hands, your upper back holds it, and your hips lift it. Your plan trains all three.' },
  { id: 'steady', label: 'Steady and independent', light: { main: ['calves', 'gluteMed'], help: ['quads', 'shin'] }, shot: { turn: 112 }, source: 'strength',
    reply: 'Balance is held by the ankles and the sides of the hips. In published reviews, strength training improved balance and walking speed.' },
  { id: 'joints', label: 'Easier on my joints', light: { main: ['quads', 'gluteMax'], help: ['erectors', 'abs', 'hams'] }, shot: { turn: 38 }, source: 'joints',
    reply: 'Guidelines for knee and hip osteoarthritis name exercise as core care. form is not a treatment. It starts light and lets you mark any area to go easy on.' },
  { id: 'muscle', label: 'Build muscle', light: { main: ['pecs', 'quads', 'lats'], help: ['biceps', 'triceps', 'abs'] }, shot: { turn: 24 },
    reply: 'Muscle grows where it is asked to work. Your plan covers every major group and adds a little when a set gets easy.' },
  { id: 'return', label: 'Get back into it', light: { main: ['quads', 'gluteMax', 'lats', 'pecs'], help: ['hams', 'deltRear'] }, shot: { turn: -34 }, source: 'pause',
    reply: 'After a break of weeks or months, strength came back quickly in studies. We start below what you remember, on purpose.' },
];
export const goalOf = (id: GoalId) => GOALS.find((g) => g.id === id)!;
export const lightOf = (goals: readonly GoalId[]): Light => {
  const main = [...new Set(goals.flatMap((g) => goalOf(g).light.main))];
  return { main, help: [...new Set(goals.flatMap((g) => goalOf(g).light.help))].filter((m) => !main.includes(m)) };
};

export type Moment = Readonly<{ id: string; label: string; goal: GoalId | null; light: Light; life: { pose: PoseId; gear?: StageGear; at: number; shot: Shot; title: string; text: string }; plan: { slot: SlotId; pose: PoseId; gear?: StageGear; shot: Shot; title: string; text: string } }>;
export const MOMENTS: readonly Moment[] = [
  { id: 'stairs', label: 'Stairs', goal: 'stairs', light: { main: ['gluteMax', 'quads'], help: ['hams', 'calves'] },
    life: { pose: 'step-back-lunge', gear: 'step', at: 0.55, shot: { turn: 80 }, title: 'On the stairs', text: 'One leg pushes your whole weight up. The front of the thigh straightens the knee while the hip drives you over the step.' },
    plan: { slot: 'hinge', pose: 'bodyweight-hinge', shot: { turn: 118 }, title: 'Why a hip exercise', text: 'It has no stairs in it, yet it trains the same hip muscles. That is why it is in a plan for someone who wants easier stairs.' } },
  { id: 'chair', label: 'Low chair', goal: 'joints', light: { main: ['quads', 'gluteMax'], help: ['adductors', 'erectors'] },
    life: { pose: 'sit-to-stand', at: 0.85, shot: { turn: 74 }, title: 'Out of a low chair', text: 'Standing up without using your hands is a squat. A low sofa or a car seat asks for the same thing.' },
    plan: { slot: 'squat', pose: 'sit-to-stand', shot: { turn: 48 }, title: 'The same thing, on purpose', text: 'You practice it from a height that suits you, then go a little lower or add weight when it feels easy.' } },
  { id: 'bags', label: 'Heavy bags', goal: 'carry', light: { main: ['gluteMax', 'hams', 'lats'], help: ['erectors', 'forearm', 'trapMid'] },
    life: { pose: 'romanian-deadlift', gear: 'dumbbells', at: 0.9, shot: { turn: 104 }, title: 'Bags from the car', text: 'The lift comes from the back of the hips. Your back holds steady and your hands hang on.' },
    plan: { slot: 'pull', pose: 'bent-over-row', gear: 'dumbbells', shot: { turn: 138 }, title: 'What gets you ready', text: 'A row trains the back and the grip while the hips hold you in place, just as they do at the car.' } },
  { id: 'shelf', label: 'High shelf', goal: null, light: { main: ['deltFront', 'deltSide'], help: ['triceps', 'trapUpper', 'abs'] },
    life: { pose: 'reach-up', at: 1, shot: { turn: 30 }, title: 'A heavy dish on a high shelf', text: 'The shoulders lift, the arms finish, and the middle of your body keeps you upright.' },
    plan: { slot: 'press', pose: 'overhead-press', gear: 'dumbbells', shot: { turn: 34 }, title: 'Practiced with less at stake', text: 'You press a weight you choose, a few times, well short of your limit. The dish asks for the same muscles.' } },
  { id: 'floor', label: 'Off the floor', goal: 'steady', light: { main: ['quads', 'gluteMax'], help: ['hams', 'gluteMed', 'calves'] },
    life: { pose: 'step-back-lunge', at: 1, shot: { turn: 70 }, title: 'Up from one knee', text: 'After gardening or playing on the floor, this is the last part of getting up: one foot flat, then push.' },
    plan: { slot: 'lunge', pose: 'step-back-lunge', shot: { turn: 52 }, title: 'The same path, both ways', text: 'You go down with control and come up again, holding a counter if you like.' } },
];

export const EXPERIENCES: readonly { id: Experience; label: string; detail: string; strength: number; reply: string; source?: SourceId }[] = [
  { id: 'new', label: 'New to it', detail: 'Or it was long ago', strength: 0.5, source: 'survey', reply: 'You are not behind: about one in four US adults meets both activity guidelines. Two sets of each movement, and the movement before the weight.' },
  { id: 'returning', label: 'On and off', detail: 'Some, not lately', strength: 0.75, reply: 'You know the feeling already. The first two weeks sit below what you remember, so nothing comes as a surprise.' },
  { id: 'regular', label: 'Most weeks', detail: 'I train regularly', strength: 1, reply: 'You start with three sets where time allows and the fuller versions of each movement. Your first session sets the weights.' },
];

export const AGES: readonly { id: AgeId; label: string; source: SourceId; reply: string }[] = [
  { id: '35', label: '35 to 49', source: 'strength', reply: 'We will show you results from adults in general. Across many reviews, training improved strength, balance and walking speed.' },
  { id: '50', label: '50 to 64', source: 'over50', reply: 'We will show you results from people 50 and over. In pooled trials, mostly supervised, they got 24 to 33% stronger.' },
  { id: '65', label: '65 to 74', source: 'over50', reply: 'We will show you results from people 50 and over. In pooled trials, mostly supervised, they got 24 to 33% stronger.' },
  { id: '75', label: '75 or over', source: 'over85', reply: 'In one supervised trial, adults over 85 gained muscle and strength as well as people of 65 to 75.' },
];

export type Period = Readonly<{ id: string; label: string; title: string; feel: string; honest: string; source?: SourceId; glow: number }>;
export const PERIODS = (age: AgeId | null): readonly Period[] => [
  { id: 'first', label: 'First days', glow: 0.22, source: 'safety', title: 'New movements, light effort', feel: 'You finish feeling you could have done more. Some soreness a day or two later is common and usually fades within days. Sharp pain is different: stop there.', honest: 'Exercise programs did not raise the risk of serious harm. Minor complaints were somewhat more common.' },
  { id: 'weeks', label: 'First weeks', glow: 0.42, source: 'habit', title: 'It starts to feel familiar', feel: 'The movements ask for less thinking. Steadier movement often comes first, and visible change takes longer. People differ here.', honest: 'New habits took 18 to 254 days to settle. Missing one day did not set people back.' },
  { id: 'months', label: 'Months', glow: 0.72, source: age === null || age === '35' ? 'vary' : 'over50', title: 'Strength you can use', feel: 'This is often where people notice bags, stairs or a stubborn jar. You may notice it sooner, later or mainly in the weights.',
    honest: age === null || age === '35' ? 'Everyone did the same 12-week program. Gains in strength ran from 0 to 250%.' : 'People 50 and over got 24 to 33% stronger, mostly with supervision. In one 12-week study, single results ran from 0 to 250%.' },
  { id: 'year', label: 'A year on', glow: 1, source: 'enjoy', title: 'Part of the week', feel: 'By now it is less about more, and more about keeping it. Swap whatever you do not like.', honest: 'Among 250 new gym members, enjoying it was the strongest sign of who would still be training a year later.' },
  { id: 'break', label: 'If you stop', glow: 0.5, source: 'pause', title: 'A missed week is fine', feel: 'You pick up where it feels right. form lowers the first session back and says so.', honest: 'After a 10-week break, people around 32 caught up with those who never stopped. Older men in another study were back in under eight weeks.' },
];

export const PLACES: readonly { id: PlaceId; label: string; tools: readonly Tool[] }[] = [
  { id: 'home', label: 'At home', tools: [] }, { id: 'gym', label: 'At a gym', tools: ['dumbbells', 'barbell', 'bands'] }, { id: 'away', label: 'Traveling', tools: [] },
];
export const TOOLS: readonly { id: Tool; label: string }[] = [{ id: 'dumbbells', label: 'Dumbbells' }, { id: 'bands', label: 'Bands' }, { id: 'barbell', label: 'Barbell' }];
export const DAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'] as const;
export const LENGTHS: readonly { id: Minutes; label: string; detail: string }[] = [{ id: 20, label: '20 min', detail: 'Four movements' }, { id: 30, label: '30 min', detail: 'Five movements' }, { id: 45, label: '45 min', detail: 'Six movements' }];

export const AREAS: readonly { id: AreaId; label: string; noun: string }[] = [
  { id: 'neck', label: 'Neck', noun: 'neck' }, { id: 'shoulder', label: 'Shoulder', noun: 'shoulder' }, { id: 'upper-back', label: 'Upper back', noun: 'upper back' },
  { id: 'lower-back', label: 'Lower back', noun: 'lower back' }, { id: 'elbow-wrist', label: 'Elbow or wrist', noun: 'elbow or wrist' }, { id: 'hip', label: 'Hip', noun: 'hip' },
  { id: 'knee', label: 'Knee', noun: 'knee' }, { id: 'ankle-foot', label: 'Ankle or foot', noun: 'ankle or foot' }, { id: 'balance', label: 'Balance', noun: 'balance' }, { id: 'other', label: 'Something else', noun: 'marked area' },
];
export const areasPhrase = (areas: readonly AreaId[]): string => {
  const nouns = AREAS.filter((a) => areas.includes(a.id)).map((a) => a.noun);
  return nouns.length < 2 ? nouns.join('') : `${nouns.slice(0, -1).join(', ')} and ${nouns[nouns.length - 1]}`;
};

const list = (names: readonly string[]) => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`);

/* ---------------- movements ---------------- */

/** How closely the figure shows the movement the person will do. It never pretends. */
export type Shown = 'exact' | 'near' | 'muscles';
export type Move = Readonly<{ id: string; slot: SlotId; name: string; pose: PoseId; shot: Shot; /** What the figure uses. */ gear?: StageGear; needs: Tool | null; shown: Shown; shownNote?: string; load: 'bodyweight' | 'light' | 'band'; light: Light; cues: readonly string[]; /** One side at a time. */ sides?: true; hold?: number; at: number; level: 1 | 2 | 3 }>;
const L = (main: Group[], help: Group[]): Light => ({ main, help });
const SQUAT = L(['quads', 'gluteMax'], ['adductors', 'erectors']), HINGE = L(['hams', 'gluteMax'], ['erectors']), PUSH = L(['pecs', 'triceps'], ['deltFront', 'abs']), PULL = L(['lats', 'trapMid'], ['biceps', 'deltRear']);
const PRESS = L(['deltFront', 'triceps'], ['deltSide', 'trapUpper']), LUNGE = L(['quads', 'gluteMax'], ['hams', 'gluteMed']), CALF = L(['calves'], []), CORE = L(['abs', 'obliques'], ['serratus', 'deltFront']), RAISE = L(['deltSide'], ['deltFront', 'trapUpper']);
export const MOVES: readonly Move[] = [
  { id: 'sit-to-stand', slot: 'squat', name: 'Sit to stand', pose: 'sit-to-stand', shot: { turn: 58 }, needs: null, shown: 'exact', load: 'bodyweight', light: SQUAT, at: 1, level: 1, cues: ['Feet under your knees, chest a little forward', 'Press the whole foot into the floor', 'Lower slowly until you touch the seat'] },
  { id: 'high-chair', slot: 'squat', name: 'Sit to stand, raised seat', pose: 'sit-to-stand', shot: { turn: 58 }, needs: null, shown: 'near', shownNote: 'Your seat is higher than the one shown, so your knees bend less.', load: 'bodyweight', light: SQUAT, at: 0.7, level: 1, cues: ['Use a firm seat with a cushion on it', 'Press the whole foot into the floor', 'Stop where it stays comfortable'] },
  { id: 'dumbbell-squat', slot: 'squat', name: 'Dumbbell squat', pose: 'back-squat', shot: { turn: 44 }, gear: 'dumbbells', needs: 'dumbbells', shown: 'exact', load: 'light', light: SQUAT, at: 0.95, level: 2, cues: ['Arms long, a dumbbell in each hand', 'Sit back between your feet', 'Whole foot stays flat'] },
  { id: 'back-squat', slot: 'squat', name: 'Back squat', pose: 'back-squat', shot: { turn: 36 }, needs: 'barbell', shown: 'exact', load: 'light', light: SQUAT, at: 0.95, level: 3, cues: ['Bar stays over the middle of the foot', 'Knees travel in line with the toes', 'Whole foot stays flat'] },
  { id: 'hip-hinge', slot: 'hinge', name: 'Hip hinge', pose: 'bodyweight-hinge', shot: { turn: 104 }, needs: null, shown: 'exact', load: 'bodyweight', light: HINGE, at: 1, level: 1, cues: ['Soft knees, then send your hips back', 'Back stays long', 'Stand up by pushing the floor away'] },
  { id: 'dumbbell-rdl', slot: 'hinge', name: 'Dumbbell deadlift', pose: 'romanian-deadlift', shot: { turn: 118 }, gear: 'dumbbells', needs: 'dumbbells', shown: 'exact', load: 'light', light: HINGE, at: 0.95, level: 2, cues: ['Weights stay close to your legs', 'Send your hips back', 'Stop when your back wants to round'] },
  { id: 'romanian-deadlift', slot: 'hinge', name: 'Romanian deadlift', pose: 'romanian-deadlift', shot: { turn: 118 }, needs: 'barbell', shown: 'exact', load: 'light', light: HINGE, at: 0.95, level: 3, cues: ['Bar stays close to your legs', 'Send your hips back', 'Stop when your back wants to round'] },
  { id: 'counter-push-up', slot: 'push', name: 'Counter push-up', pose: 'push-up', shot: { turn: 50, tilt: 10 }, gear: 'counter', needs: null, shown: 'exact', load: 'bodyweight', light: PUSH, at: 0.9, level: 1, cues: ['Hands on a counter that cannot move', 'One long line from head to heels', 'Lower slowly, press away'] },
  { id: 'push-up', slot: 'push', name: 'Push-up', pose: 'push-up', shot: { turn: 50, tilt: 10 }, needs: null, shown: 'exact', load: 'bodyweight', light: PUSH, at: 0.95, level: 3, cues: ['One long line from head to heels', 'Elbows angle back, not straight out', 'Lower slowly, press away'] },
  { id: 'bench-press', slot: 'push', name: 'Bench press', pose: 'bench-press', shot: { turn: 146, tilt: 28 }, needs: 'barbell', shown: 'exact', load: 'light', light: PUSH, at: 0.95, level: 3, cues: ['Shoulder blades back and down', 'Lower with control', 'Keep a spotter or safety bars close'] },
  { id: 'band-row', slot: 'pull', name: 'Band row', pose: 'standing-row', shot: { turn: 128 }, gear: 'band', needs: 'bands', shown: 'exact', load: 'band', light: PULL, at: 0.95, level: 1, cues: ['Fix the band at chest height to something solid', 'Pull your elbows back, close to your sides', 'Let it out slowly'] },
  { id: 'towel-row', slot: 'pull', name: 'Towel row at a door', pose: 'standing-row', shot: { turn: 128 }, gear: 'band', needs: null, shown: 'near', shownNote: 'Shown with a band on a post. You hold a towel around both door handles and lean back a little more.', load: 'bodyweight', light: PULL, at: 0.95, level: 1, cues: ['Loop a towel around both handles of a solid, open door', 'Lean back with straight arms, then pull your chest in', 'Step closer to make it easier'] },
  { id: 'dumbbell-row', slot: 'pull', name: 'Dumbbell row', pose: 'bent-over-row', shot: { turn: 134 }, gear: 'dumbbells', needs: 'dumbbells', shown: 'near', shownNote: 'The figure pulls with both arms. You pull one side at a time, with the other hand on a chair.', load: 'light', light: PULL, at: 0.95, level: 1, sides: true, cues: ['One hand on a firm chair', 'Pull toward your hip', 'Lower until the arm is long'] },
  { id: 'bent-over-row', slot: 'pull', name: 'Bent-over row', pose: 'bent-over-row', shot: { turn: 134 }, needs: 'barbell', shown: 'exact', load: 'light', light: PULL, at: 0.95, level: 3, cues: ['Hips back, back long', 'Pull toward your belly', 'Lower with control'] },
  { id: 'dumbbell-press', slot: 'press', name: 'Dumbbell press', pose: 'overhead-press', shot: { turn: 32 }, gear: 'dumbbells', needs: 'dumbbells', shown: 'exact', load: 'light', light: PRESS, at: 0.95, level: 2, cues: ['Ribs down, legs still', 'Press up and slightly back', 'Lower to your shoulders'] },
  { id: 'overhead-press', slot: 'press', name: 'Overhead press', pose: 'overhead-press', shot: { turn: 32 }, needs: 'barbell', shown: 'exact', load: 'light', light: PRESS, at: 0.95, level: 3, cues: ['Ribs down, legs still', 'Bar travels close to your face', 'Finish with your arms long'] },
  { id: 'reach-up', slot: 'press', name: 'Slow overhead reach', pose: 'reach-up', shot: { turn: 32 }, needs: null, shown: 'exact', load: 'bodyweight', light: PRESS, at: 1, level: 1, cues: ['Stand tall, ribs down', 'Reach up slowly with both arms', 'Hold a book in each hand to make it harder'] },
  { id: 'step-back-lunge', slot: 'lunge', name: 'Step-back lunge', pose: 'step-back-lunge', shot: { turn: 62 }, needs: null, shown: 'exact', load: 'bodyweight', light: LUNGE, at: 1, level: 2, sides: true, cues: ['Hold a counter if you like', 'Step back and lower straight down', 'Push through the front foot'] },
  { id: 'dumbbell-lunge', slot: 'lunge', name: 'Dumbbell lunge', pose: 'reverse-lunge', shot: { turn: 62 }, needs: 'dumbbells', shown: 'exact', load: 'light', light: LUNGE, at: 0.95, level: 3, sides: true, cues: ['Weights hang at your sides', 'Step back and lower straight down', 'Push through the front foot'] },
  { id: 'calf-raise', slot: 'calf', name: 'Calf raise', pose: 'bodyweight-calf-raise', shot: { turn: 140 }, needs: null, shown: 'exact', load: 'bodyweight', light: CALF, at: 1, level: 1, cues: ['Fingertips on a wall', 'Rise over the big toe', 'Pause at the top, lower slowly'] },
  { id: 'dumbbell-calf-raise', slot: 'calf', name: 'Dumbbell calf raise', pose: 'calf-raise', shot: { turn: 140 }, needs: 'dumbbells', shown: 'exact', load: 'light', light: CALF, at: 0.95, level: 3, cues: ['Weights hang at your sides', 'Pause at the top', 'Lower until your heels touch'] },
  { id: 'counter-plank', slot: 'core', name: 'Counter plank', pose: 'push-up', shot: { turn: 72, tilt: 8 }, gear: 'counter', needs: null, shown: 'exact', load: 'bodyweight', light: CORE, at: 0, hold: 20, level: 1, cues: ['Hands on a counter that cannot move', 'One long line from head to heels', 'Keep breathing'] },
  { id: 'high-plank', slot: 'core', name: 'Plank on your hands', pose: 'push-up', shot: { turn: 72, tilt: 8 }, needs: null, shown: 'exact', load: 'bodyweight', light: CORE, at: 0, hold: 20, level: 2, cues: ['Hands under your shoulders', 'One long line from head to heels', 'Keep breathing'] },
  { id: 'lateral-raise', slot: 'raise', name: 'Lateral raise', pose: 'lateral-raise', shot: { turn: 24 }, needs: 'dumbbells', shown: 'exact', load: 'light', light: RAISE, at: 0.95, level: 1, cues: ['Light weights are enough', 'Stop at shoulder height', 'Lower slowly'] },
];
export const moveOf = (id: string): Move => MOVES.find((m) => m.id === id)!;

/** What each part is for, in a day rather than in a gym. */
export const PURPOSE: Record<SlotId, string> = {
  squat: 'For getting out of chairs, cars and low sofas.', hinge: 'For lifting things off the floor with your hips doing the work.', push: 'For heavy doors, and for pushing yourself up from the floor or a deep chair.',
  pull: 'For carrying, opening and pulling things toward you.', press: 'For anything that lives above your shoulders.', lunge: 'For stairs, curbs and getting up from one knee.',
  calf: 'For the push in every step, and for steadiness.', core: 'For holding steady while your arms and legs work.', raise: 'For reaching out with something in your hand.',
};
const GOAL_SLOTS: Record<GoalId, readonly SlotId[]> = { stairs: ['squat', 'hinge', 'lunge', 'calf'], carry: ['hinge', 'pull', 'core'], steady: ['calf', 'lunge', 'squat', 'core'], joints: ['squat', 'hinge', 'core'], muscle: ['squat', 'push', 'pull', 'press', 'raise'], return: ['squat', 'push', 'pull', 'hinge'] };
export function reasonFor(slot: SlotId, a: Answers): string {
  const goal = a.goals.find((g) => GOAL_SLOTS[g].includes(slot));
  return goal ? `${PURPOSE[slot]} You chose “${goalOf(goal).label.toLowerCase()}”.` : PURPOSE[slot];
}

/** Slots an area loads. If something there is new or getting worse they wait until it has been looked at. */
const LOADS: Record<AreaId, readonly SlotId[]> = {
  knee: ['squat', 'lunge'], 'lower-back': ['hinge', 'pull', 'core'], shoulder: ['push', 'press', 'pull', 'raise', 'core'], 'elbow-wrist': ['push', 'press', 'pull', 'core', 'raise'],
  hip: ['squat', 'hinge', 'lunge'], 'ankle-foot': ['calf', 'lunge'], neck: ['press', 'pull', 'raise'], 'upper-back': ['pull', 'press', 'hinge'], balance: [], other: [],
};
/** The gentler versions for an area to go easy on, best first; the first one the equipment allows is used. `null` leaves the movement out for now. */
const PULLS = ['dumbbell-row', 'band-row', 'towel-row'];
const EASIER: Record<Exclude<AreaId, 'other'>, Partial<Record<SlotId, readonly string[] | null>>> = {
  knee: { squat: ['high-chair'], lunge: null }, hip: { squat: ['high-chair'], hinge: ['hip-hinge'], lunge: null },
  'lower-back': { squat: ['sit-to-stand'], hinge: ['hip-hinge'], press: ['dumbbell-press', 'reach-up'], lunge: ['step-back-lunge'], pull: PULLS, push: ['counter-push-up'], core: ['counter-plank'] },
  shoulder: { squat: ['sit-to-stand'], push: ['counter-push-up'], press: ['reach-up'], pull: PULLS, raise: null, core: ['counter-plank'] },
  'elbow-wrist': { squat: ['sit-to-stand'], hinge: ['hip-hinge'], push: ['counter-push-up'], press: ['reach-up'], pull: ['band-row', 'towel-row'], raise: null, core: ['counter-plank'], calf: ['calf-raise'], lunge: ['step-back-lunge'] },
  neck: { squat: ['sit-to-stand'], hinge: ['hip-hinge'], press: ['reach-up'], pull: PULLS, raise: null }, 'upper-back': { squat: ['sit-to-stand'], hinge: ['hip-hinge'], press: ['reach-up'], pull: PULLS },
  'ankle-foot': { squat: ['sit-to-stand'], calf: ['calf-raise'], lunge: null }, balance: { squat: ['sit-to-stand'], hinge: ['hip-hinge'], pull: ['dumbbell-row'], lunge: null, calf: ['calf-raise'], core: ['counter-plank'] },
};
/** The movements an area changes. Marking it lets go of earlier swaps there, so the gentler version is what stands. */
export const touchedBy = (area: AreaId): readonly SlotId[] => (area === 'other' ? Object.keys(PURPOSE) as SlotId[] : Object.keys(EASIER[area]) as SlotId[]);
export const swapsWithout = (swaps: Answers['swaps'], area: AreaId): Answers['swaps'] => Object.fromEntries(Object.entries(swaps).filter(([slot]) => !touchedBy(area).includes(slot as SlotId)));
/** The marked areas whose gentler versions all still stand. */
export const keptEasy = (a: Answers): readonly AreaId[] => a.areas.filter((x) => !touchedBy(x).some((slot) => a.swaps[slot]));

const ORDER: Record<'A' | 'B', readonly SlotId[]> = { A: ['squat', 'push', 'pull', 'core', 'calf', 'raise', 'hinge'], B: ['hinge', 'press', 'pull', 'lunge', 'push', 'core', 'squat', 'calf'] };
/** Four movements leave no room for a second look at the chest, so the short B presses forward instead of overhead. */
const SHORT_B: readonly SlotId[] = ['hinge', 'push', 'pull', 'lunge', 'squat', 'press', 'core', 'calf'];
export const COUNT: Record<Minutes, number> = { 20: 4, 30: 5, 45: 6 };
const LEVEL: Record<Experience, number> = { new: 1, returning: 2, regular: 3 };

/** The versions of one part that this equipment allows, gentlest first. */
export const choicesFor = (slot: SlotId, a: Answers): readonly Move[] => MOVES.filter((m) => m.slot === slot && (m.needs === null || a.tools.includes(m.needs)));
/** Picks a version: a swap by hand first, then a gentler one for an area, then the fullest one that suits the experience. */
export function versionOf(slot: SlotId, a: Answers): { move: Move | null; because?: string } {
  const options = choicesFor(slot, a), swapped = options.find((m) => m.id === a.swaps[slot]), noun = (area: AreaId) => AREAS.find((x) => x.id === area)!.noun;
  if (swapped) return { move: swapped };
  const eased = a.areas.flatMap((area) => (area === 'other' || EASIER[area][slot] === undefined ? [] : [{ area, to: EASIER[area][slot]! as readonly string[] | null }]));
  const out = eased.find((x) => x.to === null);
  if (out) return { move: null, because: `Left out for now, to go easy on your ${noun(out.area)}.` };
  const gentle = eased.flatMap((x) => { const move = x.to!.map((id) => options.find((m) => m.id === id)).find(Boolean); return move ? [{ area: x.area, move }] : []; })
    .sort((x, y) => x.move.level - y.move.level || Number(!!x.move.needs) - Number(!!y.move.needs))[0];
  if (eased.length && !gentle) {
    const helps = !a.tools.includes('dumbbells') && versionOf(slot, { ...a, tools: [...a.tools, 'dumbbells'] }).move;
    return { move: null, because: `Left out for now. With what you have, no version of it is easy on your ${noun(eased[0].area)}.${helps ? ' A pair of dumbbells brings it back.' : ''}` };
  }
  if (gentle) return { move: gentle.move, because: `Chosen to go easy on your ${noun(gentle.area)}.` };
  if (a.areas.includes('other')) { const lightest = options.filter((m) => m.id !== 'high-chair')[0]; if (lightest) return { move: lightest, because: 'The lightest version, because you marked something else.' }; }
  const level = LEVEL[a.experience ?? 'new'], fit = options.filter((m) => m.level <= level && m.id !== 'high-chair');
  // With a weight at hand the weighted version wins; otherwise the hardest version that suits the experience.
  const best = [...fit].sort((x, y) => (y.level - x.level) || (Number(!!y.needs) - Number(!!x.needs)))[0] ?? options[0];
  return { move: best ?? null, because: best ? undefined : 'Needs a dumbbell. Add one under equipment.' };
}

/** What today's work has to do with the moment the person had in mind, once the movements for it are done. */
export const PAYOFF: Record<GoalId, { slots: readonly SlotId[]; moment: string | null; says: string }> = {
  stairs: { slots: ['squat', 'hinge', 'lunge', 'calf'], moment: 'stairs', says: 'You trained the muscles that take you up the stairs.' },
  carry: { slots: ['pull', 'hinge'], moment: 'bags', says: 'You trained the muscles that lift and hold a heavy bag.' },
  steady: { slots: ['calf', 'squat', 'lunge'], moment: 'floor', says: 'You trained the muscles that hold you up when you kneel, turn or step.' },
  joints: { slots: ['squat', 'hinge'], moment: 'chair', says: 'You trained the muscles that share the load when you get out of a chair.' },
  muscle: { slots: [], moment: null, says: 'You have done the work. The days of rest are part of it.' },
  return: { slots: [], moment: null, says: 'The first one back is behind you. The next starts from here.' },
};
export const payoffOf = (a: Answers, parts: readonly Part[], log: readonly string[]) => { const g = a.goals.find((x) => !PAYOFF[x].slots.length || parts.some((p) => PAYOFF[x].slots.includes(p.slot) && p.sets.some((y) => log.includes(y.key)))); return g ? PAYOFF[g] : null; };

export type SetPlan = Readonly<{ key: string; reps: number }>;
export type Part = Readonly<{ slot: SlotId; move: Move; sets: readonly SetPlan[]; why: string; eased?: string }>;
/** The weight of one set: its own, or the one of the nearest set before it. */
export const weightOf = (p: Part, i: number, a: Answers): number | null => { for (let k = i; k >= 0; k -= 1) { const w = a.weights[p.sets[k].key]; if (w) return w; } return null; };
export const WEIGHT_STEP = { lb: 5, kg: 2 } as const;
/** The other unit, rounded to weights that exist. */
export const inUnits = (weights: Answers['weights'], to: 'lb' | 'kg'): Answers['weights'] => Object.fromEntries(Object.entries(weights).map(([k, w]) => [k, Math.max(WEIGHT_STEP[to], Math.round((to === 'kg' ? w * 0.4536 : w / 0.4536) / WEIGHT_STEP[to]) * WEIGHT_STEP[to])]));
export type Waiting = Readonly<{ slot: SlotId; name: string; why: string }>;
export type Workout = Readonly<{ id: 'A' | 'B'; name: string; parts: readonly Part[]; waiting: readonly Waiting[] }>;
export const setsOf = (a: Answers): number => (a.minutes === 20 || a.experience === 'new' ? 2 : a.experience === 'regular' || a.minutes === 45 ? 3 : 2);
/** Seconds of rest after a set. Heavier equipment, longer rest, and a little less of it in a short workout. */
export const restOf = (m: Move, a: Answers): number => { const full = m.needs === 'barbell' ? 120 : m.needs === 'dumbbells' ? 90 : 60; return a.minutes === 20 ? Math.max(60, full - 30) : full; };
/** Seconds one set takes, the rest after it included. */
const setTime = (m: Move, reps: number, a: Answers): number => (m.hold ? reps : reps * (m.sides ? 8 : 4)) + restOf(m, a);
const READY = 60;
/** What the workout really takes, to the nearest five minutes: the sets, the rests after them and a minute to get ready for each movement. */
export const minutesOf = (parts: readonly Part[], a: Answers): number => Math.max(5, Math.round(parts.reduce((n, x) => n + READY + x.sets.reduce((k, y) => k + setTime(x.move, y.reps, a), 0), 0) / 300) * 5);
/** Third sets go first when the chosen time is too short, from the last movement up, so what the person asked for keeps its sets. */
function fitTime(parts: readonly Part[], a: Answers): readonly Part[] {
  // Judged on the plan's own movements and repetitions, so nothing disappears because of a change made by hand.
  const cost = parts.map((x) => { const m = versionOf(x.slot, { ...a, swaps: {} }).move ?? x.move; return setTime(m, m.hold ?? REPS, a); }), counts = parts.map((x) => x.sets.length);
  const total = () => counts.reduce((n, c, i) => n + READY + c * cost[i], 0);
  for (let i = parts.length - 1; i >= 0 && total() > a.minutes * 60; i -= 1) if (counts[i] > 2) counts[i] = 2;
  return parts.map((x, i) => (counts[i] === x.sets.length ? x : { ...x, sets: x.sets.slice(0, counts[i]) }));
}
/** Changes a movement by hand. Repetitions, weights and what was logged stay with their set; a weight only stays with the same equipment. */
export const swapTo = (a: Answers, slot: SlotId, id: string): Partial<Answers> => { const was = versionOf(slot, a).move; return { swaps: { ...a.swaps, [slot]: id }, weights: was?.needs === moveOf(id).needs ? a.weights : Object.fromEntries(Object.entries(a.weights).filter(([k]) => !k.startsWith(`${slot}:`))) }; };
export const REPS = 10;
const PART_WORD: Record<SlotId, string> = { squat: 'legs', hinge: 'hips', push: 'pushing', pull: 'pulling', press: 'reaching', lunge: 'legs', calf: 'calves', core: 'core', raise: 'shoulders' };
export const PART_NAME: Record<SlotId, string> = { squat: 'Squats', hinge: 'Hip hinges', push: 'Push-ups and presses', pull: 'Rows', press: 'Overhead work', lunge: 'Lunges', calf: 'Calf raises', core: 'Planks', raise: 'Side raises' };

/** People who train often meet a second version of a movement in workout B, so two days in a row are not the same work. */
function otherVersion(m: Move, a: Answers): Move {
  if (a.experience !== 'regular') return m;
  return [...choicesFor(m.slot, a)].filter((x) => x.id !== m.id && x.id !== 'high-chair' && (x.needs === 'dumbbells' || x.id === 'push-up')).sort((x, y) => y.level - x.level)[0] ?? m;
}
export function workoutOf(id: 'A' | 'B', a: Answers): Workout {
  const checking = a.worsening === 'yes' || a.worsening === 'unsure', parts: Part[] = [], waiting: Waiting[] = [];
  for (const slot of id === 'B' && a.minutes === 20 ? SHORT_B : ORDER[id]) {
    if (parts.length >= COUNT[a.minutes]) break;
    const area = checking ? a.areas.find((x) => LOADS[x].includes(slot)) : undefined;
    if (area) { waiting.push({ slot, name: PART_NAME[slot], why: `Waits until your ${AREAS.find((x) => x.id === area)!.noun} has been checked.` }); continue; }
    const { move: usual, because } = versionOf(slot, a), move = id === 'B' && usual && !because && !a.swaps[slot] && ORDER.A.indexOf(slot) < COUNT[a.minutes] ? otherVersion(usual, a) : usual;
    if (!move) { if (because?.startsWith('Left')) waiting.push({ slot, name: PART_NAME[slot], why: because }); continue; }
    if (parts.some((p) => p.move.id === move.id)) continue;
    parts.push({ slot, move, why: reasonFor(slot, a), eased: because, sets: Array.from({ length: setsOf(a) }, (_, i) => ({ key: `${slot}:${i}`, reps: a.reps[`${slot}:${i}`] ?? move.hold ?? REPS })) });
  }
  const words = [...new Set(parts.map((p) => PART_WORD[p.slot]))].slice(0, 3), name = words.length ? list(words) : 'nothing yet';
  // What the person asked for comes first in the workout, while they are fresh.
  const wanted = (p: Part) => (a.goals.some((g) => GOAL_SLOTS[g].includes(p.slot)) ? 0 : 1);
  return { id, name: name[0].toUpperCase() + name.slice(1), parts: fitTime([...parts].sort((x, y) => wanted(x) - wanted(y)), a), waiting };
}
/** Workouts alternate through the chosen days, so each half of the plan comes round. */
export const workoutOn = (day: Day, a: Answers): 'A' | 'B' | null => { const i = [...a.days].sort((x, y) => x - y).indexOf(day); return i < 0 ? null : i % 2 ? 'B' : 'A'; };
export const lightOfWorkout = (w: Workout): Light => {
  const main = [...new Set(w.parts.flatMap((p) => p.move.light.main))];
  return { main, help: [...new Set(w.parts.flatMap((p) => p.move.light.help))].filter((g) => !main.includes(g)) };
};

/** What the coach can say about one movement, taken from the plan's own notes. It answers nothing it was not given. */
export function coachOn(m: Move, a: Answers): readonly { id: string; ask: string; says: string }[] {
  const name = (g: Group) => MUSCLE[g].name.toLowerCase(), options = choicesFor(m.slot, a), gentler = options.filter((x) => x.level < m.level || (x.id === 'high-chair' && m.id !== 'high-chair'))[0];
  return [
    { id: 'feel', ask: 'Where should I feel it?', says: `Mostly here: ${list([...new Set(m.light.main.map(name))])}.${m.light.help.length ? ` Helping: ${list([...new Set(m.light.help.map(name))].filter((x) => !m.light.main.map(name).includes(x)))}.` : ''} Muscles working is expected. Sharp pain, or pain that builds, is a reason to stop.` },
    { id: 'hard', ask: m.load === 'bodyweight' ? 'How hard should it be?' : 'How heavy should it be?', says: m.hold ? 'Stop while you could still hold it for about five seconds more, and keep breathing.' : `Finish each set when one or two more would still be possible. ${m.load === 'bodyweight' ? 'If you have more left than that, slow the way down.' : 'If you have more left than that, go up a little next time. If you cannot reach the number, go lighter.'}` },
    { id: 'easier', ask: 'How do I make it easier?', says: gentler ? `Change to ${gentler.name.toLowerCase()}: ${gentler.cues[0].toLowerCase()}. You can also do fewer, or move through a smaller range.` : 'Do fewer, rest longer, or move through a smaller range. Hold on to something solid whenever you like.' },
  ];
}

/** How many sets the plan really has, as words. */
const setsSaid = (a: Answers): string => { const all = (['A', 'B'] as const).flatMap((id) => workoutOf(id, a).parts.map((p) => p.sets.length)), low = Math.min(...all), high = Math.max(...all); return !all.length ? `${setsOf(a)}` : low === high ? `${low}` : `${low} or ${high}`; };
/** The time the plan takes at first, where that is less than the time chosen. */
export const timeReply = (a: Answers): string => { const ids = a.days.length > 1 ? (['A', 'B'] as const) : (['A'] as const), n = Math.max(...ids.map((id) => minutesOf(workoutOf(id, a).parts, a))); return !a.days.length || n >= a.minutes ? '' : ` You begin with fewer sets, so about ${n} minutes at first.`; };

/** The seven major groups the guideline names, and the muscles on the figure that stand for each. */
export const MAJOR: readonly { name: string; groups: readonly Group[] }[] = [
  { name: 'legs', groups: ['quads', 'hams', 'calves'] }, { name: 'hips', groups: ['gluteMax', 'gluteMed'] }, { name: 'back', groups: ['lats', 'trapMid', 'erectors'] }, { name: 'core', groups: ['abs', 'obliques'] },
  { name: 'chest', groups: ['pecs'] }, { name: 'shoulders', groups: ['deltFront', 'deltSide', 'deltRear'] }, { name: 'arms', groups: ['biceps', 'triceps', 'forearm'] },
];
/** On how many days of the week each major group works, main or helping. */
export function coverage(a: Answers): readonly { name: string; days: number }[] {
  const lights = a.days.map((d) => lightOfWorkout(workoutOf(workoutOn(d, a)!, a)));
  return MAJOR.map((m) => ({ name: m.name, days: lights.filter((l) => m.groups.some((g) => l.main.includes(g) || l.help.includes(g))).length }));
}
const TIMES = ['no days', 'one day', 'two days', 'three days', 'four days', 'five days', 'six days', 'seven days'];
export function weekReply(a: Answers): string {
  if (!a.days.length) return 'Choose at least one day. Two is what the guideline asks for.';
  const cover = coverage(a), least = Math.min(...cover.map((c) => c.days)), short = cover.filter((c) => c.days < 2).map((c) => c.name), waits = a.days.some((d) => workoutOf(workoutOn(d, a)!, a).waiting.length);
  if (a.days.length === 1) return 'One day counts. The guideline suggests two, and you can add the second whenever you like.';
  if (a.days.length > 4 && a.experience !== 'regular') return `The guideline asks for two days. ${a.days.length} is more than a first plan needs, so take one off whenever you like.`;
  if (short.length) return `Most of the body works on two days or more. Your ${list(short)} ${short.length > 1 || short[0].endsWith('s') ? 'get' : 'gets'} less, ${waits ? 'because of what is left out for now' : 'because the workouts are short'}.`;
  const apart = a.days.every((d) => !a.days.includes(((d + 1) % 7) as Day));
  return `Every major muscle group works on ${least >= a.days.length ? 'every training day' : `at least ${TIMES[least]}`}${apart ? ', with rest in between' : ''}.`;
}

/** The first movement of the plan that is another one now: the one the words name and the figure shows. */
export const changedSlot = (before: Answers, after: Answers): SlotId | null => {
  const moves = (a: Answers) => new Map([...workoutOf('A', a).parts, ...workoutOf('B', a).parts].map((p) => [p.slot, p.move.name])), was = moves(before);
  for (const [slot, name] of moves(after)) if (was.has(slot) && was.get(slot) !== name) return slot;
  return null;
};
/** What a change did to the first week, in one sentence, or null when it did nothing. */
export function planChange(before: Answers, after: Answers): string | null {
  const names = (a: Answers) => new Map([...workoutOf('A', a).parts, ...workoutOf('B', a).parts].map((p) => [p.slot, p.move.name]));
  const was = names(before), now = names(after);
  for (const [slot, name] of now) if (was.has(slot) && was.get(slot) !== name) { const more = [...now].filter(([s, n]) => was.has(s) && was.get(s) !== n).length - 1; return `${name.endsWith('raised seat') ? 'Sit to stand moves to a raised seat' : `${was.get(slot)} becomes ${name.toLowerCase()}`}${more > 0 ? more > 1 ? `, and ${more} more movements change` : ', and one more movement changes' : ''}.`; }
  const gone = [...was.keys()].filter((s) => !now.has(s)), added = [...now.keys()].filter((s) => !was.has(s));
  if (gone.length) return `${PART_NAME[gone[0]]} ${gone.length > 1 ? `and ${gone.length - 1} more ` : ''}left out for now.`;
  if (added.length) return `${now.get(added[0])} joins the plan.`;
  return null;
}

/** What a tap on the figure says. */
export const MUSCLE: Record<Group, { name: string; does: string }> = {
  abs: { name: 'Abdominals', does: 'Keeps your trunk steady when you carry or reach.' }, adductors: { name: 'Inner thigh', does: 'Steadies you when you squat or step sideways.' }, biceps: { name: 'Biceps', does: 'Bends the elbow: bags, boxes, a child to pick up.' },
  calves: { name: 'Calves', does: 'Push you off with every step.' }, cuff: { name: 'Shoulder blade', does: 'Keeps the shoulder centered as you reach.' }, deltFront: { name: 'Shoulders', does: 'The front lifts your arm to a shelf.' }, deltRear: { name: 'Shoulders', does: 'The back draws your arm behind you when you pull.' },
  deltSide: { name: 'Shoulders', does: 'The side lifts your arm away from you.' }, erectors: { name: 'Lower back', does: 'Holds you upright when you lean and lift.' }, forearm: { name: 'Forearms', does: 'Your grip: jars, bags, handrails.' }, gluteMax: { name: 'Glutes', does: 'Drive you up stairs and out of chairs.' },
  gluteMed: { name: 'Side of hip', does: 'Keeps your hips level on one leg.' }, hams: { name: 'Hamstrings', does: 'Work with the hips when you bend and lift.' }, lats: { name: 'Side of back', does: 'Pulls things toward you.' }, neck: { name: 'Neck', does: 'Holds your head steady.' },
  obliques: { name: 'Waist', does: 'Keeps you from twisting when a bag hangs on one side.' }, pecs: { name: 'Chest', does: 'Pushes a heavy door open, or your own body up from the floor.' }, quads: { name: 'Front of thigh', does: 'Straightens the knee: stairs, chairs, hills.' }, serratus: { name: 'Side of ribs', does: 'Glides the shoulder blade as you reach.' },
  shin: { name: 'Shins', does: 'Lifts your toes so they clear a curb.' }, trapLower: { name: 'Middle back', does: 'Steadies the shoulder overhead.' }, trapMid: { name: 'Upper back', does: 'Draws the shoulder blades together.' }, trapUpper: { name: 'Upper shoulders', does: 'Carries the weight of a bag.' }, triceps: { name: 'Triceps', does: 'Straightens the elbow when you push up.' },
};

export type Lesson = Readonly<{ id: string; label: string; source: SourceId; plan: (a: Answers) => string; light: Light; shot: Shot; pose: PoseId; at: number }>;
/** How a study turns into a choice in the plan. */
export const LESSONS: readonly Lesson[] = [
  { id: 'days', label: 'Whole body', source: 'twoDays', pose: 'stand', at: 0, shot: { turn: 28 }, light: L(['quads', 'pecs', 'deltFront', 'abs'], ['biceps', 'calves']), plan: (a) => { const few = coverage(a).filter((c) => c.days < 2).map((c) => c.name); return a.days.length < 2 ? 'So your one workout reaches as much of the body as it can, and a second day is one tap away.' : few.length ? `So each workout trains several areas at once. For now your ${list(few)} ${few.length > 1 || few[0].endsWith('s') ? 'fall' : 'falls'} short of two days.` : `So your ${a.days.length} workouts share the work, and every major group comes round at least twice.`; } },
  { id: 'effort', label: 'Effort', source: 'effort', pose: 'sit-to-stand', at: 1, shot: { turn: 60 }, light: SQUAT, plan: () => 'So every set ends when you could still do one or two more. You never have to find your limit.' },
  { id: 'range', label: 'Full range', source: 'range', pose: 'bodyweight-hinge', at: 1, shot: { turn: 96 }, light: HINGE, plan: () => 'So the plan asks for the longest range that stays comfortable before it asks for more weight.' },
  { id: 'less', label: 'Few sets', source: 'firstYear', pose: 'push-up', at: 0.5, shot: { turn: 54, tilt: 10 }, light: PUSH, plan: (a) => `So a short session counts here too. You begin with ${setsSaid(a)} sets of each movement, which is form’s own starting point and not a number from this study.` },
];
export const UNKNOWN = ['How quickly you will respond. No study can tell one person that.', 'What is causing a pain. form does not diagnose or treat, and does not replace a clinician.', 'How form itself compares. None of these studies tested form, and no guideline endorses it.'] as const;
export const RED_FLAGS = [
  'Chest pain or pressure, severe or unusual shortness of breath, or fainting', 'Sudden weakness or numbness in your face, arm or leg, or trouble speaking', 'New numbness around your groin or buttocks, or new bladder or bowel problems',
  'Severe or unexpected muscle pain, marked weakness, or dark tea- or cola-colored urine', 'A limb that looks deformed, or is cold, pale or numb',
] as const;

export function readyFor(step: StepId, a: Answers): string | null {
  switch (step) {
    case 'goal': return a.goals.length ? null : 'Choose at least one.';
    case 'experience': return a.experience ? null : 'Choose the closest one.';
    case 'place': return a.place ? null : 'Choose where you will train.';
    case 'week': return a.days.length ? null : 'Choose at least one day.';
    case 'check': return a.worsening ? null : 'Choose an answer to go on.';
    default: return null;
  }
}
/** The check only follows when an area was marked. */
export const stepsFor = (a: Answers): readonly StepId[] => STEPS.map((s) => s.id).filter((id) => id !== 'check' || a.areas.some((x) => x !== 'balance'));
export const toggled = <T,>(items: readonly T[], item: T): readonly T[] => (items.includes(item) ? items.filter((x) => x !== item) : [...items, item]);
