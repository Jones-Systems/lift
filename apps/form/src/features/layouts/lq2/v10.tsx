// 10. Read, then lift, close up. The arrangement of version 5 on warm stone: the picture runs to the edges and comes close to the
// part of the body the cue is about, and the words lie on a sheet of paper over it.
import type { Camera } from './figure/figureProps';
import type { Cue, Place } from './model';
import { ReadThenLift } from './v5';

/** How the picture comes close. The feet are seen from behind, where the heels are, and the knees from the front, above the toes. */
const NEAR: Record<Place, Camera> = {
  feet: { part: 'feet', yaw: 2.35, zoom: 1.62, pitch: 0.12, rise: -0.19 }, knees: { part: 'knees', yaw: 0.8, zoom: 1.85, pitch: 0.08, rise: -0.05 }, hips: { part: 'hips', yaw: 1.3, zoom: 1.14, pitch: 0.1, shift: 0.03 },
  hands: { part: 'hands', yaw: 1.2, zoom: 1.4, pitch: 0.1, rise: 0.06 }, elbows: { part: 'elbows', yaw: 1.2, zoom: 1.4, pitch: 0.1 }, shoulders: { part: 'shoulders', zoom: 1.45, pitch: 0.1 },
};
const near = (cue: Cue): Camera => NEAR[cue.place];
export function V10() { return <ReadThenLift cameraFor={near} sheet />; }
