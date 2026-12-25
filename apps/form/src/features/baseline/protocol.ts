// The starting check as data: its parts, the easier ways to do each one, and every line the guide says.
// Every number comes from `CheckLimits`, so a reviewed set can replace the draft one without touching a screen. They are
// places to stop for comfort. None is a target, a score or a published standard.
import type { InjuryArea } from '../onboarding/model';

export type StepId = 'sit-stand' | 'push-up' | 'side-hold-left' | 'side-hold-right' | 'squat-front' | 'squat-side';
export type Way = 'to-chair' | 'with-hands' | 'counter' | 'seated' | 'wall' | 'bench' | 'floor' | 'feet' | 'knees' | 'free';
/** `id` never changes, so a recorded voice can be matched to a line later. `text` is what the screen shows and the current voice says. */
export type GuideLine = { readonly id: string; readonly text: string };
/**
 * Where a part can be felt working. This is what the person says, not a measurement, and it is asked apart from pain.
 * Saved by position, so new places may only be added at the end.
 */
export const EFFORT_PLACES = [
  { key: 'front_thighs', label: 'Front of thighs' }, { key: 'back_thighs', label: 'Back of thighs' }, { key: 'buttocks', label: 'Buttocks' },
  { key: 'calves', label: 'Calves' }, { key: 'lower_back', label: 'Lower back' }, { key: 'hips', label: 'Hips' }, { key: 'waist', label: 'Side of the waist' },
  { key: 'stomach', label: 'Stomach' }, { key: 'chest', label: 'Chest' }, { key: 'shoulders', label: 'Shoulders' }, { key: 'arms', label: 'Arms' },
  { key: 'elsewhere', label: 'Somewhere else' }, { key: 'nothing', label: 'Not much' }, { key: 'unsure', label: 'Not sure' },
] as const;
export type EffortPlace = (typeof EFFORT_PLACES)[number]['key'];
/** The places offered for a part, in the order shown. Every part can be answered with somewhere else, not much or not sure. */
export const placesFor = (step: Step) => [...step.places, 'elsewhere' as const, 'nothing' as const, 'unsure' as const]
  .map((key) => EFFORT_PLACES.find((place) => place.key === key)!);
export type WayOption = { readonly way: Way; readonly title: string; readonly detail: string; readonly setup: string };
export type Step = {
  readonly id: StepId;
  readonly kind: 'hold' | 'reps';
  readonly title: string;
  /** Offered from the notes, never part of the check itself. */
  readonly extra: boolean;
  /** Places this part is usually felt. */
  readonly places: readonly EffortPlace[];
  /** Said and shown after the setup line. */
  readonly cue: string;
  readonly ways: readonly WayOption[];
  /** Where the part starts, and where it starts for someone who told us about a sore spot. Any other way can be picked. */
  readonly startsWith: { readonly usual: Way; readonly sore: Way };
  /** Seconds or repetitions after which the app says to rest. Null: only the person decides. */
  readonly stopsAt: number | null;
  /** The largest number that can be entered, so a slip does not save something impossible. */
  readonly most: number;
  /** The camera can only help with a squat seen from the side. */
  readonly camera: boolean;
};
export type Protocol = { readonly version: number; readonly getReady: readonly number[]; readonly steps: readonly Step[] };
export type CheckLimits = {
  readonly version: number;
  readonly holdStopsAt: number | null;
  readonly repsStopAt: number | null;
  readonly mostSeconds: number;
  readonly mostReps: number;
  readonly getReady: readonly number[];
};
/** Draft values chosen for a short, comfortable check. They still need a clinical review. */
export const DRAFT_LIMITS: CheckLimits = { version: 1, holdStopsAt: 30, repsStopAt: 8, mostSeconds: 600, mostReps: 100, getReady: [5, 10, 20] };

const REPS_CUE = 'Go at your own pace. Stop while you could still do a few more.';

