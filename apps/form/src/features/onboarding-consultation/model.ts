// The first consultation: the order of the meeting, what each answer is understood to mean, and how the answers become
// a plan. Pure data and functions; nothing is saved or sent.
import type { SourceId } from './sources';

/* ---------------- the meeting ---------------- */

export const PARTS = ['What you want', 'Where you start', 'Your week', 'Taking care', 'Your summary'] as const;

/** `side` says whose turn it is: the person answers on the light side, the trainer speaks from the deep side. */
export const SCREENS = [
  { id: 'welcome', part: -1, side: 'deep' }, { id: 'reading', part: -1, side: 'light' },
  { id: 'want', part: 0, side: 'light' }, { id: 'sign', part: 0, side: 'deep' },
  { id: 'experience', part: 1, side: 'light' }, { id: 'place', part: 1, side: 'light' }, { id: 'lift', part: 1, side: 'light' },
  { id: 'week', part: 2, side: 'light' }, { id: 'ahead', part: 2, side: 'deep' }, { id: 'missed', part: 2, side: 'light' },
  { id: 'careful', part: 3, side: 'light' }, { id: 'careful-check', part: 3, side: 'light' }, { id: 'careful-pause', part: 3, side: 'deep' },
  { id: 'health', part: 3, side: 'light' }, { id: 'age', part: 3, side: 'light' },
  { id: 'questions', part: 4, side: 'deep' }, { id: 'summary', part: 4, side: 'paper' }, { id: 'plan', part: 4, side: 'paper' },
  { id: 'keep', part: 4, side: 'paper' }, { id: 'session', part: -1, side: 'paper' },
] as const;
export type ScreenId = (typeof SCREENS)[number]['id'];
export type Side = (typeof SCREENS)[number]['side'];
export const screenOf = (id: ScreenId) => SCREENS.find((s) => s.id === id) as (typeof SCREENS)[number];
export const isScreen = (id: unknown): id is ScreenId => SCREENS.some((s) => s.id === id);

export type Want = 'everyday' | 'steady' | 'keepup' | 'muscle' | 'joint' | 'return';
export type Experience = 'new' | 'returning' | 'regular';
export type Place = 'home' | 'gym';
export type Gear = 'dumbbells' | 'bands' | 'bench' | 'machines' | 'none';
export type Lift = 'kettle' | 'bags' | 'case' | 'unsure';
export type Minutes = 20 | 30 | 45;
export type Missed = 'carry' | 'ease';
export type Area = 'neck' | 'shoulder' | 'back' | 'wrist' | 'hip' | 'knee' | 'ankle' | 'balance';
export type Age = 'under50' | '50s' | '65s' | '75s';
export type Unit = 'kg' | 'lb';
export type SetPlan = { weight: number | null; reps: number };

export type Answers = Readonly<{
  easier: boolean; want: Want | null; sign: number | null; experience: Experience | null; place: Place | null; gear: readonly Gear[]; /** What was chosen at the other place, so switching back and forth loses nothing. */ gearAt: Readonly<Partial<Record<Place, readonly Gear[]>>>;
  lift: Lift | null; unit: Unit; days: readonly number[]; minutes: Minutes; missed: Missed | null;
  areas: readonly Area[]; areasDone: 'some' | 'none' | 'skipped' | null; worsening: 'no' | 'yes' | 'unsure' | 'skipped' | null;
  health: 'no' | 'yes' | 'skipped' | null; age: Age | 'skipped' | null; name: string; keepHealth: boolean; remind: 'morning' | 'evening' | 'none' | null;
  /** The exercise chosen instead of the proposed one, by slot, and sets the person changed, by slot and exercise. */
  swaps: Readonly<Record<string, string>>; sets: Readonly<Record<string, readonly SetPlan[]>>;
}>;

export const FIRST_ANSWERS: Answers = {
  easier: false, want: null, sign: null, experience: null, place: null, gear: [], gearAt: {}, lift: null, unit: 'lb', days: [], minutes: 30, missed: null,
  areas: [], areasDone: null, worsening: null, health: null, age: null, name: '', keepHealth: false, remind: null, swaps: {}, sets: {},
};
/** What a reviewer sees when a later screen is opened directly. */
export const SAMPLE_ANSWERS: Answers = {
  ...FIRST_ANSWERS, want: 'everyday', sign: 0, experience: 'new', place: 'home', gear: ['dumbbells'], lift: 'bags', days: [1, 4], minutes: 30, missed: 'ease',
  areas: ['knee'], areasDone: 'some', worsening: 'no', health: 'no', age: '50s',
};

/** What we heard, why it matters, and where that comes from. */
type Understood = { note: string; why: string; source: SourceId | null };

