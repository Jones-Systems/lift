import type { Movement } from '../../athlete/contract';

/** The movements the 3D person can show. Those done lying on the back or on the forearms use written steps for now. */
export const shown: readonly Movement[] = ['bodyweight-squat', 'goblet-squat', 'dumbbell-hinge', 'overhead-press', 'floor-press', 'supported-row', 'bicep-curl', 'calf-raise', 'push-up', 'wall-push-up', 'split-squat'];
