// How the body is seen while one part of it is being measured. The part always lands in the same place on the screen, so
// choosing another part moves the camera and not the words beside it.
import { theBody, standPose, type Row } from './figure/poses';
import { BANDS, FRONT_TURNED } from './figure/views';
import type { Band, FigureView } from './figure/types';
import type { MeasureKind } from './measureModel';
import { measure } from './measure.tokens';

type Point = readonly [number, number, number];
/** `reach`: where the right-hand end of the tape is, in metres from the point the camera looks at. `near`: how much closer than the whole body. */
type Part = Readonly<{ band: Band; focus: Point; reach: number; near: number; crop: number }>;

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
    waist: { band: BANDS.waist, focus: [0, BANDS.waist.at, trunk[2]], reach: 0.17, near: 1, crop: 0.95 },
    hips: { band: BANDS.hips, focus: [0, BANDS.hips.at, trunk[2]], reach: 0.18, near: 1.3, crop: 1.12 },
    chest: { band: BANDS.chest, focus: [0, BANDS.chest.at, trunk[2]], reach: 0.18, near: 1.34, crop: 1.12 },
    thigh: { band: BANDS.thigh, focus: thigh, reach: 0.09, near: 1.5, crop: 1.3 },
    upper_arm: { band: BANDS.arm, focus: along(shoulder, elbow, BANDS.arm.at / long), reach: 0.055, near: 1.7, crop: 1.4 },
  };
  return parts;
}

/** How high the head is above the ground; how much of it a view must show to show the whole head. */
const HEAD = 1.745;

export type StageShape = Readonly<{ view: FigureView; band: Band; /** The tape's right-hand end, in points. */ end: number; /** The line the tape lies on. */ y: number; column: number; /** The whole head is in the picture. */ whole: boolean }>;

/** Shares a stage of `width` by `height` between the body and the number's column. */
export function stageShape(kind: MeasureKind, width: number, height: number, compact: boolean, large: boolean): StageShape {
  const S = measure.stage, part = partsOf()[kind], y = Math.round(height * S.tapeAt), column = Math.round(width * (large ? S.columnLarge : compact ? S.columnCompact : S.column));
  // The whole head if the body is still large that way; otherwise closer, so that the picture ends at the shoulders.
  const whole = (y - S.linkTop) / (HEAD - part.band.at), close = width * part.crop;
  const head = part.near === 1 && whole >= width * S.wholeFrom, perMetre = head ? whole : Math.max(close, width);
  // The tape's right-hand end stays the same distance from the column whichever part it lies on.
  const end = column - S.before, x = end - part.reach * perMetre;
  return { band: part.band, y, end, column, whole: head, view: { yaw: FRONT_TURNED, pitch: PITCH, perMetre, x, y, focus: part.focus } };
}
