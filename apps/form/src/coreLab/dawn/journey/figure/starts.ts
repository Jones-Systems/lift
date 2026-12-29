// The pose each repeat begins in, for the moment before the live person takes over. The movements that are not here begin
// in the pose of their usual still. Smaller than those, because nobody sees one for longer than a blink.
import type { MoveId } from '../../../athlete3d/moves';

export const STARTS: Partial<Record<MoveId, number>> = {
  squat: require('./stills/start/squat.webp'), goblet: require('./stills/start/goblet.webp'), wallpush: require('./stills/start/wallpush.webp'), press: require('./stills/start/press.webp'),
  row: require('./stills/start/row.webp'), bridge: require('./stills/start/bridge.webp'), calf: require('./stills/start/calf.webp'), deadbug: require('./stills/start/deadbug.webp'),
  hinge: require('./stills/start/hinge.webp'), curl: require('./stills/start/curl.webp'), push: require('./stills/start/push.webp'), split: require('./stills/start/split.webp'),
  overhead: require('./stills/start/overhead.webp'), cheer: require('./stills/start/cheer.webp'), chair: require('./stills/start/chair.webp'),
};