export const WANTS: readonly (Understood & {
  id: Want; line: string; detail: string; phrase: string; signs: readonly { short: string; phrase: string; scene: string }[];
})[] = [
  {
    id: 'everyday', line: 'do everyday things with ease', detail: 'Stairs, groceries, getting up from the floor', phrase: 'do everyday things with ease',
    note: 'Everyday ease. Standing up and lifting from the floor come first, and carrying joins them if you have weights.',
    why: 'Strength training improves strength and walking speed, which is what stairs and grocery bags ask for.', source: 'overview',
    signs: [
      { short: 'The stairs are just stairs', phrase: 'the stairs at home are just stairs', scene: 'A weekday morning. You carry the laundry up, and at the top you’re already thinking about something else.' },
      { short: 'One trip from the car', phrase: 'the groceries come in from the car in one trip', scene: 'You lift the bags out, walk to the kitchen and set them down. No stopping halfway to change hands.' },
      { short: 'Up from the floor unaided', phrase: 'you get up from the floor without reaching for something', scene: 'You kneel to find something under the bed, and stand up again without planning how.' },
    ],
  },
  {
    id: 'steady', line: 'stay steady and independent', detail: 'Sure on your feet, doing things yourself', phrase: 'stay steady and independent',
    note: 'Steady and independent. Leg strength comes first and balance second, with a hand on something steady.',
    why: 'Balance and walking speed are among the things that improved with strength training.', source: 'overview',
    signs: [
      { short: 'Uneven ground is fine', phrase: 'you walk on uneven ground without watching every step', scene: 'A path with roots and loose stones, and you’re looking at the view.' },
      { short: 'Dressing standing up', phrase: 'you put your socks on standing up', scene: 'You pull on one sock, then the other, without sitting down first.' },
      { short: 'Doing the job yourself', phrase: 'you do the job yourself instead of waiting for help', scene: 'The heavy pan on the high shelf. You reach up, take the weight and bring it down.' },
    ],
  },
  {
    id: 'keepup', line: 'keep up with the people I love', detail: 'Long walks, travel, full days out', phrase: 'keep up with the people you love',
    note: 'Keeping up. Your legs get extra work, for steps and slopes as well as level ground.',
    why: 'In a year-long study, enjoyment was the strongest predictor of who was still training. So swap anything you don’t like.', source: 'enjoyment',
    signs: [
      { short: 'You choose the long way', phrase: 'you choose the longer walk', scene: 'Someone suggests the longer route back, and you’re the one who says yes.' },
      { short: 'Lifting your own suitcase', phrase: 'you lift your own carry-on into the overhead bin', scene: 'The plane is full. You pick up your carry-on, lift it into the bin and sit down.' },
      { short: 'Down to the floor and back up', phrase: 'you get down on the floor to play, and back up', scene: 'You’re asked to sit on the floor for a game. You do, and later you get up in one go.' },
    ],
  },
  {
    id: 'muscle', line: 'build muscle and get stronger', detail: 'Heavier lifts, added gradually', phrase: 'build muscle and get stronger',
    note: 'Muscle and strength. Arms and shoulders get work of their own when time allows, and weight goes up when your log says so.',
    why: 'Age alone is no reason to hold back. In one supervised trial, people over 85 gained as well as those of 65 to 75.', source: 'eightyfive',
    signs: [
      { short: 'The log goes up', phrase: 'the weights in your log have gone up', scene: 'You open the log and the weight that was hard in the first month is now your first set.' },
      { short: 'Moving furniture is easy', phrase: 'moving furniture has become easy', scene: 'The couch has to go against the other wall. You take one end, lift, and it moves.' },
      { short: 'Clothes sit differently', phrase: 'your clothes sit differently on your shoulders', scene: 'An old jacket, and it fits you across the back in a way it didn’t before.' },
    ],
  },
  {
    id: 'joint', line: 'get stronger around a sore joint', detail: 'Knees, hips, shoulders or back', phrase: 'get stronger around a joint that bothers you',
    note: 'A joint that bothers you. We’ll work around it with movements you control, and ask which one it is shortly.',
    why: 'For knee and hip osteoarthritis, major guidelines name exercise as core care. Form can’t tell you what yours is.', source: 'joints',
    signs: [
      { short: 'A longer walk', phrase: 'you walk further before you think about the joint', scene: 'You’re halfway around the park before it crosses your mind.' },
      { short: 'Standing up is easy', phrase: 'you stand up from a low chair without bracing first', scene: 'A low couch at a friend’s house. You lean forward and you’re up.' },
      { short: 'Trusting the joint again', phrase: 'you trust the joint again', scene: 'A curb, a step, a quick turn. You do it, then notice that you did.' },
    ],
  },
  {
    id: 'return', line: 'get back to it after time away', detail: 'Rebuild what you had, without rushing', phrase: 'get back to training after time away',
    note: 'A return. Two sets of everything to begin with, so the routine comes back before the weights do.',
    why: 'You’re not starting from nothing, and there’s no need to hurry. Enjoying it is what predicted who kept training for a year.', source: 'enjoyment',
    signs: [
      { short: 'Training is normal again', phrase: 'training is an ordinary part of the week again', scene: 'It’s your training day. You change your shoes and start, without a debate.' },
      { short: 'An old weight again', phrase: 'you pick up a weight you used to know', scene: 'You recognize the number on the dumbbell. It feels like yours again.' },
      { short: 'Tired in a good way', phrase: 'you finish a session pleasantly tired', scene: 'You sit down afterwards with a glass of water, tired in the way you remember liking.' },
    ],
  },
];

export const EXPERIENCES: readonly (Understood & { id: Experience; short: string; title: string; detail: string; phrase: string })[] = [
  {
    id: 'new', short: 'New to it', title: 'New to strength training', detail: 'You may never have lifted a weight, or only once or twice.', phrase: 'new to strength training',
    note: 'New to this. You’ll learn each movement first, with two sets and a weight that feels too light.',
    why: 'You’re not behind. About one in four US adults says they meet both the aerobic and strength guidelines.', source: 'survey',
  },
  {
    id: 'returning', short: 'Some, not lately', title: 'I’ve done some, not lately', detail: 'The movements are familiar, but it has been a while.', phrase: 'coming back to strength training',
    note: 'Returning. We’ll start on the light side and let your log decide how fast to climb.',
    why: 'After a 10-week break, people in one trial regained strength quickly. That was weeks away, not years, so we’ll take our time.', source: 'break',
  },
  {
    id: 'regular', short: 'Most weeks', title: 'I train most weeks', detail: 'You know how a hard set feels and how to stop safely.', phrase: 'already training most weeks',
    note: 'Already training. The first weights are a careful guess, so raise them as soon as they feel easy.',
    why: 'You don’t need to train to your limit. Stopping one or two short built about as much muscle in a small trial.', source: 'effort',
  },
];

export const GEAR: Readonly<Record<Place, readonly { id: Gear; label: string }[]>> = {
  home: [{ id: 'dumbbells', label: 'Dumbbells' }, { id: 'bands', label: 'Bands' }, { id: 'bench', label: 'Bench' }, { id: 'none', label: 'Nothing yet' }],
  gym: [{ id: 'dumbbells', label: 'Dumbbells' }, { id: 'machines', label: 'Machines' }, { id: 'bands', label: 'Bands' }, { id: 'bench', label: 'Bench' }],
};

