// Exercises are data only. To add one, add its JSON file here; the tests audit every entry.
import backSquat from './back-squat.json';
import benchPress from './bench-press.json';
import bentOverRow from './bent-over-row.json';
import bicepsCurl from './biceps-curl.json';
import bodyweightSquat from './bodyweight-squat.json';
import calfRaise from './calf-raise.json';
import deadBug from './dead-bug.json';
import deadlift from './deadlift.json';
import dumbbellCurl from './dumbbell-curl.json';
import dumbbellDeadlift from './dumbbell-deadlift.json';
import dumbbellPress from './dumbbell-press.json';
import floorPress from './floor-press.json';
import forearmPlank from './forearm-plank.json';
import gluteBridge from './glute-bridge.json';
import gobletSquat from './goblet-squat.json';
import lateralRaise from './lateral-raise.json';
import oneArmRow from './one-arm-row.json';
import overheadPress from './overhead-press.json';
import pullUp from './pull-up.json';
import pushUp from './push-up.json';
import reverseLunge from './reverse-lunge.json';
import romanianDeadlift from './romanian-deadlift.json';
import splitSquat from './split-squat.json';
import standingCalfRaise from './standing-calf-raise.json';
import wallPushUp from './wall-push-up.json';

// Typed as unknown on purpose: parseExercise is the only way from a file to an Exercise.
export const EXERCISE_FILES: Readonly<Record<string, unknown>> = {
  'back-squat': backSquat,
  'bench-press': benchPress,
  'bent-over-row': bentOverRow,
  'biceps-curl': bicepsCurl,
  'bodyweight-squat': bodyweightSquat,
  'calf-raise': calfRaise,
  'dead-bug': deadBug,
  'deadlift': deadlift,
  'dumbbell-curl': dumbbellCurl,
  'dumbbell-deadlift': dumbbellDeadlift,
  'dumbbell-press': dumbbellPress,
  'floor-press': floorPress,
  'forearm-plank': forearmPlank,
  'glute-bridge': gluteBridge,
  'goblet-squat': gobletSquat,
  'lateral-raise': lateralRaise,
  'one-arm-row': oneArmRow,
  'overhead-press': overheadPress,
  'pull-up': pullUp,
  'push-up': pushUp,
  'reverse-lunge': reverseLunge,
  'romanian-deadlift': romanianDeadlift,
  'split-squat': splitSquat,
  'standing-calf-raise': standingCalfRaise,
  'wall-push-up': wallPushUp,
};
