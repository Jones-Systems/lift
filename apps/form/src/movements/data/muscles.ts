import type { Muscle, MovementItem } from '../contract';

/** Each muscle in everyday words, its proper name, and where it turns up in a day. */
export const muscles: Record<Muscle, { name: string; short: string; proper: string; daily: string }> = {
  'front-thighs': { name: 'Front of the thighs', short: 'Front thighs', proper: 'Quadriceps', daily: 'Getting up from a chair, climbing stairs and lowering yourself slowly.' },
  'back-thighs': { name: 'Back of the thighs', short: 'Back thighs', proper: 'Hamstrings', daily: 'Bending to pick something up and walking uphill.' },
  glutes: { name: 'Glutes', short: 'Glutes', proper: 'Gluteus maximus and medius', daily: 'Standing up, climbing, and keeping your hips level as you walk.' },
  calves: { name: 'Calves', short: 'Calves', proper: 'Gastrocnemius and soleus', daily: 'Pushing off as you walk and rising to reach a high shelf.' },
  middle: { name: 'Core', short: 'Core', proper: 'Abdominals and obliques', daily: 'Keeping your trunk steady as you carry, reach and turn.' },
  'lower-back': { name: 'Lower back', short: 'Lower back', proper: 'Spinal erectors', daily: 'Staying upright and keeping your back long as you bend.' },
  'upper-back': { name: 'Upper back', short: 'Upper back', proper: 'Lats, trapezius and rhomboids', daily: 'Pulling a door open, carrying, and standing tall.' },
  shoulders: { name: 'Shoulders', short: 'Shoulders', proper: 'Deltoids', daily: 'Reaching up and lifting things away from your body.' },
  chest: { name: 'Chest', short: 'Chest', proper: 'Pectorals', daily: 'Pushing a heavy door and getting up off the floor.' },
  'front-arms': { name: 'Front of the arms', short: 'Front arms', proper: 'Biceps', daily: 'Lifting bags and pulling things toward you.' },
  'back-arms': { name: 'Back of the arms', short: 'Back arms', proper: 'Triceps', daily: 'Pushing up out of an armchair.' },
  forearms: { name: 'Forearms', short: 'Forearms', proper: 'Grip and wrist muscles', daily: 'Opening jars, holding a rail and carrying bags.' },
};

export type Part = 'most' | 'help' | 'steady';
export const parts: Part[] = ['most', 'help', 'steady'];
export const partName: Record<Part, string> = { most: 'Do most of the work', help: 'Help', steady: 'Hold you steady' };
type Works = Record<Part, Partial<Record<Muscle, string>>>;

/**
 * What each muscle does in each movement. General exercise knowledge in plain words: no amounts, because we have no measurements
 * to show. Not checked by a trainer or a clinician.
 */