export const LIFTS: readonly { id: Lift; title: string; detail: string; phrase: string }[] = [
  { id: 'kettle', title: 'A half gallon of milk', detail: 'In each hand, held at your sides', phrase: 'a half gallon of milk in each hand' },
  { id: 'bags', title: 'A full grocery bag', detail: 'In each hand, from the car to the door', phrase: 'a full grocery bag in each hand' },
  { id: 'case', title: 'A packed carry-on', detail: 'Lifted from the floor with both hands', phrase: 'a packed carry-on' },
  { id: 'unsure', title: 'I’m not sure', detail: 'We’ll start with the lightest pair', phrase: 'not sure yet, so we start light' },
];

export const MISSED: readonly (Understood & { id: Missed; title: string; detail: string; phrase: string })[] = [
  { id: 'carry', title: 'Carry on where I left off', detail: 'The next session stays as it was planned.', phrase: 'we carry on where you left off', note: 'Then a missed week changes nothing. The next session waits as it was.', why: 'Missing one day didn’t set people back in a study of new habits.', source: 'habit' },
  { id: 'ease', title: 'Ease me back in', detail: 'The first session back drops one set of each movement.', phrase: 'we ease you back in with one set fewer', note: 'Then your first session back is shorter, and the plan carries on from there.', why: 'After a 10-week break, people in one trial finished level with those who never stopped. A week is small beside that.', source: 'break' },
];

export const AREAS: readonly { id: Area; label: string; noun: string; change: string }[] = [
  { id: 'knee', label: 'Knee', noun: 'knee', change: 'squats go to a chair, so you control the depth, and lunges are left out' },
  { id: 'back', label: 'Lower back', noun: 'lower back', change: 'you learn the hinge without weight, and nothing is lifted bent over' },
  { id: 'shoulder', label: 'Shoulder', noun: 'shoulder', change: 'pushing is done at a counter and nothing goes overhead' },
  { id: 'hip', label: 'Hip', noun: 'hip', change: 'squats go to a chair and lunges are left out' },
  { id: 'neck', label: 'Neck', noun: 'neck', change: 'nothing goes overhead' },
  { id: 'wrist', label: 'Elbow or wrist', noun: 'elbow or wrist', change: 'pushing is done at a counter, and curls are left out' },
  { id: 'ankle', label: 'Ankle or foot', noun: 'ankle or foot', change: 'lunges are left out, and calf raises keep both hands on support' },
  { id: 'balance', label: 'Balance', noun: 'balance', change: 'one hand stays on something steady, and lunges are left out' },
];

export const AGES: readonly { id: Age; label: string; phrase: string; note: string; source: SourceId | null }[] = [
  { id: 'under50', label: 'Under 50', phrase: 'under 50', note: 'Nothing in the plan needs to change for your age.', source: null },
  { id: '50s', label: '50 to 64', phrase: '50 to 64', note: 'In pooled studies, adults of 50 and over got 24 to 33% stronger. Most were supervised, and it’s not a promise.', source: 'fifty' },
  { id: '65s', label: '65 to 74', phrase: '65 to 74', note: 'We’ll add a supported balance exercise and a longer warm-up. That part is our own judgment.', source: null },
  { id: '75s', label: '75 or over', phrase: '75 or over', note: 'We’ll add supported balance work and a longer warm-up. In one supervised trial, people over 85 still gained strength.', source: 'eightyfive' },
];

export const RED_FLAGS = [
  'Chest pain or pressure, severe or unusual shortness of breath, or fainting',
  'Sudden weakness or numbness in your face, arm or leg, or trouble speaking',
  'New numbness around your groin or buttocks, or new bladder or bowel problems',
  'Severe or unexpected muscle pain, marked weakness, or dark tea- or cola-colored urine',
  'A limb that looks deformed, or is cold, pale or numb',
] as const;

/** What the first weeks usually ask of you. Ranges are from studies and carry their source. */
export const AHEAD: readonly { id: string; tab: string; title: string; text: string; source: SourceId | null }[] = [
  { id: 'first', tab: 'First session', title: 'It should feel almost too easy.', text: 'You’ll learn the movements with light weights and stop with effort to spare. You may be a little sore for a day or two. Sharp or worsening pain is different: stop, and tell us.', source: null },
  { id: 'weeks', tab: 'First weeks', title: 'Familiar comes before stronger.', text: 'What usually comes first is practice. You stop thinking about where your feet go, and the same weight feels steadier. Visible change takes longer, so don’t look for it yet. This is our own judgment, not a study.', source: null },
  { id: 'months', tab: 'About two months', title: 'It starts to be a habit.', text: 'In studies, a new habit typically took about two months to settle. The range was 18 to 254 days, so slower is still normal.', source: 'habit' },
  { id: 'later', tab: 'Three months on', title: 'Your own log says more than any average.', text: 'In a study of 585 adults on the same 12-week program, some gained no measured strength and others more than doubled theirs. We can’t say where you’ll land.', source: 'spread' },
];

/** The person's turn to ask. Answers follow what they have already said. */
export const ASKED: readonly { id: string; ask: string }[] = [
  { id: 'how', ask: 'How do you decide what goes in my plan?' },
  { id: 'hard', ask: 'How hard will I have to work?' },
  { id: 'pain', ask: 'What if something hurts?' },
  { id: 'unknown', ask: 'What can’t Form tell me?' },
  { id: 'data', ask: 'What happens to my answers?' },
];

/* ---------------- words ---------------- */

export const DAY_LONG = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'] as const;
export const DAY_MID = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;
const COUNT = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven'];
export const count = (n: number) => COUNT[n] ?? String(n);
export function listOf(items: readonly string[]): string {
  if (items.length < 2) return items.join('');
  return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
}
export const wantOf = (a: Answers) => WANTS.find((w) => w.id === a.want) ?? WANTS[0];
export const signOf = (a: Answers) => wantOf(a).signs[a.sign ?? 0] ?? wantOf(a).signs[0];
export const experienceOf = (a: Answers) => EXPERIENCES.find((e) => e.id === a.experience) ?? EXPERIENCES[0];
export const areaNouns = (a: Answers) => listOf(AREAS.filter((x) => a.areas.includes(x.id)).map((x) => x.noun));
/** The sore areas alone. Balance is not a pain, so it is asked about in its own words. */
export const soreNouns = (a: Answers) => listOf(AREAS.filter((x) => x.id !== 'balance' && a.areas.includes(x.id)).map((x) => x.noun));
export const daysPhrase = (days: readonly number[]) => listOf([...days].sort((x, y) => x - y).map((d) => DAY_LONG[d]));
export const older = (a: Answers) => a.age === '65s' || a.age === '75s';

