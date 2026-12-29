// Exercises are data only. To add one, add its JSON file here; the tests audit every entry.
import backSquat from './back-squat.json';
import benchPress from './bench-press.json';
import bentOverRow from './bent-over-row.json';
import bicepsCurl from './biceps-curl.json';
import calfRaise from './calf-raise.json';
import deadlift from './deadlift.json';
import lateralRaise from './lateral-raise.json';
import overheadPress from './overhead-press.json';
import pullUp from './pull-up.json';
import pushUp from './push-up.json';
import reverseLunge from './reverse-lunge.json';
import romanianDeadlift from './romanian-deadlift.json';

// Typed as unknown on purpose: parseExercise is the only way from a file to an Exercise.
export const EXERCISE_FILES: Readonly<Record<string, unknown>> = {
  'back-squat': backSquat,
  'bench-press': benchPress,
  'bent-over-row': bentOverRow,
  'biceps-curl': bicepsCurl,
  'calf-raise': calfRaise,
  'deadlift': deadlift,
  'lateral-raise': lateralRaise,
  'overhead-press': overheadPress,
  'pull-up': pullUp,
  'push-up': pushUp,
  'reverse-lunge': reverseLunge,
  'romanian-deadlift': romanianDeadlift,
};
