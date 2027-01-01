// What people really have, by place. Each thing says what it lets the first plan do; the big machines wait until the
// app knows someone's starting strength, and that is said rather than hidden.
import type { PoseId, Tool } from './model';

export type Place = 'home' | 'gym' | 'outdoors';
export const PLACES: readonly { id: Place; title: string; detail: string; pose: PoseId }[] = [
  { id: 'home', title: 'Home', detail: 'With nothing at all, or whatever you own', pose: 'sit-to-stand' },
  { id: 'gym', title: 'Gym', detail: 'Weights, benches and machines', pose: 'goblet-squat' },
  { id: 'outdoors', title: 'Outdoors', detail: 'A park, a yard, a bench or some steps', pose: 'incline-push-up' },
];

export type Gear = 'chair' | 'step' | 'mat' | 'dumbbells' | 'adjustable' | 'kettlebell' | 'barbell' | 'cuffs' | 'bands' | 'straps' | 'pullup' | 'bench' | 'tower' | 'cable' | 'trainer' | 'smart' | 'legpress' | 'rack' | 'bike' | 'rower' | 'treadmill' | 'parkbench' | 'steps' | 'parkbar';
/** `word` is how a sentence names it. `tool` is what the plan can use now; `later` comes in after the first workouts. */
export const GEAR: Readonly<Record<Gear, Readonly<{ label: string; word: string; tool?: Exclude<Tool, 'none'>; later?: true; warm?: string }>>> = {
  chair: { label: 'A sturdy chair', word: 'chair', tool: 'chair' },
  step: { label: 'A step or low stair', word: 'step', tool: 'step' },
  mat: { label: 'Exercise mat', word: 'mat' },
  dumbbells: { label: 'Dumbbells', word: 'dumbbells', tool: 'dumbbells' },
  adjustable: { label: 'Adjustable dumbbells', word: 'adjustable dumbbells', tool: 'dumbbells' },
  kettlebell: { label: 'Kettlebell', word: 'kettlebell', tool: 'kettlebell' },
  barbell: { label: 'Barbell and plates', word: 'barbell', later: true },
  cuffs: { label: 'Ankle or wrist weights', word: 'ankle weights', later: true },
  bands: { label: 'Resistance bands', word: 'bands', tool: 'bands' },
  straps: { label: 'Suspension straps', word: 'suspension straps', later: true },
  pullup: { label: 'Pull-up bar', word: 'pull-up bar', later: true },
  bench: { label: 'Weight bench', word: 'bench', tool: 'bench' },
  tower: { label: 'Weight-stack home gym', word: 'home gym', tool: 'cable' },
  cable: { label: 'Cable machine', word: 'cable machine', tool: 'cable' },
  trainer: { label: 'Full-body trainer', word: 'full-body trainer', tool: 'cable' },
  smart: { label: 'Wall-mounted smart trainer', word: 'wall trainer', tool: 'cable' },
  legpress: { label: 'Leg press', word: 'leg press', later: true },
  rack: { label: 'Squat rack', word: 'squat rack', later: true },
  bike: { label: 'Exercise bike', word: 'bike', warm: 'exercise bike' },
  rower: { label: 'Rowing machine', word: 'rowing machine', warm: 'rowing machine' },
  treadmill: { label: 'Treadmill', word: 'treadmill', warm: 'treadmill' },
  parkbench: { label: 'A bench', word: 'bench', tool: 'bench' },
  steps: { label: 'Steps or a curb', word: 'step', tool: 'step' },
  parkbar: { label: 'A bar to hang from', word: 'bar', later: true },
};

export type GearGroup = Readonly<{ title: string; items: readonly Gear[] }>;
export const GEAR_BY_PLACE: Readonly<Record<Place, readonly GearGroup[]>> = {
  home: [
    { title: 'Around the house', items: ['chair', 'step', 'mat'] },
    { title: 'Weights and bands', items: ['dumbbells', 'adjustable', 'kettlebell', 'barbell', 'cuffs', 'bands', 'straps'] },
    { title: 'Benches and machines', items: ['bench', 'tower', 'cable', 'trainer', 'smart', 'rack', 'pullup', 'bike', 'rower', 'treadmill'] },
  ],
  gym: [
    { title: 'Weights and benches', items: ['dumbbells', 'kettlebell', 'barbell', 'bench', 'rack', 'bands', 'step', 'mat'] },
    { title: 'Machines', items: ['cable', 'legpress', 'trainer', 'pullup', 'bike', 'rower', 'treadmill'] },
  ],
  outdoors: [
    { title: 'Where you go', items: ['parkbench', 'steps', 'parkbar'] },
    { title: 'What you bring', items: ['bands', 'dumbbells', 'kettlebell', 'mat', 'straps'] },
  ],
};
/** What most gyms have. Someone who picks the gym starts from this and takes off what theirs lacks. */
export const USUAL_GYM: readonly Gear[] = ['dumbbells', 'kettlebell', 'barbell', 'bench', 'rack', 'step', 'mat', 'cable', 'legpress', 'bike', 'rower', 'treadmill'];

export function toolsOf(gear: readonly Gear[]): readonly Tool[] {
  return [...new Set(gear.flatMap((id) => GEAR[id].tool ?? []))];
}

const WORDS: readonly [Gear, RegExp][] = [
  ['adjustable', /adjustable/], ['dumbbells', /dumb ?bells?|hand weights|free weights/], ['kettlebell', /kettle ?bells?/], ['barbell', /bar ?bells?\b|weight plates|\bplates\b/], ['cuffs', /(ankle|wrist) weights|cuffs/], ['bands', /\bbands?\b/],
  ['straps', /straps|suspension|trx/], ['pullup', /pull.?up bar|chin.?up bar/], ['cable', /cables?( machine)?\b/], ['tower', /home gym|weight stack|multi.?gym|bowflex/], ['trainer', /full.?body (trainer|machine)|functional trainer|total gym/], ['smart', /smart (trainer|gym)|wall.?mounted|tonal/],
  ['legpress', /leg press/], ['rack', /rack/], ['bike', /\bbike|cycle/], ['rower', /\brow(er|ing)/], ['treadmill', /treadmill/], ['mat', /\bmat\b/], ['chair', /\bchair/], ['steps', /\bsteps|curb|stairs/], ['step', /\bstep|stair/], ['parkbench', /\bbench/], ['bench', /\bbench/], ['parkbar', /\bbar\b|monkey bars/],
];
export function gearIn(text: string, place: Place): Gear[] {
  const said = text.toLowerCase();
  const here = GEAR_BY_PLACE[place].flatMap((group) => group.items);
  return WORDS.filter(([id, pattern]) => here.includes(id) && pattern.test(said)).map(([id]) => id);
}
