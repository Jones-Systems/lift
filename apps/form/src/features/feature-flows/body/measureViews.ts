// How the body is seen while one part of it is being measured: always a whole person, head and all, with the tape at the
// same height on the screen, so choosing another part moves the camera and not the words beside it.
import { theBody, standPose, type Row } from './figure/poses';
import { BANDS, FRONT_TURNED } from './figure/views';
import type { Band, FigureView } from './figure/types';
import type { MeasureKind } from './measureModel';
import { measure } from './measure.tokens';

type Point = readonly [number, number, number];
/**
 * `end`: the right-hand end of the tape, in metres from the point the camera looks at. `near`: the closest the camera comes, a
 * metre as a share of the width. `wide`, `tip`: how wide the tape is seen and how far it tips, for a picture of the body.
 */
type Part = Readonly<{ band: Band; focus: Point; end: number; near: number; wide: number; tip: number }>;

const PITCH = 0.03;
const STRIDE = 7;
const HEAD = 1.745;
const COS = Math.cos(FRONT_TURNED), SIN = Math.sin(FRONT_TURNED);
const sideways = (p: Point) => p[0] * COS - p[2] * SIN;
function bone(row: Row, name: string): Point {
  const at = theBody().names.indexOf(name) * STRIDE + 4;
  return [row[at], row[at + 1], row[at + 2]];
}

/** The outline of the arm beside the words, worked out from the pose itself: how high, how far across, how thick. */
type Spot = Readonly<{ up: number; out: number }>;
const LIMB: readonly (readonly [string, string, number, number])[] = [
  ['humL', 'ulnaL', 0.062, 0.05], ['ulnaL', 'handL', 0.05, 0.034], ['handL', 'm1L', 0.036, 0.034],
  ...['i', 'm', 'r', 'l'].flatMap((f) => [[`${f}1L`, `${f}2L`, 0.014, 0.012], [`${f}2L`, `${f}3L`, 0.012, 0.03]] as const), ['handL', 'thAL', 0.03, 0.016], ['thAL', 'thCL', 0.016, 0.026],
];
const along = (a: Point, b: Point, u: number): Point => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u];

let made: { parts: Record<MeasureKind, Part>; arm: readonly Spot[] } | null = null;
function body() {
  if (made) return made;
  const row = standPose().row, shoulder = bone(row, 'humL'), elbow = bone(row, 'ulnaL'), hip = bone(row, 'femL'), knee = bone(row, 'tibL'), trunk = bone(row, 'pelvis');
  const long = Math.hypot(elbow[0] - shoulder[0], elbow[1] - shoulder[1], elbow[2] - shoulder[2]);
  const thigh = along(hip, knee, (hip[1] - BANDS.thigh.at) / (hip[1] - knee[1]));
  const arm = LIMB.flatMap(([from, to, thick, thin]) => Array.from({ length: 9 }, (_x, n): Spot => { const u = n / 8, p = along(bone(row, from), bone(row, to), u); return { up: p[1], out: sideways(p) + thick + (thin - thick) * u }; }));
  made = {
    arm,
    parts: {
      waist: { band: BANDS.waist, focus: [0, BANDS.waist.at, trunk[2]], end: 0.165, near: 1.05, wide: 0.31, tip: 0 },
      hips: { band: BANDS.hips, focus: [0, BANDS.hips.at, trunk[2]], end: 0.15, near: 1.05, wide: 0.3, tip: 0 },
      chest: { band: BANDS.chest, focus: [0, BANDS.chest.at, trunk[2]], end: 0.205, near: 0.95, wide: 0.36, tip: 0 },
      thigh: { band: BANDS.thigh, focus: thigh, end: 0.08, near: 1.05, wide: 0.152, tip: 0.012 },
      upper_arm: { band: BANDS.arm, focus: along(shoulder, elbow, BANDS.arm.at / long), end: 0.036, near: 1.2, wide: 0.04, tip: -0.01 },
    },
  };
  return made;
}

export type StageShape = Readonly<{
  view: FigureView; band: Band; /** Where the line to the number starts, in points, and whether it starts at the tape itself. */ from: number; atTape: boolean;
  /** The line the tape lies on. */ y: number; /** The tape as a line, for a picture of the body, and how thick it is there. */ tape: string; thick: number; column: number;
}>;

/** Shares a stage of `width` by `height` between the body and the number's column. */
export function stageShape(kind: MeasureKind, width: number, height: number, compact: boolean, large: boolean): StageShape {
  const S = measure.stage, { parts, arm } = body(), part = parts[kind], up = part.focus[1], middle = sideways(part.focus);
  const y = Math.round(height * (large || compact ? S.tapeAtTight : S.tapeAt)), column = Math.round(width * (large ? S.columnLarge : compact ? S.columnCompact : S.column));
  const perMetre = Math.min(width * part.near, (y - S.headroom) / (HEAD - up)), lowest = up - (height - y) / perMetre;
  // The arm hangs clear of the words beside it; a smaller body stands in the middle of its half.
  const out = Math.max(middle + part.end, ...arm.filter((spot) => spot.up > lowest).map((spot) => spot.out));
  const x = Math.min(column - S.clear - out * perMetre, column * S.middle), end = x + (middle + part.end) * perMetre;
  // Where the arm hangs beside the tape, the line starts on the far side of it, so that it never seems to measure the arm.
  const beside = kind === 'upper_arm' ? [] : arm.filter((spot) => Math.abs(spot.up - up) * perMetre < S.beside && spot.out > middle + part.end);
  const from = beside.length ? x + Math.max(...beside.map((spot) => spot.out)) * perMetre + S.clear : end + measure.space.s4;
  const wide = part.wide * perMetre, tip = part.tip * perMetre;
  return {
    band: part.band, y, from: Math.min(from, column), atTape: !beside.length, column, view: { yaw: FRONT_TURNED, pitch: PITCH, perMetre, x, y, focus: [0, up, 0] },
    tape: `M ${end - wide} ${y - tip} Q ${end - wide / 2} ${y + wide * S.sag} ${end} ${y + tip}`, thick: Math.max(S.tape, S.tapeWide * perMetre),
  };
}