/** The person who shows the movements is nearer the reader’s own age. */
export const personFor = (a: Answers): 'a' | 'b' | 'c' | 'd' => (a.age === '75s' ? 'c' : a.age === '65s' ? 'b' : a.age === 'under50' ? 'a' : 'd');
export function gearPhrase(a: Answers): string {
  const names = GEAR[a.place ?? 'home'].filter((g) => a.gear.includes(g.id) && g.id !== 'none').map((g) => (g.id === 'bench' ? 'a bench' : g.label.toLowerCase()));
  const where = a.place === 'gym' ? 'at a gym' : 'at home';
  return names.length ? `${where} with ${listOf(names)}` : `${where} without equipment`;
}

export function weekNote(a: Answers): Understood {
  const n = a.days.length, total = n * a.minutes;
  if (n === 0) return { note: 'Two or three days is a strong start. Pick the ones least likely to be taken from you.', why: '', source: null };
  if (n === 1) return { note: `One day, ${total} minutes. That’s a real start, and we’ll make it cover the whole body.`, why: 'Guidelines suggest two days or more. Gym records of 14,690 adults show strength built on one session a week.', source: 'once' };
  const sorted = [...a.days].sort((x, y) => x - y);
  const close = sorted.some((d, i) => i > 0 && d - sorted[i - 1] === 1) || (sorted.includes(0) && sorted.includes(6));
  if (n > 4) return { note: `${count(n)} days is a lot to begin with. Three leaves room to recover, and you can add more later.`, why: '', source: null };
  return {
    note: `${count(n)} days, ${total} minutes in all.${close ? ' Some of them are back to back, and a day between would help you recover.' : ' There’s time to recover between them.'}`,
    why: 'The World Health Organization advises at least two days a week for all major muscle groups.', source: 'who',
  };
}

export function careNote(a: Answers): string {
  if (a.areasDone === 'none') return 'Nothing to work around. If that changes, tell us and the plan changes with it.';
  const chosen = AREAS.filter((x) => a.areas.includes(x.id));
  if (!chosen.length) return 'We ask because it changes which movements we choose. You can skip this.';
  const first = chosen[0];
  return `${first.label}: ${first.change}.${chosen.length > 1 ? ` ${count(chosen.length - 1)} more ${chosen.length === 2 ? 'is' : 'are'} noted too.` : ''}`;
}

/* ---------------- the plan ---------------- */

export type Tool = 'dumbbells' | 'band' | 'machine' | 'none';
export type Move = Readonly<{
  id: string; name: string; tool: Tool; does: string; cues: readonly [string, string, string]; unit?: 'seconds' | 'each side';
  /** Share of the person's everyday lift each hand starts with. */ load?: number; reps: number;
}>;