export function startingCheck(limits: CheckLimits = DRAFT_LIMITS): Protocol {
  const reps = { kind: 'reps' as const, cue: REPS_CUE, stopsAt: limits.repsStopAt, most: limits.mostReps };
  const hold = (side: 'left' | 'right'): Step => ({
    id: `side-hold-${side}`, kind: 'hold', title: `Side plank, ${side} side`, extra: false, camera: false,
    places: ['waist', 'stomach', 'hips', 'shoulders', 'lower_back'],
    cue: 'Breathe normally. Stop while you could still hold a little longer.', stopsAt: limits.holdStopsAt, most: limits.mostSeconds,
    startsWith: { usual: 'knees', sore: 'wall' },
    ways: [
      { way: 'wall', title: 'Standing at a wall', detail: 'No getting down on the floor',
        setup: `Stand with your ${side} side to a wall. Put your ${side} forearm on it. Step your feet away a little and lean in.` },
      { way: 'knees', title: 'On your knees', detail: 'Forearm and bent knees on the floor',
        setup: `Lie on your ${side} side with your knees bent. Put your ${side} elbow under your shoulder. Lift your hips and keep your knees down.` },
      { way: 'feet', title: 'On your feet', detail: 'Forearm and feet on the floor',
        setup: `Lie on your ${side} side. Put your ${side} elbow under your shoulder and stack your feet. Lift your hips.` },
      { way: 'seated', title: 'Sitting down', detail: 'In a sturdy chair, beside a table',
        setup: `Sit tall. Rest your ${side} forearm on a table beside you. Press down gently and hold.` },
    ],
  });
  const squat = (view: 'front' | 'side'): Step => {
    const face = view === 'front' ? 'Face forward.' : 'Turn a quarter turn, so you are side-on.';
    return {
      ...reps, id: `squat-${view}`, title: view === 'front' ? 'Squats, facing forward' : 'Squats, side-on', extra: true, camera: view === 'side', places: ['front_thighs', 'back_thighs', 'buttocks', 'calves', 'lower_back'],
      startsWith: { usual: 'counter', sore: 'to-chair' },
      ways: [
        { way: 'to-chair', title: 'To a chair', detail: 'Sit down, then stand back up',
          setup: `${face} Stand in front of a sturdy chair. Sit down slowly, then stand up.` },
        { way: 'counter', title: 'Holding on', detail: 'A counter or something else that won’t move',
          setup: `${face} Hold on to something that won’t move. Sit back and down as far as is comfortable, then stand up.` },
        { way: 'free', title: 'No support', detail: 'Hands wherever feels steady',
          setup: `${face} Stand with your feet about shoulder width apart. Sit back and down as far as is comfortable, then stand up.` },
      ],
    };
  };
  return {
    version: limits.version, getReady: limits.getReady,
    steps: [
      { ...reps, id: 'sit-stand', title: 'Sit and stand', extra: false, camera: false, places: ['front_thighs', 'back_thighs', 'buttocks', 'calves', 'lower_back'], startsWith: { usual: 'to-chair', sore: 'with-hands' },
        ways: [
          { way: 'with-hands', title: 'From a chair, using your hands', detail: 'Push up from the seat or armrests',
            setup: 'Sit in a sturdy chair with your feet flat. Push up with your hands to stand. Sit back down slowly.' },
          { way: 'to-chair', title: 'From a chair', detail: 'No hands',
            setup: 'Sit in a sturdy chair with your feet flat. Stand up. Sit back down slowly.' },
          { way: 'counter', title: 'Squat holding on', detail: 'A counter or something else that won’t move',
            setup: 'Hold on to something that won’t move. Sit back and down as far as is comfortable, then stand up.' },
          { way: 'seated', title: 'Staying seated', detail: 'Straighten one knee, then the other',
            setup: 'Sit tall in a sturdy chair. Straighten one knee and lower it, then the other. Count both as one.' },
        ] },
      { ...reps, id: 'push-up', title: 'Push-ups', extra: false, camera: false, places: ['chest', 'shoulders', 'arms', 'stomach', 'lower_back'], startsWith: { usual: 'counter', sore: 'wall' },
        ways: [
          { way: 'wall', title: 'Against a wall', detail: 'The easiest. Higher hands make it lighter',
            setup: 'Stand an arm’s length from a wall with your hands on it at chest height. Bend your elbows to bring your chest closer, then push away.' },
          { way: 'counter', title: 'On a counter', detail: 'Hands about waist height',
            setup: 'Put your hands on the edge of a counter that won’t move. Walk your feet back. Bend your elbows to lower your chest, then push away.' },
          { way: 'bench', title: 'On a bench or sofa', detail: 'Hands about knee height',
            setup: 'Put your hands on something low that won’t slide. Walk your feet back. Bend your elbows to lower your chest, then push away.' },
          { way: 'floor', title: 'On the floor', detail: 'From your knees or feet',
            setup: 'Put your hands on the floor under your shoulders. Keep your body in one line. Lower your chest, then push away.' },
          { way: 'seated', title: 'Sitting down', detail: 'Pushing on a heavy table',
            setup: 'Sit facing a table that won’t move, with your hands on its edge. Lean in by bending your elbows, then push away.' },
        ] },
      hold('left'), hold('right'), squat('front'), squat('side'),
    ],
  };
}
export const STARTING_CHECK: Protocol = startingCheck();

export const stepOf = (protocol: Protocol, id: StepId): Step => protocol.steps.find((step) => step.id === id)!;
export const wayOf = (step: Step, way: Way): WayOption => step.ways.find((option) => option.way === way) ?? step.ways[0]!;
export const firstWay = (step: Step, areas: readonly InjuryArea[]): Way => (areas.length ? step.startsWith.sore : step.startsWith.usual);

/** Everything said before a part starts, in order. */
export function setupLines(step: Step, way: Way): GuideLine[] {
  return [
    { id: `${step.id}.setup.${way}`, text: wayOf(step, way).setup },
    { id: `${step.kind}.cue`, text: step.cue },
    ...(step.stopsAt === null ? [] : [step.kind === 'hold'
      ? { id: `hold.limit.${step.stopsAt}`, text: `We’ll stop you at ${step.stopsAt} seconds.` }
      : { id: `reps.limit.${step.stopsAt}`, text: `Do up to ${step.stopsAt}, then rest.` }]),
  ];
}

export const LINES = {
  getReady: { id: 'timer.ready', text: 'Get into position.' },
  start: { id: 'timer.start', text: 'Start.' },
  enough: { id: 'enough', text: 'That’s enough. Rest.' },
} as const satisfies Record<string, GuideLine>;
