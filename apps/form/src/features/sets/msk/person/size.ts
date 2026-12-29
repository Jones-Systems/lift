import type { PoseId } from './poses';
/** Width over height of the picture of a move. The still and the live person share it, so one can take over from the other. */
export const shapeOf = (pose: PoseId): number => (pose.startsWith('push') ? 560 / 360 : pose.startsWith('hang') ? 360 / 560 : 1);
export type PersonProps = { pose: PoseId; /** Height on the screen, in points. */ height: number; /** Holds one moment, 0 to 1 of the way, instead of playing. */ at?: number; label: string; /** Paper under the person. */ ground?: string };