const M = (id: string, name: string, tool: Tool, does: string, reps: number, cues: Move['cues'], extra: Partial<Move> = {}): Move => ({ id, name, tool, does, reps, cues, ...extra });
export const MOVES: Readonly<Record<string, Move>> = Object.fromEntries([
  M('chair-squat', 'Sit to stand', 'none', 'Thighs and hips, for chairs and stairs', 10, ['Sit tall near the front of a sturdy chair, feet under your knees.', 'Lean forward a little and press the floor away to stand.', 'Lower slowly until you feel the seat, then stand again.']),
  M('raised-stand', 'Sit to stand, raised seat', 'none', 'Thighs and hips, for chairs and stairs', 8, ['Put a firm cushion on a sturdy chair and sit near the front.', 'Hands on your thighs or the armrests, lean forward and stand.', 'Lower yourself slowly until you feel the seat.']),
  M('dumbbell-squat', 'Dumbbell squat', 'dumbbells', 'Thighs and hips, for chairs and stairs', 10, ['Hold a dumbbell at each side, feet shoulder width apart.', 'Bend knees and hips together, chest up.', 'Go as low as you control, then press the floor away.'], { load: 1 }),
  M('leg-press', 'Leg press', 'machine', 'Thighs and hips, for chairs and stairs', 10, ['Set the seat so your knees start bent at a comfortable angle.', 'Press until your legs are nearly straight.', 'Return slowly and stop before your hips lift.'], { load: 4 }),
  M('hip-hinge', 'Hip hinge', 'none', 'Hips and back, for lifting from the floor', 10, ['Stand tall with soft knees.', 'Send your hips straight back, as if closing a car door behind you.', 'Keep your back long, then stand by squeezing your hips forward.']),
  M('dumbbell-rdl', 'Dumbbell deadlift', 'dumbbells', 'Hips and back, for lifting from the floor', 10, ['Hold the dumbbells in front of your thighs, knees soft.', 'Slide them down your legs as your hips go back.', 'Stop when your back wants to round, then stand tall.'], { load: 1.2 }),
  M('reverse-lunge', 'Step-back lunge', 'dumbbells', 'One leg at a time, for steps and curbs', 8, ['Stand tall, dumbbells at your sides.', 'Step one foot back and lower straight down.', 'Press through the front foot to come back up.'], { load: 0.6, unit: 'each side' }),
  M('counter-push-up', 'Push-up at a counter', 'none', 'Chest and arms, for pushing', 8, ['Hands on a fixed counter, body in one line.', 'Lower your chest toward the edge.', 'Press away without letting your hips drop.']),
  M('wall-push-up', 'Push-up at a wall', 'none', 'Chest and arms, for pushing', 10, ['Stand at arm’s length from a wall, hands flat at chest height.', 'Bend your elbows and bring your chest toward the wall.', 'Press away with your body in one line.']),
  M('push-up', 'Push-up', 'none', 'Chest and arms, for pushing', 8, ['Hands under your shoulders, body in one line.', 'Lower your chest to a height you control.', 'Press the floor away.']),
  M('chest-press', 'Seated chest press', 'machine', 'Chest and arms, for pushing', 10, ['Set the handles level with your chest.', 'Press forward without locking your elbows.', 'Return slowly until your hands are beside your chest.'], { load: 1.5 }),
  M('dumbbell-row', 'Dumbbell row', 'dumbbells', 'Upper back, for pulling and posture', 10, ['Hinge forward with a long back.', 'Draw your elbows toward your hips.', 'Pause, then lower with control.'], { load: 0.8 }),
  M('band-row', 'Band row', 'band', 'Upper back, for pulling and posture', 12, ['Loop the band around something fixed at chest height.', 'Pull your elbows back past your ribs.', 'Let the band return slowly.']),
  M('cable-row', 'Seated cable row', 'machine', 'Upper back, for pulling and posture', 10, ['Sit tall with soft knees.', 'Pull the handle to your lower ribs.', 'Let your arms lengthen without rounding.'], { load: 2 }),
  M('lying-pull', 'Lying arm pull', 'none', 'Upper back, for pulling and posture', 10, ['Lie face down on a mat or a firm bed, arms overhead.', 'Lift your chest slightly and draw your elbows to your ribs.', 'Reach forward again, slowly.']),
  M('blade-squeeze', 'Shoulder blade squeeze', 'none', 'Upper back, for pulling and posture', 12, ['Stand tall with your arms by your sides, palms forward.', 'Draw your shoulder blades back and down.', 'Hold for a slow breath, then let go.']),
  M('overhead-press', 'Overhead press', 'dumbbells', 'Shoulders, for high shelves', 8, ['Hold the dumbbells at your shoulders.', 'Press up without leaning back.', 'Lower to your shoulders with control.'], { load: 0.5 }),
  M('bench-press', 'Dumbbell bench press', 'dumbbells', 'Chest and arms, for pushing', 10, ['Lie on the bench, feet flat, a dumbbell over each shoulder.', 'Lower until your elbows are level with the bench.', 'Press up without letting your back arch.'], { load: 0.7 }),
  M('step-up', 'Step-up', 'none', 'One leg at a time, for stairs and slopes', 8, ['Stand in front of a low, sturdy step, with a rail or wall in reach.', 'Put one whole foot on it and press down to stand up.', 'Step back down slowly, one foot at a time.'], { unit: 'each side' }),
  M('carry', 'Carry and walk', 'dumbbells', 'Grip and trunk, for carrying groceries', 30, ['Stand tall with a dumbbell at each side.', 'Walk slowly, shoulders level, as if nobody should notice the weight.', 'Turn with small steps, and set the weights down before you tire.'], { load: 1, unit: 'seconds' }),
  M('biceps-curl', 'Biceps curl', 'dumbbells', 'Arms, for carrying', 10, ['Stand tall, palms forward.', 'Bend your elbows without swinging.', 'Lower all the way, slowly.'], { load: 0.6 }),
  M('calf-raise', 'Calf raise', 'none', 'Lower legs, for walking and steps', 12, ['Stand beside something steady.', 'Rise onto the balls of your feet.', 'Pause, then lower your heels slowly.']),
  M('seated-heel', 'Seated heel raise', 'none', 'Lower legs, for walking and steps', 12, ['Sit tall on a sturdy chair, feet flat.', 'Lift both heels as high as is comfortable.', 'Pause, then lower them slowly.']),
  M('stand-one', 'Supported one-leg stand', 'none', 'Balance, for turning and steps', 20, ['Stand beside a counter with one hand on it.', 'Lift one foot a little and stand tall.', 'Use less of the hand as it gets easier.'], { unit: 'seconds' }),
].map((m) => [m.id, m]));

export type Slot = 'carry' | 'legs' | 'push' | 'pull' | 'hinge' | 'second' | 'calf' | 'arms' | 'balance';
/** Every exercise that can fill a slot, so a swap keeps the job of the one it replaces. */
const FAMILY: Readonly<Record<Slot, readonly string[]>> = {
  legs: ['dumbbell-squat', 'chair-squat', 'leg-press', 'raised-stand'], hinge: ['dumbbell-rdl', 'hip-hinge'], push: ['bench-press', 'push-up', 'counter-push-up', 'chest-press', 'wall-push-up'],
  pull: ['dumbbell-row', 'band-row', 'cable-row', 'lying-pull', 'blade-squeeze'], second: ['reverse-lunge', 'step-up', 'chair-squat', 'leg-press'], arms: ['overhead-press', 'biceps-curl', 'counter-push-up'],
  calf: ['calf-raise', 'stand-one', 'seated-heel'], carry: ['carry', 'biceps-curl'], balance: ['stand-one', 'calf-raise'],
};

export function available(move: Move, a: Answers): boolean {
  if (move.id === 'bench-press' && !a.gear.includes('bench')) return false;
  if (move.tool === 'none') return true;
  if (move.tool === 'dumbbells') return a.gear.includes('dumbbells');
  if (move.tool === 'band') return a.gear.includes('bands');
  return a.place === 'gym' && a.gear.includes('machines');
}

/** Exercises the answers rule out, and the plain reason. A swap never offers them. */
export function ruledOut(id: string, a: Answers): string | null {
  const has = (...areas: Area[]) => AREAS.find((x) => areas.includes(x.id) && a.areas.includes(x.id))?.noun ?? null;
  const why: Record<string, string | null> = {
    'dumbbell-squat': has('knee', 'hip'), 'reverse-lunge': has('knee', 'hip', 'balance', 'ankle'), 'step-up': has('knee', 'hip', 'balance', 'ankle'), 'dumbbell-rdl': has('back'), 'dumbbell-row': has('back'),
    'push-up': has('shoulder', 'wrist') ?? (a.experience === 'new' ? 'first weeks' : null), 'bench-press': has('shoulder', 'wrist'), 'chest-press': has('shoulder', 'wrist'), 'biceps-curl': has('wrist'), carry: has('back', 'shoulder', 'neck', 'wrist', 'balance', 'ankle'),
    'overhead-press': has('shoulder', 'neck', 'wrist'), 'leg-press': has('knee', 'hip'), 'lying-pull': has('neck', 'back', 'shoulder'),
  };
  return why[id] ?? null;
}

