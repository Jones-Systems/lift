// One picture of every exercise in the pose that explains it best, drawn by the same renderer as the live person and framed
// by the same numbers (athlete3d/frames.ts), so one can take over from the other in place.
import type { MoveId } from '../../../athlete3d/moves';

export const STILLS: Record<MoveId, number> = {
  squat: require('./stills/squat.webp'), goblet: require('./stills/goblet.webp'), wallpush: require('./stills/wallpush.webp'), press: require('./stills/press.webp'), row: require('./stills/row.webp'),
  bridge: require('./stills/bridge.webp'), calf: require('./stills/calf.webp'), deadbug: require('./stills/deadbug.webp'), hinge: require('./stills/hinge.webp'), curl: require('./stills/curl.webp'), push: require('./stills/push.webp'),
  split: require('./stills/split.webp'), overhead: require('./stills/overhead.webp'), plank: require('./stills/plank.webp'), breathe: require('./stills/breathe.webp'), cheer: require('./stills/cheer.webp'), stand: require('./stills/stand.webp'), chair: require('./stills/chair.webp'),
};
