// 10. Read, then lift, close up. The arrangement of version 5 on warm stone: the picture runs to the edges and comes close to the
// part of the body the cue is about, and the words lie on a sheet of paper over it.
import type { Camera } from './figure/figureProps';
import type { Cue } from './model';
import { ReadThenLift } from './v5';

const close = (cue: Cue): Camera => ({ part: cue.place, zoom: 1.9, pitch: 0.12 });
export function V10() { return <ReadThenLift cameraFor={close} sheet />; }