const LIFT_KG: Record<Lift, number> = { kettle: 2, bags: 5, case: 8, unsure: 2 };
const KG_STEPS = [1, 2, 3, 4, 5, 6, 8, 10, 12, 15, 20, 25, 30, 40], LB_STEPS = [2, 3, 5, 8, 10, 12, 15, 20, 25, 30, 35, 45, 55, 70, 90];
/** The nearest real weight at or below what is asked for. */
export function realWeight(kg: number, unit: Unit): number {
  const steps = unit === 'kg' ? KG_STEPS : LB_STEPS, wanted = unit === 'kg' ? kg : kg / 0.45359237;
  return [...steps].reverse().find((s) => s <= wanted + 0.01) ?? steps[0];
}
export function stepWeight(value: number, unit: Unit, by: 1 | -1): number {
  const steps = unit === 'kg' ? KG_STEPS : LB_STEPS;
  const at = steps.findIndex((s) => s >= value);
  return steps[Math.min(steps.length - 1, Math.max(0, (at < 0 ? steps.length - 1 : at) + by))];
}

export type PlanRow = Readonly<{ key: string; /** Where this exercise’s own edited sets are kept. */ setsKey: string; slot: Slot; move: Move; sets: readonly SetPlan[]; reason: string; basis: 'research' | 'judgment' | 'you'; source: SourceId | null; options: readonly Move[]; swapped: boolean }>;
export type Session = Readonly<{ id: 'A' | 'B'; name: string; rows: readonly PlanRow[]; warmup: number }>;

const LETTER: Record<'A' | 'B', readonly Slot[]> = { A: ['legs', 'pull', 'push', 'calf', 'arms', 'second', 'balance'], B: ['hinge', 'push', 'pull', 'second', 'arms', 'calf', 'balance'] };
/** What the first answer does to the order of a session. */
const ORDER: Partial<Record<Want, Record<'A' | 'B', readonly Slot[]>>> = {
  everyday: { A: ['legs', 'pull', 'push', 'carry', 'calf', 'second', 'arms'], B: ['hinge', 'second', 'push', 'pull', 'arms', 'calf', 'balance'] },
  steady: { A: ['legs', 'balance', 'pull', 'push', 'calf', 'second', 'arms'], B: ['hinge', 'balance', 'push', 'pull', 'second', 'calf', 'arms'] },
  keepup: { A: ['legs', 'second', 'pull', 'push', 'calf', 'arms', 'balance'], B: ['hinge', 'second', 'push', 'pull', 'calf', 'arms', 'balance'] },
  muscle: { A: ['legs', 'push', 'pull', 'arms', 'second', 'calf', 'balance'], B: ['hinge', 'pull', 'push', 'arms', 'second', 'calf', 'balance'] },
};
const CORE: readonly Slot[] = ['legs', 'hinge', 'pull', 'push'];
/** Where a sore joint is worked, for someone who came to get stronger around it. */
const JOINT: Record<Area, Slot> = { knee: 'legs', hip: 'legs', ankle: 'legs', balance: 'legs', back: 'hinge', shoulder: 'push', wrist: 'push', neck: 'pull' };

function slotsFor(id: 'A' | 'B', a: Answers): Slot[] {
  const size = a.minutes === 20 ? 4 : a.minutes === 30 ? 5 : 7;
  let slots = [...(ORDER[a.want ?? 'return']?.[id] ?? LETTER[id])];
  if (a.want === 'joint' && a.areas.length) { const first = JOINT[AREAS.find((x) => a.areas.includes(x.id))?.id ?? 'knee']; slots = [first, ...slots.filter((s) => s !== first)]; }
  // Carrying needs something to carry.
  if (!available(MOVES.carry, a) || ruledOut('carry', a)) slots = slots.filter((s) => s !== 'carry');
  slots = slots.slice(0, size);
  // Balance work takes a smaller exercise's place when it is asked for, never the back's or the chest's.
  if ((older(a) || a.areas.includes('balance')) && !slots.includes('balance')) {
    const spare = slots.map((s, i) => (CORE.includes(s) ? -1 : i)).filter((i) => i >= 0).pop() ?? slots.map((s, i) => (i > 0 && (s === 'legs' || s === 'hinge') ? i : -1)).filter((i) => i > 0).pop();
    if (spare !== undefined) slots.splice(spare, 1);
    slots.push('balance');
  }
  return slots;
}

/** Which exercise is proposed first for a place in the session. */
function familyFor(slot: Slot, id: 'A' | 'B', a: Answers): readonly string[] {
  const machines = a.place === 'gym' && a.gear.includes('machines'), guided = machines && (a.experience !== 'regular' || id === 'B');
  const lead: Partial<Record<Slot, string | false>> = {
    legs: machines && a.experience !== 'regular' ? 'leg-press' : a.experience === 'new' && 'chair-squat', push: guided && 'chest-press', pull: guided ? 'cable-row' : older(a) && !a.gear.some((g) => g === 'dumbbells' || g === 'bands' || g === 'machines') && 'blade-squeeze', second: a.want === 'keepup' && id === 'A' && 'step-up',
  };
  // After time away, pushing starts at a counter; the floor is there to swap to.
  const family = slot === 'push' && a.experience === 'returning' ? ['bench-press', 'counter-push-up', ...FAMILY.push.filter((m) => m !== 'bench-press' && m !== 'counter-push-up')] : FAMILY[slot], first = lead[slot];
  return first ? [first, ...family.filter((m) => m !== first)] : family;
}

/** A gym has no kitchen counter. */
const named = (m: Move, a: Answers): Move => (a.place === 'gym' && m.id === 'counter-push-up' ? { ...m, name: 'Push-up on a raised bar', cues: ['Hands on a fixed bar at about hip height, body in one line.', 'Lower your chest toward the bar.', m.cues[2]] } : m);

