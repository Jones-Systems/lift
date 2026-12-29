// How the body is seen while one part of it is being measured. The part always lands in the same place on the screen, so
// choosing another part moves the camera and not the words beside it.
import { theBody, standPose, type Row } from './figure/poses';
import { BANDS, FRONT_TURNED } from './figure/views';
import type { Band, FigureView } from './figure/types';
import type { MeasureKind } from './measureModel';
import { measure } from './measure.tokens';

type Point = readonly [number, number, number];
/**
 * `end`: the right-hand end of the tape, in metres from the point the camera looks at. `hang`: how far the arm hangs out past
 * it. `head`: whether the picture shows the head; if not it ends at the shoulders or below. `near`: a metre, as a share of the width.
 */
type Part = Readonly<{ band: Band; focus: Point; end: number; hang: number; head: boolean; near: number; /** How wide the tape is seen, and how far it tips, for a picture of the body. */ wide: number; tip: number }>;

const PITCH = 0.03;
const STRIDE = 7;
function bone(row: Row, name: string): Point {
  const at = theBody().names.indexOf(name) * STRIDE + 4;
  return [row[at], row[at + 1], row[at + 2]];
}

let parts: Record<MeasureKind, Part> | null = null;
function partsOf(): Record<MeasureKind, Part> {
  if (parts) return parts;
  const row = standPose().row, shoulder = bone(row, 'humL'), elbow = bone(row, 'ulnaL'), hip = bone(row, 'femL'), knee = bone(row, 'tibL'), trunk = bone(row, 'pelvis');
  const along = (a: Point, b: Point, u: number): Point => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u];
  const long = Math.hypot(elbow[0] - shoulder[0], elbow[1] - shoulder[1], elbow[2] - shoulder[2]);
  const thigh = along(hip, knee, (hip[1] - BANDS.thigh.at) / (hip[1] - knee[1]));
  parts = {
    waist: { band: BANDS.waist, focus: [0, BANDS.waist.at, trunk[2]], end: 0.165, hang: 0.135, head: true, near: 1.05, wide: 0.32, tip: 0 },
    hips: { band: BANDS.hips, focus: [0, BANDS.hips.at, trunk[2]], end: 0.15, hang: 0.155, head: false, near: 1.24, wide: 0.3, tip: 0 },
    chest: { band: BANDS.chest, focus: [0, BANDS.chest.at, trunk[2]], end: 0.205, hang: 0.1, head: true, near: 1.2, wide: 0.36, tip: 0 },
    thigh: { band: BANDS.thigh, focus: thigh, end: 0.08, hang: 0.155, head: false, near: 1.3, wide: 0.152, tip: 0.012 },
    upper_arm: { band: BANDS.arm, focus: along(shoulder, elbow, BANDS.arm.at / long), end: 0.045, hang: 0.075, head: true, near: 1.24, wide: 0.066, tip: -0.024 },
  };
  return parts;
}

/** How high the head is above the ground; how much of it a view must show to show the whole head. */
const HEAD = 1.745;

export type StageShape = Readonly<{ view: FigureView; band: Band; /** The tape's right-hand end, in points. */ end: number; /** The line the tape lies on. */ y: number; /** The tape as a line, for a picture of the body. */ tape: string; column: number }>;

/** Shares a stage of `width` by `height` between the body and the number's column. */
export function stageShape(kind: MeasureKind, width: number, height: number, compact: boolean, large: boolean): StageShape {
  const S = measure.stage, part = partsOf()[kind], y = Math.round(height * (large ? S.tapeAtLarge : S.tapeAt)), column = Math.round(width * (large ? S.columnLarge : compact ? S.columnCompact : S.column));
  // The whole head if the body is still large that way; otherwise closer, so that the picture ends below it.
  const fits = Math.min(width * part.near, (y - S.headroom) / (HEAD - part.focus[1])), head = part.head && fits >= width * S.wholeFrom;
  const perMetre = head ? fits : width * Math.max(part.near, S.cropFrom);
  // The arm hangs just clear of the words beside it.
  const end = column - part.hang * perMetre - measure.space.s8, across = part.focus[0] * Math.cos(FRONT_TURNED) - part.focus[2] * Math.sin(FRONT_TURNED);
  // The camera looks at the middle of the body and is moved sideways to the part, so that a picture of the body lines up too.
  const x = end - (part.end + across) * perMetre, wide = part.wide * perMetre, tip = part.tip * perMetre;
  return { band: part.band, y, end: end + measure.space.s4, column, view: { yaw: FRONT_TURNED, pitch: PITCH, perMetre, x, y, focus: [0, part.focus[1], 0] },
    tape: `M ${end - wide} ${y - tip} Q ${end - wide / 2} ${y + wide * 0.14} ${end} ${y + tip}` };
}
