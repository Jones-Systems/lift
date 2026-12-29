// Pictures drawn from the 3D person in athlete3d, one set for each movement.
export const pictures = {
  squat: { start: require('./squat-start.webp'), far: require('./squat-far.webp'), small: require('./squat-small.webp') },
  goblet: { start: require('./goblet-start.webp'), far: require('./goblet-far.webp'), small: require('./goblet-small.webp') },
  wallpush: { start: require('./wallpush-start.webp'), far: require('./wallpush-far.webp'), small: require('./wallpush-small.webp') },
  press: { start: require('./press-start.webp'), far: require('./press-far.webp'), small: require('./press-small.webp') },
  row: { start: require('./row-start.webp'), far: require('./row-far.webp'), small: require('./row-small.webp') },
  bridge: { start: require('./bridge-start.webp'), far: require('./bridge-far.webp'), small: require('./bridge-small.webp') },
  calf: { start: require('./calf-start.webp'), far: require('./calf-far.webp'), small: require('./calf-small.webp') },
  deadbug: { start: require('./deadbug-start.webp'), far: require('./deadbug-far.webp'), small: require('./deadbug-small.webp') },
  hinge: { start: require('./hinge-start.webp'), far: require('./hinge-far.webp'), small: require('./hinge-small.webp') },
  curl: { start: require('./curl-start.webp'), far: require('./curl-far.webp'), small: require('./curl-small.webp') },
  push: { start: require('./push-start.webp'), far: require('./push-far.webp'), small: require('./push-small.webp') },
  overhead: { start: require('./overhead-start.webp'), far: require('./overhead-far.webp'), small: require('./overhead-small.webp') },
  split: { start: require('./split-start.webp'), far: require('./split-far.webp'), small: require('./split-small.webp') },
  plank: { start: require('./plank-start.webp'), far: require('./plank-far.webp'), small: require('./plank-small.webp') },
  stand: { start: require('./stand-start.webp'), far: require('./stand-far.webp'), small: require('./stand-small.webp') },
  breathe: { start: require('./stand-start.webp'), far: require('./stand-far.webp'), small: require('./stand-small.webp') },
  cheer: { start: require('./stand-start.webp'), far: require('./stand-far.webp'), small: require('./stand-small.webp') },
} as const;

/** The same people with empty hands, for a set done without weights. */
export const unloaded = {
  press: { start: require('./press-empty-start.webp'), far: require('./press-empty-far.webp'), small: require('./press-empty-small.webp') },
  row: { start: require('./row-empty-start.webp'), far: require('./row-empty-far.webp'), small: require('./row-empty-small.webp') },
  hinge: { start: require('./hinge-empty-start.webp'), far: require('./hinge-empty-far.webp'), small: require('./hinge-empty-small.webp') },
  overhead: { start: require('./overhead-empty-start.webp'), far: require('./overhead-empty-far.webp'), small: require('./overhead-empty-small.webp') },
} as const;

/** Each of the three standing easy, for moments without an exercise. */
export const standing = {
  a: { start: require('./stand-start.webp'), far: require('./stand-far.webp'), small: require('./stand-small.webp') },
  b: { start: require('./stand-b-start.webp'), far: require('./stand-b-far.webp'), small: require('./stand-b-small.webp') },
  c: { start: require('./stand-c-start.webp'), far: require('./stand-c-far.webp'), small: require('./stand-c-small.webp') },
} as const;
