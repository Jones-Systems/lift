/** Coordinates are metres. +Y is up, +X is forward and +Z is the athlete's right. */
export type Point = readonly [number, number, number];
export type Limb = {
  shoulder: Point; elbow: Point; wrist: Point; grip: Point;
  hip: Point; knee: Point; ankle: Point; toe: Point;
};
export type Pose = {
  left: Limb; right: Limb;
  pelvis: Point; ribcage: Point; neck: Point; head: Point;
  forward: Point; // Unit vector from the face toward the gaze target.
  weights: { center: Point; axis: Point }[]; // Each dumbbell's long axis.
  support?: { center: Point; size: Point }; // Optional bench or wall.
};
export type Movement =
  | 'goblet-squat' | 'floor-press' | 'supported-row' | 'dumbbell-hinge'
  | 'calf-raise' | 'bodyweight-squat' | 'push-up' | 'split-squat'
  | 'dead-bug' | 'wall-push-up' | 'overhead-press' | 'glute-bridge'
  | 'forearm-plank' | 'bicep-curl';

export type Clip = {
  durationMs: number;
  /** Camera target and visible vertical metres at a square aspect ratio. */
  target: Point;
  span: number;
  /** Degrees from side view (+Z) toward frontal (+X). */
  azimuth: number;
  /** Deterministic, continuous over a complete normalized cycle. */
  pose: (phase: number) => Pose;
};
export type AthleteProps = {
  movement: Movement;
  playing: boolean;
  speed?: number;
  mirrored?: boolean;
  /** Override automatic playback for key poses and scrubbing. */
  phase?: number;
  angle?: number;
  /** Drag sideways to look around the figure. */
  turnable?: boolean;
  /** Turn into place when the figure first appears. */
  enter?: boolean;
  variant: 'harbor' | 'tempo';
  /** Screen-reader description of the movement. */
  label: string;
  /** One full movement has just played. Time spent paused, covered or in the background never counts. */
  onLap?: () => void;
  /** The moving figure cannot be drawn, so a still picture has taken its place. */
  onFail?: () => void;
};