/** What a sore area changes about this one exercise. Nothing is said where it changes nothing. */
function careFor(area: Area, move: Move): string | null {
  const seated = move.id === 'chair-squat' || move.id === 'raised-stand', upright = ['band-row', 'cable-row', 'blade-squeeze'].includes(move.id), counter = move.id === 'counter-push-up' || move.id === 'wall-push-up';
  switch (area) {
    case 'knee': case 'hip': return seated ? 'The chair lets you control how far you go, and lunges are left out.' : null;
    case 'ankle': return seated ? 'Both feet stay on the floor for this one.' : move.id === 'calf-raise' ? 'Keep both hands on something steady.' : null;
    case 'balance': return seated ? 'Both feet stay on the floor, and lunges are left out.' : move.id === 'calf-raise' || move.id === 'stand-one' ? 'Keep one hand on something steady.' : null;
    case 'back': return move.id === 'hip-hinge' ? 'You learn this without weight first.' : upright ? 'You stay upright for this one.' : null;
    case 'neck': return upright || move.id === 'dumbbell-row' ? 'This works your back while your head stays still.' : move.id === 'biceps-curl' ? 'This works your arms, and nothing goes overhead.' : null;
    case 'shoulder': return counter ? 'This way only part of your weight is on your arms.' : move.id === 'biceps-curl' ? 'This works your arms, and nothing goes overhead.' : null;
    case 'wrist': return counter ? 'This way less of your weight is on your hands.' : null;
  }
}

type Why = Pick<PlanRow, 'reason' | 'basis' | 'source'>;
const LEAD: Record<Want, string> = {
  everyday: 'You want to do everyday things with ease. That starts with your legs.', steady: 'You want to stay steady and independent. That starts with your legs.',
  keepup: 'You want to keep up with the people you love. Long days start with your legs.', muscle: 'The largest muscles come first, while you’re fresh.',
  joint: 'Legs come first, while you’re fresh.', return: 'A familiar movement to begin with, while you’re fresh.',
};
function reasonFor(slot: Slot, move: Move, a: Answers): Why {
  const own = (reason: string): Why => ({ reason: `${reason} Our own judgment.`, basis: 'judgment', source: null }), you = (reason: string): Why => ({ reason, basis: 'you', source: null });
  for (const x of AREAS) { const care = a.areas.includes(x.id) ? careFor(x.id, move) : null; if (care) return you(`You mentioned your ${x.noun}. ${care}`); }
  switch (slot) {
    case 'balance': return a.want === 'steady' ? you('You want to stay steady, so balance comes early, before you tire.') : own(older(a) ? 'Added because of the age you gave us.' : 'A short balance exercise, because you mentioned balance.');
    case 'legs': return you(LEAD[a.want ?? 'return']);
    case 'hinge': return own('Teaches you to lift from the floor with your hips.');
    case 'pull': return move.tool === 'none' ? own('The best we can offer your back without equipment. A band would do more.') : { reason: 'Your back’s share of the week. Guidelines ask for every major muscle group.', basis: 'research', source: 'who' };
    case 'push': return move.id === 'counter-push-up' ? own('Your arms take only part of your weight to begin with.') : { reason: 'Your chest and arms’ share of the week.', basis: 'research', source: 'who' };
    case 'second': return a.want === 'keepup' ? you('You want to keep up on long days. This is for steps and slopes.') : own('A second leg exercise, because legs do most of the everyday work.');
    case 'carry': return you('You want everyday things to be easier. This is grocery bags, practiced.');
    case 'arms': return a.want === 'muscle' ? you('You want to build muscle, so arms and shoulders get their own work.') : own(`There’s room for it in ${a.minutes} minutes.`);
    default: return own('Your calves work in every step you take.');
  }
}

/** Sets of the main movements: two while they are new or being rebuilt, or when time is short. */
export const mainSets = (a: Answers): 2 | 3 => (a.experience !== 'new' && a.want !== 'return' && a.minutes > 20 ? 3 : 2);
function setsFor(slot: Slot, move: Move, a: Answers): SetPlan[] {
  const lift = LIFT_KG[a.lift ?? 'unsure'] * (a.experience === 'regular' ? 1.4 : a.experience === 'returning' ? 0.8 : 1);
  const weight = move.load ? realWeight(lift * move.load, a.unit) : null;
  return Array.from({ length: CORE.includes(slot) ? mainSets(a) : 2 }, () => ({ weight, reps: move.reps }));
}

const SPARE = ['hip-hinge', 'chair-squat', 'stand-one', 'calf-raise'] as const;
export function buildSession(id: 'A' | 'B', a: Answers): Session {
  const used = new Set<string>(), pools: (readonly Move[])[] = [];
  const rows = slotsFor(id, a).flatMap((slot): PlanRow[] => {
    const key = `${id}-${slot}`, pool = familyFor(slot, id, a).map((m) => named(MOVES[m], a)).filter((m) => available(m, a) && !ruledOut(m.id, a));
    const proposed = pool.find((m) => !used.has(m.id)), chosen = pool.find((m) => m.id === a.swaps[key] && !used.has(m.id)), spare = SPARE.find((m) => !used.has(m));
    // When everything that suits this place is already in the session, more leg or balance work takes it, or it is left out.
    const move = chosen ?? proposed ?? (spare ? MOVES[spare] : undefined);
    if (!move) return [];
    used.add(move.id); pools.push(pool);
    const swapped = !!chosen && chosen.id !== proposed?.id, setsKey = `${key}:${move.id}`;
    const why: Why = swapped ? { reason: `You chose this instead of ${proposed?.name.toLowerCase() ?? 'ours'}.`, basis: 'you', source: null }
      : !proposed ? { reason: 'Little else fits what you told us, so your legs get more work. Our own judgment.', basis: 'judgment', source: null } : reasonFor(slot, move, a);
    return [{ key, setsKey, slot, move, sets: a.sets[setsKey] ?? setsFor(slot, move, a), ...why, options: [], swapped }];
  });
  // Around a sore joint both sessions begin with the same part, so the second one tells them apart.
  const [first] = rows, part: Partial<Record<Slot, string>> = { legs: 'legs', hinge: 'hips', push: 'chest', pull: 'back' }, second = rows.find((r) => r.slot !== first.slot && part[r.slot]);
  const lead = part[first.slot] ?? 'legs', name = a.want === 'joint' && second ? `Full body, ${lead} then ${part[second.slot]}` : `Full body, ${lead} first`;
  return { id, name, rows: rows.map((row, i) => ({ ...row, options: pools[i].filter((m) => !used.has(m.id)) })), warmup: older(a) ? 6 : 4 };
}
/** How long a session really takes: 40 seconds a set, its rest, and the warm-up. To the nearest five minutes. */
export const minutesFor = (session: Session) => Math.round((session.warmup + session.rows.reduce((sum, row) => sum + row.sets.length * (40 + (row.move.load ? 90 : 60)), 0) / 60) / 5) * 5;