export const works: Record<string, Works> = {
  'sit-to-stand': {
    most: { 'front-thighs': 'Straighten your knees as you rise and slow you on the way down.', glutes: 'Bring your hips forward until you stand tall.' },
    help: { 'back-thighs': 'Help your hips open as you stand.' },
    steady: { middle: 'Keeps your trunk firm as you lean forward.', calves: 'Keep your feet planted.' } },
  'bodyweight-squat': {
    most: { 'front-thighs': 'Bend and straighten your knees under your whole weight.', glutes: 'Lower your hips slowly, then drive them up.' },
    help: { 'back-thighs': 'Help your hips open as you stand.' },
    steady: { calves: 'Keep your heels down and your balance over your feet.', middle: 'Keeps your chest from tipping forward.', 'lower-back': 'Keeps your back long at the bottom.' } },
  'goblet-squat': {
    most: { 'front-thighs': 'Straighten your knees against the extra weight.', glutes: 'Drive your hips up from the bottom.' },
    help: { middle: 'Braces hard, because the weight sits in front of you.', 'back-thighs': 'Help your hips open as you stand.' },
    steady: { 'front-arms': 'Hold the dumbbell close to your chest.', 'upper-back': 'Keeps your chest up against the pull of the weight.', forearms: 'Grip the dumbbell.' } },
  'single-leg-sit': {
    most: { 'front-thighs': 'One thigh straightens your knee and slows you down alone.', glutes: 'Lift you up, and keep your hips level on one leg.' },
    help: { 'back-thighs': 'Help your hip open as you stand.' },
    steady: { middle: 'Keeps you from tipping to one side.', calves: 'Make small corrections at your ankle.' } },
  'single-leg-squat': {
    most: { 'front-thighs': 'One thigh lifts nearly all of you from the lowest point.', glutes: 'Drive you up and keep your hips from dropping to the side.' },
    help: { 'back-thighs': 'Help your hip open on the way up.', middle: 'Works hard to keep you over one foot.' },
    steady: { calves: 'Keep your heel down and your ankle steady.', 'lower-back': 'Keeps your back long at the bottom.' } },
  'wall-sit': {
    most: { 'front-thighs': 'Hold your knees bent the whole time without moving.' },
    help: { glutes: 'Share the hold at your hips.' },
    steady: { middle: 'Keeps your back flat on the wall.', calves: 'Keep your feet from sliding.' } },
  'step-up': {
    most: { 'front-thighs': 'Straighten your knee to lift you onto the step.', glutes: 'Bring your hips up over your foot.' },
    help: { 'back-thighs': 'Help your hip open as you rise.', calves: 'Push off a little from the back foot.' },
    steady: { middle: 'Keeps you upright while one foot is in the air.' } },
  'split-squat': {
    most: { 'front-thighs': 'The front thigh lowers you and lifts you back up.', glutes: 'Lift your hips on the front side.' },
    help: { 'back-thighs': 'Help the front hip open.' },
    steady: { calves: 'Hold your back heel up and your feet still.', middle: 'Keeps your chest over your hips.' } },
  'reverse-lunge': {
    most: { 'front-thighs': 'The front thigh takes your weight as you step back.', glutes: 'Pull you forward and up to standing.' },
    help: { 'back-thighs': 'Help bring your hips forward.' },
    steady: { middle: 'Keeps you tall while your foot travels.', calves: 'Cushion the back foot as it lands.' } },
  'calf-raise': {
    most: { calves: 'Lift your heels and lower them slowly.' }, help: {},
    steady: { middle: 'Keeps you rising straight up.' } },
  'single-leg-calf-raise': {
    most: { calves: 'One calf lifts your whole body at the ankle.' }, help: {},
    steady: { glutes: 'Keep your hips level on one leg.', middle: 'Keeps you from swaying.' } },
  'hip-hinge': {
    most: { 'back-thighs': 'Lengthen as you tip forward, then pull you back up.', glutes: 'Push your hips forward to stand.' }, help: {},
    steady: { 'lower-back': 'Keeps your back long as your chest comes forward.', middle: 'Keeps your trunk from sagging.' } },
  'dumbbell-hinge': {
    most: { 'back-thighs': 'Lengthen under the weight, then pull you up.', glutes: 'Push your hips forward to lift the weights.' },
    help: { 'lower-back': 'Works to hold your back long against the weight.' },
    steady: { 'upper-back': 'Keeps the weights close to your legs.', forearms: 'Grip the dumbbells.', middle: 'Keeps your trunk firm.' } },
  'single-leg-deadlift': {
    most: { 'back-thighs': 'One side lowers you and brings you back up.', glutes: 'Lift you, and stop your hips from turning.' }, help: {},
    steady: { middle: 'Keeps your trunk square to the floor.', calves: 'Make small corrections at your ankle.', 'lower-back': 'Keeps one long line from head to heel.' } },
  'glute-bridge': {
    most: { glutes: 'Lift your hips and hold them at the top.' },
    help: { 'back-thighs': 'Help lift from behind your knees.' },
    steady: { middle: 'Keeps your ribs down and your back from arching.' } },
  'bridge-march': {
    most: { glutes: 'Hold your hips up, one side at a time.' },
    help: { 'back-thighs': 'Help the foot that stays down.', middle: 'Keeps your hips level as you change feet.' },
    steady: { 'lower-back': 'Shares the hold along your back.' } },
  'single-leg-bridge': {
    most: { glutes: 'One side lifts your hips alone.' },
    help: { 'back-thighs': 'Help more, because one leg does the lifting.', middle: 'Stops your hips from dipping to one side.' },
    steady: { 'lower-back': 'Keeps your hips and ribs in line.' } },
  'side-leg-lift': {
    most: { glutes: 'The outer hip lifts one leg, and the other hip holds you up.' }, help: {},
    steady: { middle: 'Keeps you tall instead of leaning.', calves: 'Keep the standing ankle steady.' } },
  'wall-push-up': {
    most: { chest: 'Pushes you away from the wall.', 'back-arms': 'Straighten your elbows.' },
    help: { shoulders: 'The fronts of your shoulders help push.' },
    steady: { middle: 'Keeps you in one line from head to heels.' } },
  'incline-push-up': {
    most: { chest: 'Pushes your body away from the bench.', 'back-arms': 'Straighten your elbows.' },
    help: { shoulders: 'The fronts of your shoulders help push.' },
    steady: { middle: 'Keeps your hips from sagging.', glutes: 'Keep your legs and back in one line.' } },
  'knee-push-up': {
    most: { chest: 'Pushes your upper body off the floor.', 'back-arms': 'Straighten your elbows.' },
    help: { shoulders: 'The fronts of your shoulders help push.' },
    steady: { middle: 'Keeps one line from head to knees.', glutes: 'Keep your hips from bending.' } },
  'push-up': {
    most: { chest: 'Pushes most of your weight off the floor.', 'back-arms': 'Straighten your elbows.' },
    help: { shoulders: 'The fronts of your shoulders help push.', middle: 'Works harder, because only your hands and toes touch the floor.' },
    steady: { glutes: 'Keep your hips in line.', 'front-thighs': 'Keep your knees straight.' } },
  'one-arm-push-up': {
    most: { chest: 'One side pushes nearly everything off the floor.', 'back-arms': 'One arm straightens under your weight.', middle: 'Stops your whole body from twisting.' },
    help: { shoulders: 'The pushing shoulder helps and stays firm.' },
    steady: { glutes: 'Keep your hips square.', 'front-thighs': 'Keep your legs straight and wide.' } },
  'floor-press': {
    most: { chest: 'Presses the weights up over you.', 'back-arms': 'Straighten your elbows.' },
    help: { shoulders: 'The fronts of your shoulders help press.' },
    steady: { forearms: 'Keep your wrists over your elbows.' } },
  'supported-row': {
    most: { 'upper-back': 'Draws your elbow back and your shoulder blade in.' },
    help: { 'front-arms': 'Bend your elbow as you pull.', shoulders: 'The back of your shoulder helps pull.' },
    steady: { forearms: 'Grip the dumbbell.', middle: 'Keeps your trunk from turning.' } },
  'bent-over-row': {
    most: { 'upper-back': 'Draws both elbows back and your shoulder blades together.' },
    help: { 'front-arms': 'Bend your elbows as you pull.', shoulders: 'The backs of your shoulders help pull.' },
    steady: { 'lower-back': 'Holds you tipped forward the whole time.', 'back-thighs': 'Hold your hips back.', middle: 'Keeps your trunk still.', forearms: 'Grip the dumbbells.' } },
  'back-lift': {
    most: { 'lower-back': 'Lifts your chest off the floor.' },
    help: { 'upper-back': 'Draws your shoulders back.', glutes: 'Keep your legs and hips down.' },
    steady: { shoulders: 'Hold your arms just off the floor.' } },
  'long-arm-back-lift': {
    most: { 'lower-back': 'Lifts your chest and your long arms.', 'upper-back': 'Keeps your arms up and your shoulders back.' },
    help: { shoulders: 'Lift your arms in front of you.' },
    steady: { glutes: 'Keep your legs and hips down.' } },
  'reverse-fly': {
    most: { 'upper-back': 'Draws your shoulder blades together.', shoulders: 'The backs of your shoulders open your arms wide.' }, help: {},
    steady: { 'lower-back': 'Holds you tipped forward.', 'back-thighs': 'Hold your hips back.', middle: 'Keeps your trunk still.' } },
  'overhead-press': {
    most: { shoulders: 'Lift the weights from your shoulders to overhead.', 'back-arms': 'Straighten your elbows at the top.' },
    help: { 'upper-back': 'Turns your shoulder blades so your arms can go up.' },
    steady: { middle: 'Keeps your ribs over your hips.', forearms: 'Keep your wrists straight.' } },
  'side-raise': {
    most: { shoulders: 'The sides of your shoulders lift your arms.' },
    help: { 'upper-back': 'Helps your shoulder blades move as your arms rise.' },
    steady: { middle: 'Keeps you from swinging.', forearms: 'Hold the weights level.' } },
  'hammer-curl': {
    most: { 'front-arms': 'Bend your elbows to lift the weights.' },
    help: { forearms: 'Work more than in other curls, because your thumbs are on top.' },
    steady: { shoulders: 'Keep your upper arms still.', middle: 'Keeps you from leaning back.' } },
  'bicep-curl': {
    most: { 'front-arms': 'Bend your elbows to lift the weights.' }, help: {},
    steady: { forearms: 'Keep your wrists straight.', shoulders: 'Keep your upper arms still.', middle: 'Keeps you from leaning back.' } },
  'triceps-kickback': {
    most: { 'back-arms': 'Straighten your elbows behind you.' }, help: {},
    steady: { shoulders: 'Hold your upper arms up by your ribs.', 'upper-back': 'Keeps your shoulders from rounding.', 'lower-back': 'Holds you tipped forward.', middle: 'Keeps your trunk still.' } },
  'overhead-triceps': {
    most: { 'back-arms': 'Stretch long, then straighten your elbows overhead.' }, help: {},
    steady: { shoulders: 'Hold your upper arms up by your ears.', middle: 'Keeps your ribs over your hips.', forearms: 'Grip the weight.' } },
  'standing-march': {
    most: { middle: 'Keeps you tall while one foot is off the floor.', 'front-thighs': 'Help lift each knee.' },
    help: { glutes: 'Hold your hips level on the standing side.' },
    steady: { calves: 'Keep the standing ankle steady.' } },
  'suitcase-carry': {
    most: { middle: 'The side away from the weight stops you from leaning.', forearms: 'Keep hold of the weight.' },
    help: { shoulders: 'Carry the weight without dropping on one side.', glutes: 'Keep your hips level as you step.' },
    steady: { 'upper-back': 'Keeps your shoulders back.', calves: 'Steady each step.' } },
  'toe-taps': {
    most: { middle: 'Keeps your back settled on the floor as a leg lowers.' },
    help: { 'front-thighs': 'Help lower and lift each leg.' }, steady: {} },
  'dead-bug': {
    most: { middle: 'Keeps your back still while an arm and a leg reach away.' },
    help: { 'front-thighs': 'Help hold and lower each leg.' },
    steady: { shoulders: 'Hold your arms up.' } },
  'bird-dog': {
    most: { middle: 'Keeps your back level as you reach.', glutes: 'Lift your leg behind you.' },
    help: { 'lower-back': 'Holds your back long.', shoulders: 'Lift one arm, and hold you up on the other.' },
    steady: { 'upper-back': 'Keeps your chest from sinking.' } },
  'knee-plank': {
    most: { middle: 'Keeps your hips from sinking.' },
    help: { shoulders: 'Hold your chest up over your elbows.' },
    steady: { glutes: 'Keep your hips in line with your shoulders.' } },
  'forearm-plank': {
    most: { middle: 'Holds your whole body in one line.' },
    help: { shoulders: 'Hold your chest up over your elbows.', 'front-thighs': 'Keep your knees straight and off the floor.' },
    steady: { glutes: 'Keep your hips in line.' } },
  'plank-leg-lift': {
    most: { middle: 'Holds you level on three points instead of four.', glutes: 'Lift each leg behind you.' },
    help: { shoulders: 'Hold your chest up over your elbows.', 'front-thighs': 'Keep the standing knee straight.' },
    steady: { 'lower-back': 'Keeps your back from sagging as a leg lifts.' } },
};

