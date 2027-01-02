// The coach behind live coaching. The workout screen owns how it looks; everything it needs comes from here.
export { callOutAt, slowFor, slowLength, type CallOut, type CallSet, type Slow } from './callouts';
export { walkFor } from './scripts';
export { liveAs, useLiveCoach, type Ended, type Hears, type Line, type LiveActs, type LiveCoach, type Mic } from './useLiveCoach';
export { liveStates } from './moments';
export { hearsWords, LIMIT, type Why } from './session';
