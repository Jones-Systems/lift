// The twelve renders in squat-strip.webp, from standing to the lowest point, and how high the hip and knee joints are in each one, as
// shares of the picture's height. The numbers come from the same solved poses the pictures were made from.
export const SQUAT_FRAMES = 12;
/** Width of one render for each point of height. */
export const SQUAT_RATIO = 0.5906;
/** The single picture used on the copied workout screen, width for each point of height. */
export const SQUAT_LOW_RATIO = 1.0944;
export const SQUAT_POINTS: readonly { hip: number; knee: number }[] = [
  { hip: 0.4845, knee: 0.7087 },
  { hip: 0.5062, knee: 0.7195 },
  { hip: 0.5282, knee: 0.7262 },
  { hip: 0.5505, knee: 0.7320 },
  { hip: 0.5725, knee: 0.7370 },
  { hip: 0.5945, knee: 0.7408 },
  { hip: 0.6165, knee: 0.7438 },
  { hip: 0.6388, knee: 0.7458 },
  { hip: 0.6608, knee: 0.7468 },
  { hip: 0.6828, knee: 0.7465 },
  { hip: 0.7047, knee: 0.7450 },
  { hip: 0.7265, knee: 0.7422 },
];
