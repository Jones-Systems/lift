// Pictures of the live person, drawn by it and saved with the app: the start of each movement and its middle, for both people.
// A picture has the same square framing as the live one at rest. Draw them again when the person, a movement or a view changes.
import type { ImageSourcePropType } from 'react-native';
import type { MoveId } from './moves';
import type { Age } from './tokens';

type Pair = readonly [start: ImageSourcePropType, middle: ImageSourcePropType];
export const STILLS: Readonly<Record<Age, Readonly<Record<MoveId, Pair>>>> = {
  younger: {
    'chair-squat': [require('./assets/younger-chair-squat-start.webp'), require('./assets/younger-chair-squat-middle.webp')],
    'dumbbell-squat': [require('./assets/younger-dumbbell-squat-start.webp'), require('./assets/younger-dumbbell-squat-middle.webp')],
    'hip-hinge': [require('./assets/younger-hip-hinge-start.webp'), require('./assets/younger-hip-hinge-middle.webp')],
    'dumbbell-rdl': [require('./assets/younger-dumbbell-rdl-start.webp'), require('./assets/younger-dumbbell-rdl-middle.webp')],
    'raised-push-up': [require('./assets/younger-raised-push-up-start.webp'), require('./assets/younger-raised-push-up-middle.webp')],
    'dumbbell-row': [require('./assets/younger-dumbbell-row-start.webp'), require('./assets/younger-dumbbell-row-middle.webp')],
    'back-squat': [require('./assets/younger-back-squat-start.webp'), require('./assets/younger-back-squat-middle.webp')],
    'reverse-lunge': [require('./assets/younger-reverse-lunge-start.webp'), require('./assets/younger-reverse-lunge-middle.webp')],
    'calf-raise': [require('./assets/younger-calf-raise-start.webp'), require('./assets/younger-calf-raise-middle.webp')],
    'deadlift': [require('./assets/younger-deadlift-start.webp'), require('./assets/younger-deadlift-middle.webp')],
    'romanian-deadlift': [require('./assets/younger-romanian-deadlift-start.webp'), require('./assets/younger-romanian-deadlift-middle.webp')],
    'bench-press': [require('./assets/younger-bench-press-start.webp'), require('./assets/younger-bench-press-middle.webp')],
    'push-up': [require('./assets/younger-push-up-start.webp'), require('./assets/younger-push-up-middle.webp')],
    'overhead-press': [require('./assets/younger-overhead-press-start.webp'), require('./assets/younger-overhead-press-middle.webp')],
    'lateral-raise': [require('./assets/younger-lateral-raise-start.webp'), require('./assets/younger-lateral-raise-middle.webp')],
    'bent-over-row': [require('./assets/younger-bent-over-row-start.webp'), require('./assets/younger-bent-over-row-middle.webp')],
    'pull-up': [require('./assets/younger-pull-up-start.webp'), require('./assets/younger-pull-up-middle.webp')],
    'biceps-curl': [require('./assets/younger-biceps-curl-start.webp'), require('./assets/younger-biceps-curl-middle.webp')],
  },
  older: {
    'chair-squat': [require('./assets/older-chair-squat-start.webp'), require('./assets/older-chair-squat-middle.webp')],
    'dumbbell-squat': [require('./assets/older-dumbbell-squat-start.webp'), require('./assets/older-dumbbell-squat-middle.webp')],
    'hip-hinge': [require('./assets/older-hip-hinge-start.webp'), require('./assets/older-hip-hinge-middle.webp')],
    'dumbbell-rdl': [require('./assets/older-dumbbell-rdl-start.webp'), require('./assets/older-dumbbell-rdl-middle.webp')],
    'raised-push-up': [require('./assets/older-raised-push-up-start.webp'), require('./assets/older-raised-push-up-middle.webp')],
    'dumbbell-row': [require('./assets/older-dumbbell-row-start.webp'), require('./assets/older-dumbbell-row-middle.webp')],
    'back-squat': [require('./assets/older-back-squat-start.webp'), require('./assets/older-back-squat-middle.webp')],
    'reverse-lunge': [require('./assets/older-reverse-lunge-start.webp'), require('./assets/older-reverse-lunge-middle.webp')],
    'calf-raise': [require('./assets/older-calf-raise-start.webp'), require('./assets/older-calf-raise-middle.webp')],
    'deadlift': [require('./assets/older-deadlift-start.webp'), require('./assets/older-deadlift-middle.webp')],
    'romanian-deadlift': [require('./assets/older-romanian-deadlift-start.webp'), require('./assets/older-romanian-deadlift-middle.webp')],
    'bench-press': [require('./assets/older-bench-press-start.webp'), require('./assets/older-bench-press-middle.webp')],
    'push-up': [require('./assets/older-push-up-start.webp'), require('./assets/older-push-up-middle.webp')],
    'overhead-press': [require('./assets/older-overhead-press-start.webp'), require('./assets/older-overhead-press-middle.webp')],
    'lateral-raise': [require('./assets/older-lateral-raise-start.webp'), require('./assets/older-lateral-raise-middle.webp')],
    'bent-over-row': [require('./assets/older-bent-over-row-start.webp'), require('./assets/older-bent-over-row-middle.webp')],
    'pull-up': [require('./assets/older-pull-up-start.webp'), require('./assets/older-pull-up-middle.webp')],
    'biceps-curl': [require('./assets/older-biceps-curl-start.webp'), require('./assets/older-biceps-curl-middle.webp')],
  },
};
