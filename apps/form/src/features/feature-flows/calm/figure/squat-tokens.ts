// The twelve renders in squat-strip.webp, from standing to the lowest point, and how high the hip and knee joints are in each one, as
// shares of the picture's height. The numbers come from the same solved poses the pictures were made from.
export const SQUAT_FRAMES = 12;
/** Width of one render for each point of height. */
export const SQUAT_RATIO = 0.5900;
/** The single picture used on the copied workout screen, width for each point of height. */
export const SQUAT_LOW_RATIO = 1.1501;
export const SQUAT_POINTS: readonly { hip: number; knee: number }[] = [
  { hip: 0.4840, knee: 0.7087 },
  { hip: 0.5060, knee: 0.7195 },
  { hip: 0.5280, knee: 0.7265 },
  { hip: 0.5503, knee: 0.7322 },
  { hip: 0.5723, knee: 0.7370 },
  { hip: 0.5945, knee: 0.7410 },
  { hip: 0.6165, knee: 0.7440 },
  { hip: 0.6385, knee: 0.7460 },
  { hip: 0.6608, knee: 0.7468 },
  { hip: 0.6828, knee: 0.7465 },
  { hip: 0.7047, knee: 0.7453 },
  { hip: 0.7268, knee: 0.7425 },
];
