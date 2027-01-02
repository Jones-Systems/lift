// The one contract between the flow and the 3D body. The flow never touches the engine: it says which pose, which
// muscles, where the camera stands and which part of the screen is free, and the stage does the rest.

/** Muscle groups as the model names them, left and right together. */
export type Group =
  | 'abs' | 'adductors' | 'biceps' | 'calves' | 'cuff' | 'deltFront' | 'deltRear' | 'deltSide' | 'erectors' | 'forearm'
  | 'gluteMax' | 'gluteMed' | 'hams' | 'lats' | 'neck' | 'obliques' | 'pecs' | 'quads' | 'serratus' | 'shin'
  | 'trapLower' | 'trapMid' | 'trapUpper' | 'triceps';

/** What the body does. `stand` is a quiet standing pose. The rest are movements, bodyweight ones without any equipment. */
export type PoseId =
  | 'stand' | 'sit-to-stand' | 'bodyweight-hinge' | 'step-back-lunge' | 'bodyweight-calf-raise' | 'reach-up' | 'standing-row'
  | 'back-squat' | 'bench-press' | 'bent-over-row' | 'biceps-curl' | 'calf-raise' | 'deadlift' | 'lateral-raise'
  | 'overhead-press' | 'pull-up' | 'push-up' | 'reverse-lunge' | 'romanian-deadlift';

/** Where the camera stands. It always travels there along an arc round the body, never cuts. */
export type Shot = Readonly<{
  /** Degrees round the body: 0 is the front, 90 its left side, 180 the back. */ turn: number;
  /** Degrees above level. */ tilt?: number;
  /** 1 shows the whole body, 2 about half of it. */ close?: number;
  /** Which height of the body sits in the middle when closer than 1. */ on?: 'whole' | 'head' | 'chest' | 'hips' | 'knees' | 'feet';
}>;

export type StageLook = 'gallery' | 'clear';
/** The colour of the light on the wall. All three are equally light, so words keep their contrast. */
export type StageWall = 'green' | 'sea' | 'dusk';

/** Plain things a person has at hand: a dumbbell in each hand instead of a bar, a kitchen counter to push up from, a stair under the front foot, a band fixed to a post ahead. */
export type StageGear = 'dumbbells' | 'counter' | 'step' | 'band';

/** One small mark standing on the body, such as an area to go easy on. */
export type JointId = 'neck' | 'shoulder' | 'upper-back' | 'lower-back' | 'elbow-wrist' | 'hip' | 'knee' | 'ankle-foot';

export type BodyStageProps = Readonly<{
  pose: PoseId;
  /** `play` repeats the movement at an easy pace; `hold` keeps the moment `at` (0 start, 1 the far end). */
  mode: 'play' | 'hold';
  at?: number;
  /** Main muscles and helping muscles. Independent of the pose: any muscle can be lit on any pose. */
  main: readonly Group[];
  help: readonly Group[];
  /** 0 to 1: how strongly the lit muscles show. Default 1. */
  strength?: number;
  /** Where the pose has no use for it, nothing changes. `counter` belongs to `push-up`, `step` to `step-back-lunge`, `band` to `standing-row`. */
  gear?: StageGear | null;
  shot: Shot;
  look: StageLook;
  /** Changes slowly, as light does over a day. Default `green`. */
  wall?: StageWall;
  /** Points at the top and bottom covered by words. The body is framed between them; the wall fills the whole screen. */
  top: number;
  bottom: number;
  /** The same for words standing beside the body. Default 0. */
  left?: number;
  right?: number;
  /** Names with thin leader lines for lit groups. At most three show at once. */
  names?: boolean;
  /** 1 to 1.4: how large the names are, for people who read larger type. Default 1. */
  textScale?: number;
  /** Joints marked by a soft ring of light on the body. */
  joints?: readonly JointId[];
  reduceMotion: boolean;
  /** Spoken description of what is on screen. */
  label: string;
  testID?: string;
  /** A tap (not a drag) on the body: the muscle group under the finger and the nearest joint. */
  onPick?: (pick: { group: Group | null; joint: JointId | null }) => void;
  /** First time a finger turns the body. */
  onTurn?: () => void;
  /** Whether the live 3D body is on screen (false: the still picture stands in). */
  onLive?: (live: boolean) => void;
}>;