export const inPart = (id: string, part: Part) => Object.keys(works[id]?.[part] ?? {}) as Muscle[];
export const partOf = (id: string, muscle: Muscle) => parts.find(part => muscle in works[id][part]);

/** "a, b and c" */
const listed = (words: string[]) => words.length < 2 ? words.join('') : words.slice(0, -1).join(', ') + ' and ' + words[words.length - 1];
const low = (muscle: Muscle) => muscles[muscle].name.toLowerCase();
const plural = (muscle: Muscle) => /s$/.test(muscles[muscle].name);
/** What a neighbour asks of the muscles that this one does not, in a sentence or two. Empty when it is the same work. */
export function difference(here: MovementItem, there: MovementItem): string {
  const rank = { most: 2, help: 1, steady: 0 } as const;
  const all = Object.keys(muscles) as Muscle[];
  const more: Muscle[] = [], less: Muscle[] = [], joins: Muscle[] = [], rests: Muscle[] = [];
  for (const muscle of all) {
    const a = partOf(here.id, muscle), b = partOf(there.id, muscle);
    if (a === b) continue;
    if (!a) joins.push(muscle); else if (!b) rests.push(muscle); else (rank[b] > rank[a] ? more : less).push(muscle);
  }
  const say = (who: Muscle[], one: string, many: string) => who.length ? `${listed(who.map(low))} ${who.length > 1 || plural(who[0]) ? many : one}` : '';
  const sentence = [say(more, 'does more', 'do more'), say(joins, 'joins in', 'join in'), say(less, 'does less', 'do less'), say(rests, 'can rest', 'can rest')].filter(Boolean).join('. ');
  return sentence && sentence.replace(/(^|\. )([a-z])/g, (_, dot: string, letter: string) => dot + letter.toUpperCase()) + '.';
}
