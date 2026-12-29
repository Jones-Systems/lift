// 10. Read, then lift, close up. The arrangement of version 5 on warm stone: the picture runs to the edges and comes close to the
// part of the body the cue is about, and the words lie on a sheet of paper over it.
import type { Camera } from './figure/figureProps';
import type { Cue } from './model';
import { ReadThenLift } from './v5';

const close = (cue: Cue): Camera => (cue.place === 'feet' ? { part: 'feet', zoom: 1.42, pitch: 0.1, rise: -0.2 } : { part: cue.place, zoom: 1.6, pitch: 0.1 });
export function V10() { return <ReadThenLift cameraFor={close} sheet />; }
