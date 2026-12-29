// Every pose the onboarding body can take: movements of this onboarding without equipment, and the app's own lifts.
import { EXERCISE_FILES } from '../../../shared/figure3d/exercises';
import type { PoseId } from '../stageProps';
import calfRaise from './bodyweight-calf-raise.json';
import hinge from './bodyweight-hinge.json';
import reachUp from './reach-up.json';
import sitToStand from './sit-to-stand.json';
import stand from './stand.json';
import standingRow from './standing-row.json';
import stepBack from './step-back-lunge.json';

const OWN: Readonly<Record<string, unknown>> = {
  stand, 'sit-to-stand': sitToStand, 'bodyweight-hinge': hinge, 'step-back-lunge': stepBack, 'bodyweight-calf-raise': calfRaise, 'reach-up': reachUp, 'standing-row': standingRow,
};
/** Unknown on purpose: `parseExercise` checks each file before it is used. */
export const poseFile = (pose: PoseId): unknown => OWN[pose] ?? EXERCISE_FILES[pose];
