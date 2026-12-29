// 10. Read, then lift, close up. The arrangement of version 5 on warm stone: the picture runs to the edges and comes close to the
// part of the body the cue is about, and the words lie on a sheet of paper over it.
import type { Camera } from './figure/figureProps';
import type { Cue, Place } from './model';
import { ReadThenLift } from './v5';

/** How the picture comes close. The feet are seen from behind, where the heels are. */
const NEAR: Record<Place, Camera> = {
  feet: { part: 'feet', yaw: 2.1, zoom: 1.7, pitch: 0.1, rise: -0.18 }, knees: { part: 'knees', zoom: 1.7, pitch: 0.08, rise: -0.08 }, hips: { part: 'hips', yaw: 1.3, zoom: 1.3, pitch: 0.1 },
  hands: { part: 'hands', yaw: 1.2, zoom: 1.4, pitch: 0.1, rise: 0.06 }, elbows: { part: 'elbows', yaw: 1.2, zoom: 1.4, pitch: 0.1 }, shoulders: { part: 'shoulders', zoom: 1.45, pitch: 0.1 },
};
const near = (cue: Cue): Camera => NEAR[cue.place];
export function V10() { return <ReadThenLift cameraFor={near} sheet />; }