/** How the answers belong together, said once before the summary is written. */
export function joined(a: Answers): string {
  const { rows } = buildSession('A', a), nouns = soreNouns(a);
  const but = nouns ? `your ${nouns} ${a.areas.filter((x) => x !== 'balance').length > 1 ? 'need' : 'needs'} care` : a.experience === 'regular' ? 'you already train' : a.experience === 'returning' ? 'you’ve been away for a while' : 'this is new to you';
  return `You want to ${wantOf(a).phrase}, and ${but}. So your first session begins with ${listOf(rows.slice(0, 2).map((r) => r.move.name.toLowerCase()))}.`;
}

/** One line for a session: what a person would want to know before agreeing to it. */
export const sessionLine = (session: Session, a: Answers) => `About ${minutesFor(session)} minutes, with a ${session.warmup}‑minute warm-up${minutesFor(session) + 5 < a.minutes ? '. That leaves room to add sets later' : ''}`;

/** What easing back in means for this plan, in its own numbers. */
export const easedNote = (a: Answers) => (mainSets(a) === 2 ? 'Then your first session back has one set of each movement instead of two, and the plan carries on from there.' : 'Then your first session back has one set fewer of each movement, and the plan carries on from there.');

export const remindWords = (a: Answers) => (a.remind === 'morning' ? '7:30 in the morning on training days' : a.remind === 'evening' ? '5:30 in the evening on training days' : 'None');

export type Upcoming = Readonly<{ key: string; date: Date; session: 'A' | 'B'; label: string; day: string }>;
/** The next six sessions on the chosen days, starting tomorrow at the earliest so nothing is due today. */
export function upcoming(a: Answers, today: Date, howMany = 6): Upcoming[] {
  const out: Upcoming[] = [];
  const days = a.days.length ? a.days : [1, 4];
  for (let i = 1; out.length < howMany && i < 60; i += 1) {
    const date = new Date(today.getFullYear(), today.getMonth(), today.getDate() + i);
    const weekday = (date.getDay() + 6) % 7;
    if (!days.includes(weekday)) continue;
    out.push({ key: `${i}`, date, session: out.length % 2 ? 'B' : 'A', day: DAY_LONG[weekday], label: `${DAY_MID[weekday]} ${date.getDate()}` });
  }
  return out;
}

export function setsLine(row: PlanRow, unit: Unit): string {
  const [first] = row.sets, same = row.sets.every((s) => s.reps === first.reps && s.weight === first.weight);
  const amount = row.move.unit === 'seconds' ? `${first.reps} seconds` : `${first.reps}${row.move.unit === 'each side' ? ' each side' : ''}`;
  if (!same) return `${row.sets.length} sets, set by you`;
  return `${row.sets.length} × ${amount}, ${weightWords(first.weight, row.move, unit)}`;
}
export function weightWords(weight: number | null, move: Move, unit: Unit): string {
  if (weight === null) return move.tool === 'band' ? 'light band' : 'bodyweight';
  return `${weight} ${unit}${move.tool === 'dumbbells' ? ' each hand' : ''}`;
}

/** Whether the first workout should wait for a clinician's view. */
export const toldToCheck = (a: Answers) => a.health === 'yes' || (a.areas.length > 0 && (a.worsening === 'yes' || a.worsening === 'unsure'));
/** The same, or a follow-up about a sore area that was never answered. */
export const shouldCheckFirst = (a: Answers) => toldToCheck(a) || (a.areas.length > 0 && a.worsening !== 'no');

/** The meeting's order for these answers: follow-up questions appear only when they apply. */
export function route(a: Answers): ScreenId[] {
  return SCREENS.map((s) => s.id).filter((id) => {
    if (id === 'lift') return a.gear.includes('dumbbells') || a.gear.includes('machines');
    if (id === 'careful-check') return a.areas.length > 0;
    if (id === 'careful-pause') return a.areas.length > 0 && (a.worsening === 'yes' || a.worsening === 'unsure');
    return true;
  });
}

/** Whether the meeting can move on, and what is still needed. */
export function ready(id: ScreenId, a: Answers): string | null {
  switch (id) {
    case 'want': return a.want ? null : 'Choose the one that matters most';
    case 'sign': return a.sign !== null ? null : 'Choose one to look out for';
    case 'experience': return a.experience ? null : 'Choose the closest';
    case 'place': return !a.place ? 'Choose a place' : a.gear.length ? null : 'Choose what’s there';
    case 'lift': return a.lift ? null : 'Choose the closest';
    case 'week': return a.days.length ? null : 'Choose at least one day';
    case 'missed': return a.missed ? null : 'Choose one';
    case 'careful': return a.areasDone && a.areasDone !== 'skipped' ? null : 'Choose any, or skip';
    case 'careful-check': return a.worsening && a.worsening !== 'skipped' ? null : 'Choose one, or skip';
    case 'health': return a.health && a.health !== 'skipped' ? null : 'Choose one, or skip';
    case 'age': return a.age && a.age !== 'skipped' ? null : 'Choose one, or skip';
    default: return null;
  }
}
